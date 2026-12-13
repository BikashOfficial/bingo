import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useSharedRoom } from '../context/SharedRoomContext';
import { useSocket } from '../context/SocketContext';
import { W,H } from '../heist/engine.mjs';
import { mansion,paint } from '../heist/paint';
import '../heist.css';

const keys = new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright']);
const money = value => '$'+value.toLocaleString();
const clamp = (x, min, max) => Math.max(min,Math.min(max,x));

function Chase({frames,role,socket,settings}) {
  const view=useRef(null);
  const canvas=useRef(null);
  const pointer=useRef({x:0,y:0});
  const stick=useRef(null);
  const knob=useRef(null);
  const pressed=useRef(new Set());
  const muted=useRef(false);
  muted.current=settings;
  const [hud,setHud]=useState(null);
  const [fullscreen,setFullscreen]=useState(false);
  const [expanded,setExpanded]=useState(false);
  const ability=action=>socket.emit('heist_ability',action);

  useEffect(()=>{
    const sync=()=>setFullscreen(document.fullscreenElement===view.current);
    document.addEventListener('fullscreenchange',sync);
    return ()=>document.removeEventListener('fullscreenchange',sync);
  },[]);

  useEffect(()=>{
    if(!expanded)return;
    const escape=event=>{
      if(event.key==='Escape')setExpanded(false);
    };
    window.addEventListener('keydown',escape);
    return ()=>window.removeEventListener('keydown',escape);
  },[expanded]);

  async function toggleFullscreen(){
    if(document.fullscreenElement===view.current){
      await document.exitFullscreen().catch(()=>{});
      return;
    }
    if(expanded){
      setExpanded(false);
      return;
    }
    if(document.fullscreenEnabled && view.current?.requestFullscreen){
      try{
        await view.current.requestFullscreen();
        return;
      }catch{/* The viewport layout also works when native fullscreen is blocked. */}
    }
    setExpanded(true);
  }

  useEffect(()=>{
    const element=canvas.current;
    const ctx=element.getContext('2d',{alpha:false});
    const map=mansion();
    let raf, last=0, sent=0, display=null, hudAt=0, score=null, audio;
    const camera={x:0,y:0};
    const observer=new ResizeObserver(()=>{
      const ratio=Math.min(devicePixelRatio,1.5);
      element.width=Math.round(element.clientWidth*ratio);
      element.height=Math.round(element.clientHeight*ratio);
    });
    observer.observe(element);

    function sound(){
      try{
        audio ||= new AudioContext();
        const wave=audio.createOscillator(),gain=audio.createGain();
        wave.connect(gain);gain.connect(audio.destination);
        wave.frequency.setValueAtTime(670,audio.currentTime);
        wave.frequency.exponentialRampToValueAtTime(1100,audio.currentTime+.13);
        gain.gain.setValueAtTime(.065,audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.18);
        wave.start();wave.stop(audio.currentTime+.18);
      }catch{/* Audio is optional on browsers that block playback. */}
    }

    function draw(now){
      raf=requestAnimationFrame(draw);
      if(now-last<31)return;
      const blend=1-Math.exp(-Math.min(66,now-last)/40);
      last=now;
      if(now-sent>=32){
        sent=now;
        const k=pressed.current;
        const x=Number(k.has('d')||k.has('arrowright'))-Number(k.has('a')||k.has('arrowleft'))+pointer.current.x;
        const y=Number(k.has('s')||k.has('arrowdown'))-Number(k.has('w')||k.has('arrowup'))+pointer.current.y;
        socket.volatile.emit('heist_input',{x,y});
      }
      const next=frames.current;
      if(next){
        const prior=display && next.t>=display.t ? display : null;
        const interpolate=(a,b)=>{
          if(!b||!a)return b;
          const angle=Math.atan2(Math.sin(b.a-a.a),Math.cos(b.a-a.a));
          return {...b,x:a.x+(b.x-a.x)*blend,y:a.y+(b.y-a.y)*blend,a:a.a+angle*blend};
        };
        display={...next,thief:interpolate(prior?.thief,next.thief),police:interpolate(prior?.police,next.police)};
        if(role==='thief'&&score!==null&&next.score>score&&!muted.current)sound();
        score=next.score;
        if(now-hudAt>90){hudAt=now;setHud(next);}
      }
      const width=element.width,height=element.height;
      if(width&&height){
        const scale=Math.max(width/W,height/H)*1.14;
        const me=display?.[role];
        camera.x+=(clamp((me?.x??W/2)-width/scale/2,0,Math.max(0,W-width/scale))-camera.x)*blend;
        camera.y+=(clamp((me?.y??H/2)-height/scale/2,0,Math.max(0,H-height/scale))-camera.y)*blend;
        ctx.setTransform(scale,0,0,scale,-camera.x*scale,-camera.y*scale);
        paint(ctx,map,display,role,now);
      }
    }
    function down(event){
      const key=event.key.toLowerCase();
      if(keys.has(key)){event.preventDefault();pressed.current.add(key);}
      if(event.repeat)return;
      const action={shift:'sprint',e:'special',' ':'action'}[key];
      if(action&&(key!==' '||event.target.tagName!=='BUTTON')){event.preventDefault();socket.emit('heist_ability',action);}
    }
    const up=event=>pressed.current.delete(event.key.toLowerCase());
    const clear=()=>{pressed.current.clear();pointer.current={x:0,y:0};knob.current?.style.removeProperty('transform');};
    window.addEventListener('keydown',down);
    window.addEventListener('keyup',up);
    window.addEventListener('blur',clear);
    raf=requestAnimationFrame(draw);
    return ()=>{
      cancelAnimationFrame(raf);observer.disconnect();audio?.close();
      window.removeEventListener('keydown',down);
      window.removeEventListener('keyup',up);
      window.removeEventListener('blur',clear);
    };
  },[frames,role,socket]);

  function drag(e){
    if(!stick.current.hasPointerCapture(e.pointerId))return;
    const rect=stick.current.getBoundingClientRect(), limit=rect.width*.29;
    const x=(e.clientX-rect.left-rect.width/2)/limit,y=(e.clientY-rect.top-rect.height/2)/limit;
    const scale=Math.max(1,Math.hypot(x,y));
    pointer.current={x:x/scale,y:y/scale};
    knob.current.style.transform=`translate(${x/scale*limit}px,${y/scale*limit}px)`;
  }
  function reset(){
    pointer.current={x:0,y:0};
    knob.current.style.transform='';
  }
  const t=hud?.t??-3, time=Math.ceil(120-Math.max(0,t)), p=hud?.[role];
  const actions=[
    ['sprint','Sprint','Shift',p?.sprintReady,8],
    ['special',role==='police'?'Scan':p?.sneak?'Stand':'Sneak','E',p?.specialReady,20],
    ['action',role==='police'?'Capture':'Decoy','Space',p?.actionReady,role==='police'?1:14],
  ];
  const viewingFullscreen=fullscreen||expanded;
  const screenLabel=viewingFullscreen?'Exit fullscreen':'Enter fullscreen';
  return <div className="chase-view" ref={view} data-expanded={expanded}>
    <div className="chase-hud" data-role={role}>
      <strong>{role==='police'?'Police':'Thief'} <small>{role==='police'?'Find and capture':'Collect and survive'}</small></strong>
      <time data-urgent={time<=10?'red':time<=30?'orange':''}>{Math.floor(time/60)}:{String(time%60).padStart(2,'0')}</time>
      <strong className="loot-count">{money(hud?.score??0)} <small>{hud?.remaining??8} left · 2 players</small></strong>
    </div>
    <section className="mansion-stage" aria-label="Mansion playfield">
      <canvas ref={canvas} />
      <button type="button" className="heist-fullscreen" aria-label={screenLabel} title={screenLabel}
        onClick={toggleFullscreen}>{viewingFullscreen?'−':'⛶'}</button>
      {t<0&&<div className="chase-countdown" role="status">{Math.ceil(-t)}</div>}
      <div className="joystick" aria-label="Touch joystick" ref={stick}
        onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag(e);}}
        onPointerMove={drag} onLostPointerCapture={reset}>
        <i ref={knob} />
      </div>
      <div className="chase-actions">
        {actions.map(([action,label,key,ready=0,total])=>{
          const cooldown=Math.max(0,ready-Math.max(0,t));
          return <button key={action} disabled={t<0||cooldown>.03} onClick={()=>ability(action)}
            style={{'--cooldown':`${(1-cooldown/total)*100}%`}}>
            {label}<small>{cooldown>.03?`${Math.ceil(cooldown)}s`:key}</small>
          </button>;
        })}
      </div>
    </section>
  </div>;
}

export default function HeistPage(){
  const {session,connected}=useSharedRoom();
  const {socket,connectionError}=useSocket();
  const [lobby,setLobby]=useState(null);
  const [result,setResult]=useState(null);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  const [silent,setSilent]=useState(false);
  const frames=useRef(null);

  useEffect(()=>{
    if(!session)return;
    if(!connected){
      const timeout=setTimeout(()=>setError('The shared room is disconnected. Reconnect to your room to play.'),8000);
      return ()=>clearTimeout(timeout);
    }
    let active=true;
    const lobbyUpdate=data=>{setLobby(data);if(data.playing)setResult(null);};
    const frame=data=>{frames.current=data;if(data.winner)setResult(data);};
    const closed=()=>{setLobby(null);setResult(null);setError('The other player left. You can open a new match.');};
    socket.on('heist_lobby',lobbyUpdate);
    socket.on('heist_frame',frame);
    socket.on('heist_closed',closed);
    socket.timeout(6000).emitWithAck('heist_join').then(reply=>{
      if(active)setError(reply.error||'');
    }).catch(()=>{
      if(active)setError('The game server did not answer. Check that it is running the current version.');
    });
    return ()=>{
      active=false;
      socket.off('heist_lobby',lobbyUpdate);socket.off('heist_frame',frame);socket.off('heist_closed',closed);
      if(socket.connected)socket.emit('heist_leave');
    };
  },[session?.code,connected,socket,attempt]);

  if(!session)return <Navigate to="/" replace />;
  const me=lobby?.players.find(p=>p.role===lobby.role);
  const ready=()=>socket.emit('heist_ready');
  const inGame=connected&&lobby?.playing&&!result&&!error;
  const cash=result?money(result.score):'';
  return <main className="arcade heist">
    <header className="club-nav">
      <Link to="/">← Lobby</Link>
      <strong>Midnight Heist</strong>
      <button onClick={()=>setSilent(value=>!value)} aria-pressed={silent}>{silent?'SFX off':'SFX on'}</button>
    </header>
    {inGame ? <Chase frames={frames} role={lobby.role} socket={socket} settings={silent}/> :
      <section className="heist-brief">
        <div className="vault-art" aria-hidden="true" />
        <div className="heist-brief-copy">
          {error ? <>
            <h1>Couldn’t join</h1><p role="alert">{error}</p>
            <button className="btn-primary" onClick={()=>{
              if(!connected){window.location.reload();return;}
              setError('');setAttempt(value=>value+1);
            }}>Retry</button>
          </> : !connected||!lobby ? <>
            <h1>Connecting…</h1><p>{connectionError||'Opening your shared room.'}</p>
          </> : result ? <>
            <h1>{result.winner===lobby.role?'Victory':'Defeat'}</h1>
            <p>{result.winner==='police'?'The thief was captured.':'The thief survived the chase.'}</p>
            <p>{cash} collected · {Math.floor(result.t)}s survived · {result.winner==='police'?1:0} captures</p>
            <button className="btn-primary" onClick={ready} disabled={me?.ready}>{me?.ready?'Waiting for rival…':'Swap roles & rematch'}</button>
          </> : <>
            <h1>Thief vs Police</h1>
            <p>{lobby.players.length===1?`Ask a friend in room ${session.code} to open Midnight Heist.`:'Collect cash as the Thief or use the flashlight to hunt them down as Police.'}</p>
            <div className="heist-roster">
              {['thief','police'].map(role=>{
                const player=lobby.players.find(p=>p.role===role);
                return <div key={role} data-role={role}>
                  <i aria-hidden="true" />
                  <strong>{role==='police'?'Police':'Thief'}</strong>
                  <small>{player?.name||'Open'}{player?.ready?' · Ready':''}{player&&!player.online?' · Reconnecting':''}</small>
                </div>;
              })}
            </div>
            <div className="heist-menu-actions">
              <button className="btn-secondary" disabled={lobby.players.some(p=>p.ready)} onClick={()=>socket.emit('heist_role')}>Swap roles</button>
              <button className="btn-primary" disabled={lobby.players.length<2||me?.ready||lobby.players.some(p=>!p.online)} onClick={ready}>{me?.ready?'Waiting for rival…':'Ready'}</button>
            </div>
            <details><summary>How to play</summary><p>Use the joystick, WASD or arrow keys to move. Use Shift to sprint, E to scan or sneak, and Space to capture or drop a decoy. The Thief wins by surviving two minutes. Police must get close and catch the Thief in the flashlight beam.</p></details>
          </>}
        </div>
      </section>}
  </main>;
}
