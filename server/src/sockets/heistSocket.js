const { performance } = require('node:perf_hooks');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { sharedActivityCode } = require('./sharedRoomSocket');

const engine = import(pathToFileURL(path.join(__dirname, '../heist/engine.mjs')).href).catch((err) => {
  console.error('[Heist] Failed to load engine:', err);
  return null;
});
const matches = new Map();
const roles = ['thief', 'police'];

function registerHeistHandlers(socket) {
  let match, seat;
  function broadcast() {
    for (const player of match.seats) {
      player.socket?.emit('heist_lobby', {
        players: match.seats.map(({name,role,ready,socket})=>({name,role,ready,online:!!socket})),
        role: player.role, playing: !!match.game && !match.game.winner,
      });
    }
  }
  function close(room) {
    clearInterval(room.timer);
    matches.delete(room.code);
    for (const player of room.seats) {
      clearTimeout(player.expiry);
      player.socket?.emit('heist_closed');
    }
    room.closed = true;
  }

  socket.on('heist_join', async reply => {
    if (typeof reply !== 'function') return;
    try {
      const code = sharedActivityCode(socket, 'HEIST');
      if (!code) return reply({ error: 'Rejoin your shared room first.' });
      const rules = await engine;
      if (!rules) return reply({ error: 'Midnight Heist is temporarily unavailable on the server.' });
      if (!socket.connected || sharedActivityCode(socket, 'HEIST') !== code) return reply({ error: 'Rejoin your shared room first.' });
      const { token, member } = socket.data.sharedRoom;
      match = matches.get(code) || { code, seats: [] };
      seat = match.seats.find(player => player.token === token);
      if (!seat && match.seats.length >= 2) return reply({ error: 'Both roles are taken.' });
      if (!seat) {
        seat = { token, name:member.name, role: roles.find(role=>!match.seats.some(p=>p.role===role)), ready:false };
        match.seats.push(seat);
      }
      clearTimeout(seat.expiry);
      seat.socket=socket;
      matches.set(code,match);
      reply({});
      broadcast();
      if (match.game) socket.emit('heist_frame', rules.snapshot(match.game,seat.role));
    } catch (err) {
      console.error('[heist_join error]', err);
      reply({ error: 'Failed to join Midnight Heist.' });
    }
  });

  socket.on('heist_role', () => {
    if (!seat || match.closed || match.game || match.seats.some(p=>p.ready)) return;
    for(const p of match.seats) p.role=p.role==='police'?'thief':'police';
    broadcast();
  });

  socket.on('heist_ready', async () => {
    try {
      const rules=await engine;
      if (!rules || !seat || match.closed || (match.game&&!match.game.winner)) return;
      seat.ready=true;
      if (match.seats.length===2&&match.seats.every(p=>p.ready&&p.socket)) {
        if(match.game) for(const p of match.seats)p.role=p.role==='police'?'thief':'police';
        const room=match;
        room.game=rules.createGame(room.game?.cashCells);
        let last=performance.now();
        for (const p of room.seats) {
          p.ready=false;
          p.input={x:0,y:0};
          p.socket.emit('heist_frame',rules.snapshot(room.game,p.role));
        }
        room.timer=setInterval(()=>{
          try {
            const now=performance.now();
            const inputs=Object.fromEntries(room.seats.map(p=>[p.role,now-p.inputAt<220?p.input:{}]));
            let elapsed=(now-last)/1000;
            last=now;
            while(elapsed>0&&!room.game.winner){
              const dt=Math.min(elapsed,1/60);
              rules.step(room.game,inputs,dt);
              elapsed-=dt;
            }
            for(const p of room.seats)p.socket?.emit('heist_frame',rules.snapshot(room.game,p.role));
            if(room.game.winner)clearInterval(room.timer);
          } catch (err) {
            console.error('[heist tick error]', err);
            clearInterval(room.timer);
          }
        },33);
      }
      broadcast();
    } catch (err) {
      console.error('[heist_ready error]', err);
    }
  });
  socket.on('heist_input', input => {
    if(!seat||match.closed||seat.socket!==socket||!match.game||match.game.winner)return;
    if(!Number.isFinite(input?.x)||!Number.isFinite(input?.y))return;
    const limit=Math.max(1,Math.hypot(input.x,input.y));
    seat.input={x:input.x/limit,y:input.y/limit};
    seat.inputAt=performance.now();
  });
  socket.on('heist_ability', async action => {
    try {
      const rules=await engine;
      if(rules&&seat&&seat.socket===socket&&!match.closed&&match.game)rules.act(match.game,seat.role,action);
    } catch (err) {
      console.error('[heist_ability error]', err);
    }
  });
  const leave=()=>{
    if(seat?.socket===socket&&!match.closed)close(match);
    seat=null;
  };
  socket.on('heist_leave',leave);
  socket.on('shared_leave',leave);
  socket.on('disconnect',()=>{
    if(!seat||seat.socket!==socket||match.closed)return;
    seat.socket=null;
    seat.ready=false;
    seat.input={x:0,y:0};
    const room=match;
    seat.expiry=setTimeout(()=>close(room),15000);
    broadcast();
  });
}
module.exports={registerHeistHandlers};
