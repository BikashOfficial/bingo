export const T=40, W=1280, H=720, ANGLE=Math.PI*75/180;
export const rooms=[
 [2,2,8,4,'PARLOR','#ac6238'],[11,2,10,4,'LIBRARY','#4b8244'],[22,2,8,4,'KITCHEN','#5085a9'],
 [2,7,8,5,'GUEST SUITE','#835185'],[22,7,8,5,'DINING','#a04e63'],
 [2,13,8,3,'STORAGE','#887343'],[11,13,10,3,'VAULT','#596386'],[22,13,8,3,'OFFICE','#448272'],
];
export const furniture=[
 [3,2,4,1,'sofa'],[7,4,2,1,'table'],[12,2,5,1,'books'],[17,4,2,1,'desk'],
 [23,2,5,1,'counter'],[28,4,1,1,'plant'],[3,7,3,2,'bed'],[7,10,2,1,'desk'],
 [24,8,4,2,'table'],[28,11,1,1,'plant'],[3,15,4,1,'boxes'],[12,15,3,1,'boxes'],
 [17,14,2,2,'safe'],[25,15,4,1,'desk'],[13,8,1,2,'plant'],[19,9,1,2,'plant'],
];
export const walls=[[1,1,30,1],[1,16,30,1],[1,2,1,14],[30,2,1,14]];
for(const x of [10,21])for(const y of [2,5,7,10,13,15])walls.push([x,y,1,1]);
for(const y of [6,12])for(const x of [2,5,8,11,14,18,22,25,28])walls.push([x,y,2,1]);
const blocked=new Set();
for(const [x,y,w,h] of [...walls,...furniture]){
 for(let r=y;r<y+h;r++)for(let c=x;c<x+w;c++)blocked.add(r*32+c);
}
const solid=(x,y)=>x<1||y<1||x>=31||y>=17||blocked.has(y*32+x);
const cell=p=>Math.floor(p.y/T)*32+Math.floor(p.x/T);
const point=i=>({x:(i%32+.5)*T,y:(Math.floor(i/32)+.5)*T});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const neighbors=i=>{
 const x=i%32,y=Math.floor(i/32);
 return [[x+1,y],[x-1,y],[x,y+1],[x,y-1]].filter(([c,r])=>!solid(c,r)).map(([c,r])=>r*32+c);
};
function search(start,goal){
 const queue=[start], prev=new Map([[start,null]]);
 for(const i of queue){
  if(i===goal)break;
  for(const n of neighbors(i))if(!prev.has(n)){prev.set(n,i);queue.push(n);}
 }
 return {queue,prev};
}
const spawn={thief:point(14*32+12),police:point(3*32+27)};
const cells=search(cell(spawn.thief)).queue;
if(!cells.includes(cell(spawn.police)))throw Error('Disconnected spawns');
const random=list=>list[Math.floor(Math.random()*list.length)];
export function trace(x,y,a,range){
 const dx=Math.cos(a),dy=Math.sin(a);
 let col=Math.floor(x/T),row=Math.floor(y/T);
 const horizontal=dx>=0?1:-1,vertical=dy>=0?1:-1;
 let nextX=dx===0?Infinity:((col+(dx>0?1:0))*T-x)/dx;
 let nextY=dy===0?Infinity:((row+(dy>0?1:0))*T-y)/dy;
 const stepX=T/Math.abs(dx),stepY=T/Math.abs(dy);
 while(Math.min(nextX,nextY)<range){
  const at=Math.min(nextX,nextY);
  if(nextX<=nextY){col+=horizontal;nextX+=stepX;}
  else{row+=vertical;nextY+=stepY;}
  if(solid(col,row))return at;
 }
 return range;
}
export function visible(p,q,t){
 const a=Math.atan2(q.y-p.y,q.x-p.x), d=distance(p,q);
 const delta=Math.atan2(Math.sin(a-p.a),Math.cos(a-p.a));
 return d<=(p.scan>t?320:208)&&Math.abs(delta)<=ANGLE/2&&trace(p.x,p.y,a,d)>=d-1;
}
export function createGame(previousCashCells = []){
 const pool=cells.filter(i=>Object.values(spawn).every(p=>distance(p,point(i))>85));
 const previous=new Set(previousCashCells);
 const cash=[100,100,250,250,500,500,1000,2500].map((value,id)=>{
  const eligible=pool.filter(i=>value<1000||i>=13*32);
  const fresh=eligible.filter(i=>!previous.has(i));
  const i=random(fresh.length ? fresh : eligible);
  pool.splice(pool.indexOf(i),1);
  return {...point(i),id,value};
 });
 const player=role=>({...spawn[role],a:role==='police'?Math.PI:0,sprint:0,scan:0,sprintReady:0,specialReady:0,actionReady:0,sneak:false});
 return {t:-3,police:player('police'),thief:player('thief'),cash,cashCells:cash.map(cell),clues:[],score:0,winner:null};
}
export function act(g,role,action){
 if(g.t<0||g.winner)return;
 const p=g[role];
 if(action==='sprint'&&g.t>=p.sprintReady){p.sprint=g.t+2.5;p.sprintReady=g.t+8;}
 if(action==='special'){
  if(role==='thief')p.sneak=!p.sneak;
  else if(g.t>=p.specialReady){p.scan=g.t+3;p.specialReady=g.t+20;}
 }
 if(action==='action'&&g.t>=p.actionReady){
  p.actionReady=g.t+(role==='police'?1:14);
  if(role==='police'&&distance(p,g.thief)<45&&visible(p,g.thief,g.t))g.winner='police';
  if(role==='thief')g.clues.push({x:p.x,y:p.y,kind:'decoy',until:g.t+5});
 }
}
const fits=(x,y)=>[-12,12].every(dx=>[-12,12].every(dy=>!solid(Math.floor((x+dx)/T),Math.floor((y+dy)/T))));
export function step(g,inputs,dt){
 if(g.winner)return;
 g.t+=dt;
 if(g.t<0)return;
 if(g.t>=120){g.t=120;g.winner='thief';return;}
 for(const role of ['police','thief']){
  const p=g[role],{x=0,y=0}=inputs[role]||{};
  const length=Math.hypot(x,y);
  p.moving=length>.05;
  if(!p.moving)continue;
  const scale=(role==='police'?154:142)*(p.sprint>g.t?1.48:p.sneak?.54:1)*dt/Math.max(1,length);
  p.a=Math.atan2(y,x);
  if(fits(p.x+x*scale,p.y))p.x+=x*scale;
  if(fits(p.x,p.y+y*scale))p.y+=y*scale;
  if(role==='thief'&&!p.sneak&&g.t>=(p.foot||0)){
   p.foot=g.t+.4;g.clues.push({x:p.x,y:p.y,kind:'foot',until:g.t+4});
  }
 }
 g.cash=g.cash.filter(c=>{
  if(distance(c,g.thief)>22)return true;
  g.score+=c.value;g.clues.push({...c,kind:'cash',until:g.t+8});return false;
 });
 g.clues=g.clues.filter(c=>c.until>g.t);
}
export function snapshot(g,role){
 const allowed=p=>role==='thief'||visible(g.police,p,g.t);
 return {t:g.t,winner:g.winner,score:g.score,remaining:g.cash.length,police:{...g.police},
  thief:allowed(g.thief)?{...g.thief}:null,cash:g.cash.filter(allowed),clues:g.clues.filter(allowed)};
}
