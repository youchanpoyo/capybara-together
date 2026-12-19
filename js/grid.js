/* Seeded RNG and grid primitives. */
(function(root){
"use strict";
const DIRS=[[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];
const idx=(m,x,y)=>y*m.width+x;
const inside=(m,x,y)=>x>=0&&y>=0&&x<m.width&&y<m.height;
const cell=(m,x,y)=>inside(m,x,y)&&m.tiles[idx(m,x,y)]===1;
const step=(m,x,y,dx,dy)=>!!(dx||dy)&&Math.abs(dx)<=1&&Math.abs(dy)<=1&&cell(m,x+dx,y+dy);
// Line of sight and flying projectiles retain the old corner obstruction.
const strictStep=(m,x,y,dx,dy)=>step(m,x,y,dx,dy)&&(!dx||!dy||(cell(m,x+dx,y)&&cell(m,x,y+dy)));
const dist=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function random(s){let x=s.rng>>>0;x^=x<<13;x^=x>>>17;x^=x<<5;s.rng=x>>>0||1;return s.rng/4294967296}
const int=(s,a,b)=>a+Math.floor(random(s)*(b-a+1));
const pick=(s,a)=>a[int(s,0,a.length-1)];
function shuffle(s,a){a=a.slice();for(let i=a.length-1;i>0;i--){let j=int(s,0,i);[a[i],a[j]]=[a[j],a[i]]}return a}
function reachable(m,start,blocked=null,known=null){
 const startI=idx(m,start.x,start.y), q=[startI], prev=new Map([[startI,-1]]);
 for(let n=0;n<q.length;n++){let k=q[n],x=k%m.width,y=Math.floor(k/m.width);
 for(const [dx,dy] of DIRS){if(!step(m,x,y,dx,dy))continue;let ni=idx(m,x+dx,y+dy);if(prev.has(ni)||blocked?.has(ni)||(known&&!known[ni]))continue;prev.set(ni,k);q.push(ni)}}
 return prev;
}
function mapGen(s,cfg){
 const width=cfg.width,height=cfg.height;
 // Six spatial sectors. Random-sized rooms, separated by walls with connected corridors.
 const sectors=Array.from({length:6},(_,i)=>({x:(i%3)*10,y:Math.floor(i/3)*12,w:10,h:12}));
 const chosen=shuffle(s,sectors).slice(0,int(s,...cfg.rooms));
 const m={width,height,tiles:Array(width*height).fill(0),roomIds:Array(width*height).fill(-1),rooms:[]};
 const mark=(x,y,r=-1)=>{if(x>0&&y>0&&x<width-1&&y<height-1){const i=idx(m,x,y);m.tiles[i]=1;if(r>=0)m.roomIds[i]=r}};
 chosen.forEach((z,i)=>{let w=int(s,5,7),h=int(s,5,9),x=z.x+int(s,1,z.w-w-1),y=z.y+int(s,1,z.h-h-1);const r={x,y,w,h,cx:x+Math.floor(w/2),cy:y+Math.floor(h/2)};m.rooms.push(r);for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)mark(xx,yy,i)});
 // Minimal spanning connection; optional additional corridor. Every room is reachable.
 const connected=[0],remaining=m.rooms.map((_,i)=>i).slice(1);
 function corridor(a,b){let x=a.cx,y=a.cy;const hx=()=>{while(x!==b.cx){x+=Math.sign(b.cx-x);mark(x,y)}},hy=()=>{while(y!==b.cy){y+=Math.sign(b.cy-y);mark(x,y)}};if(random(s)<.5){hx();hy()}else{hy();hx()}}
 while(remaining.length){let best=[-1,-1,Infinity];for(const a of connected)for(const b of remaining){const A=m.rooms[a],B=m.rooms[b],d=Math.abs(A.cx-B.cx)+Math.abs(A.cy-B.cy);if(d<best[2])best=[a,b,d]}corridor(m.rooms[best[0]],m.rooms[best[1]]);connected.push(best[1]);remaining.splice(remaining.indexOf(best[1]),1)}
 if(m.rooms.length>3&&random(s)<.4)corridor(m.rooms[0],m.rooms[m.rooms.length-1]);
 const a=m.rooms[0],start={x:a.cx,y:a.cy},far=m.rooms.slice(1).sort((r,t)=>Math.abs(t.cx-a.cx)+Math.abs(t.cy-a.cy)-Math.abs(r.cx-a.cx)-Math.abs(r.cy-a.cy))[0],stairs={x:far.cx,y:far.cy};
 m.start=start;m.stairs=stairs;m.seen=Array(width*height).fill(false);
 if(!reachable(m,start).has(idx(m,stairs.x,stairs.y)))throw Error("Map connectivity failure");
 return m;
}

const api={DIRS,idx,inside,cell,step,strictStep,dist,clamp,random,int,pick,shuffle,reachable,mapGen};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.CapyGrid=api;
})(globalThis);
