import { T,W,H,ANGLE,rooms,walls,furniture,trace } from './engine.mjs';

const rect=(c,color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
function box(c,color,x,y,w,h,r=7){
 c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function plant(c,x,y){
 box(c,'#271a24a0',x-11,y-6,26,22);
 box(c,'#803827',x-9,y-9,19,20,5);
 for(let n=0;n<7;n++){
  c.save();c.translate(x,y);c.rotate(n*2.4);
  c.fillStyle=n%2?'#5bb13c':'#276633';c.beginPath();c.ellipse(9,0,13,5,0,0,7);c.fill();
  c.restore();
 }
}
export function mansion(){
 const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
 const c=canvas.getContext('2d');
 rect(c,'#172e32',0,0,W,H);
 rect(c,'#af731e',T,T,W-2*T,H-2*T);
 const tiles=(x,y,w,h,a,b)=>{
  for(let row=y;row<y+h;row++)for(let col=x;col<x+w;col++){
   rect(c,(row+col)%2?a:b,col*T,row*T,T,T);
   rect(c,'#ffffff24',col*T,row*T,T,1);
   rect(c,'#32202f1c',col*T,row*T,1,T);
  }
 };
 tiles(0,0,32,18,'#31404b','#364350');
 tiles(1,1,30,16,'#ebaa49','#e99a35');
 for(const [x,y,w,h,name,color] of rooms){
  tiles(x,y,w,h,color,color+'ef');
  rect(c,'#ffdfae29',x*T+4,y*T+4,w*T-8,2);
  c.fillStyle='#fff6d690';c.font='800 11px system-ui';c.textAlign='center';
  c.fillText(name,(x+w/2)*T,(y+h)*T-7);
 }
 for(const [tx,ty,tw,th,type] of furniture){
  const x=tx*T,y=ty*T,w=tw*T,h=th*T;
  box(c,'#30162975',x+2,y+8,w+3,h-1);
  if(type==='plant'){plant(c,x+w/2,y+h/2);continue;}
  const palette={sofa:'#a43330',bed:'#2d578d',table:'#864926',desk:'#814828',books:'#63331d',boxes:'#95602d',safe:'#384357',counter:'#a86b36'};
  box(c,palette[type],x+2,y+2,w-4,h-5);
  box(c,type==='safe'?'#54627c':'#ffc47a46',x+5,y+4,w-10,9,4);
  if(type==='bed'){
   box(c,'#97b4e9',x+12,y+26,w-24,h-37);
   box(c,'#fff4dd',x+12,y+6,36,20);box(c,'#fff4dd',x+54,y+6,36,20);
   for(let n=40;n<h-12;n+=9)rect(c,'#cddfff66',x+12,y+n,w-24,3);
  }else if(type==='books'||type==='counter'||type==='boxes'){
   for(let n=9;n<w-12;n+=11){
    const colors=type==='books'?['#68b5c3','#e0764d','#efbb58','#b37c9b']:['#b88048','#dda661','#74462b'];
    box(c,colors[(n+y)%colors.length],x+n,y+13,9,18,2);
   }
  }else if(type==='sofa'){
   for(let n=9;n<w-23;n+=32)box(c,'#e36e57',x+n,y+11,29,h-19,4);
  }else if(type==='safe'){
   box(c,'#71859f',x+12,y+11,w-24,h-27);
   c.beginPath();c.arc(x+w/2,y+h/2,11,0,7);c.fillStyle='#222b3d';c.fill();
   rect(c,'#a6bbca',x+w/2-3,y+h/2-3,6,6);
  }else{
   box(c,'#e8b67a',x+w*.35,y+h*.18,w*.28,h*.57);
   rect(c,'#fff4bd',x+w*.41,y+h*.27,w*.15,3);
  }
 }
 for(const [x,y,w,h] of walls){
  rect(c,'#261d3877',x*T+4,y*T+7,w*T+2,h*T+3);
  rect(c,'#364e77',x*T,y*T+5,w*T,h*T);
  rect(c,'#dfab7b',x*T,y*T,w*T,h*T-5);
  rect(c,'#ffe5bc',x*T+2,y*T+1,w*T-4,h*T-13);
 }
 for(let x=20;x<W;x+=47){plant(c,x,19);plant(c,x+12,H-16);}
 for(let y=58;y<H-30;y+=61){plant(c,16,y);plant(c,W-16,y+9);}
 return canvas;
}

const sprite=new Image();
sprite.src='/heist-sprites.png';
function icon(c,index,x,y,size){
 if(!sprite.complete||!sprite.naturalWidth)return;
 const w=sprite.naturalWidth/2,h=sprite.naturalHeight/2;
 c.drawImage(sprite,index%2*w,Math.floor(index/2)*h,w,h,x-size/2,y-size/2,size,size);
}
function cone(c,p,t){
 const range=p.scan>t?320:208;
 c.beginPath();c.moveTo(p.x,p.y);
 for(let i=0;i<=56;i++){
  const a=p.a-ANGLE/2+ANGLE*i/56, d=trace(p.x,p.y,a,range);
  c.lineTo(p.x+Math.cos(a)*d,p.y+Math.sin(a)*d);
 }
 c.closePath();
}
function person(c,p,index,now){
 if(!p)return;
 c.save();c.translate(p.x,p.y);
 c.fillStyle='#11152188';c.beginPath();c.ellipse(0,8,16,7,0,0,7);c.fill();
 c.rotate(p.a-Math.PI/2);
 const bounce=p.moving?Math.sin(now/32)*2.8:Math.sin(now/220);
 icon(c,index,0,bounce,52);c.restore();
}
export function paint(c,map,s,role,now){
 c.drawImage(map,0,0);
 if(!s)return;
 const p=s.police, officer=role==='police';
 if(officer){
  rect(c,'#050a18e2',0,0,W,H);
  c.save();cone(c,p,s.t);c.clip();c.drawImage(map,0,0);c.restore();
 }
 cone(c,p,s.t);
 const beam=c.createRadialGradient(p.x,p.y,4,p.x,p.y,p.scan>s.t?320:208);
 beam.addColorStop(0,'#fff2a89c');beam.addColorStop(1,'#ffd36200');
 c.fillStyle=beam;c.fill();
 if(officer){c.save();cone(c,p,s.t);c.clip();}
 for(const item of s.cash){
  const y=item.y+Math.sin(now/180+item.id)*3;
  const glow=c.createRadialGradient(item.x,y,4,item.x,y,25);
  glow.addColorStop(0,'#f6ff87a0');glow.addColorStop(1,'#b7ff0000');
  c.fillStyle=glow;c.fillRect(item.x-25,y-25,50,50);
  icon(c,item.value>=1000?3:2,item.x,y,37);
 }
 for(const clue of s.clues){
  if(!officer&&clue.kind!=='cash')continue;
  c.globalAlpha=Math.min(1,(clue.until-s.t)/2);
  if(clue.kind==='cash'){
   c.fillStyle='#eeff91';c.font='bold 16px system-ui';c.textAlign='center';
   if(officer)c.fillText('×',clue.x,clue.y);
   else if(clue.until-s.t>6.6)c.fillText('+$'+clue.value,clue.x,clue.y-16-(8-clue.until+s.t)*16);
  }else{
   c.strokeStyle=clue.kind==='foot'?'#e6f2ff85':'#ffe373';
   c.beginPath();c.arc(clue.x,clue.y,clue.kind==='foot'?3:12,0,7);c.stroke();
  }
 }
 c.globalAlpha=1;
 if(officer)c.restore();
 if(!officer&&p.moving){
  c.save();c.translate(p.x,p.y);c.rotate(p.a);
  c.strokeStyle='#53bcff';c.lineWidth=3;c.setLineDash([4,5]);c.beginPath();c.moveTo(24,0);c.lineTo(54,0);c.stroke();
  c.setLineDash([]);c.beginPath();c.moveTo(47,-5);c.lineTo(55,0);c.lineTo(47,5);c.stroke();c.restore();
 }
 person(c,s.thief,1,now);person(c,p,0,now);
}
