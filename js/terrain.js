/* P2b floor-local special terrain. Dry cells must remain connected without equipment. */
(function(root){
"use strict";
function init(ctx){
 const {G,S,say,mc}=ctx,{idx,cell,step,DIRS,dist,reachable,shuffle,random}=ctx.grid;
 const inner=(m,x,y)=>x>0&&y>0&&x<m.width-1&&y<m.height-1;
 const tile=(m,x,y)=>inner(m,x,y)?m.tiles[idx(m,x,y)]:0;
 const plain=m=>{m.specials=[];m.secrets=[];return m};
 const validDry=m=>{const r=reachable(m,m.start);return r.has(idx(m,m.stairs.x,m.stairs.y))&&m.tiles.every((v,i)=>v!==1||r.has(i))};
 const roomCells=(m,r)=>m.tiles.flatMap((v,i)=>v===1&&m.roomIds[i]===r?[i]:[]);
 function obstacle(m,r,rng,kind,count){
  let n=0;for(const k of shuffle(rng,roomCells(m,r))){
   if(n>=count)break;if(k===idx(m,m.start.x,m.start.y)||k===idx(m,m.stairs.x,m.stairs.y))continue;
   m.tiles[k]=kind;if(!validDry(m)){m.tiles[k]=1;continue}n++;
  }return n;
 }
 function enlarge(m,r,rng){
  const R=m.rooms[r];let n=0;for(const side of shuffle(rng,[0,1,2,3])){
   for(let j=0;j<3;j++){
    const x=R.x-(side===0?1:0),y=R.y-(side===1?1:0),w=R.w+(side===0||side===2?1:0),h=R.h+(side===1||side===3?1:0);
    const cells=[];let ok=true;for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){
     if(xx>=R.x&&xx<R.x+R.w&&yy>=R.y&&yy<R.y+R.h)continue;
     if(!inner(m,xx,yy)||m.roomIds[idx(m,xx,yy)]>=0||secretAt(m,idx(m,xx,yy))){ok=false;break}cells.push(idx(m,xx,yy))}
    if(!ok||cells.length===0)break;
    for(const k of cells){m.tiles[k]=1;m.roomIds[k]=r}Object.assign(R,{x,y,w,h});n++;
   }if(n>=3)break;
  }return n>0;
 }
 function pocket(m,r,rng){
  const occupied=new Set(m.secrets.flatMap(o=>[o.door,...o.cells]));
  for(const k of shuffle(rng,roomCells(m,r)))for(const [dx,dy] of shuffle(rng,DIRS.filter(([x,y])=>!x||!y))){
   const x=k%m.width,y=Math.floor(k/m.width),px=-dy,py=dx,door={x:x+dx,y:y+dy};
   const coords=[door];for(let a=2;a<=3;a++)for(let b=0;b<=1;b++)coords.push({x:x+a*dx+b*px,y:y+a*dy+b*py});
   if(coords.some(z=>!inner(m,z.x,z.y)||tile(m,z.x,z.y)!==0||occupied.has(idx(m,z.x,z.y))))continue;
   const cells=coords.slice(1).map(z=>idx(m,z.x,z.y)),dk=idx(m,door.x,door.y);
   // Pocket must be insulated from other rooms until the door is opened.
   if(cells.some(i=>DIRS.some(([a,b])=>{const xx=i%m.width+a,yy=Math.floor(i/m.width)+b;return tile(m,xx,yy)!==0&&!coords.some(z=>z.x===xx&&z.y===yy)})))continue;
   m.secrets.push({room:r,door:dk,cells,opened:false});return true;
  }return false;
 }
 function decorate(s){
  const m=plain(s.map);if(s.phase!=="playing")return;const rates=ctx.definition(s).special_rates,rng={rng:((s.rng^0x1245aaff)>>>0)||1};
  // Each room can host at most one special feature. Start room stays safe.
  const storefronts=m.rooms.map((_,r)=>r).filter(r=>r>0&&r!==m.roomIds[idx(m,m.stairs.x,m.stairs.y)]),commerceRoom=storefronts.length&&random(rng)<(s.dungeon==="D09"?.85:.08)?ctx.grid.pick(rng,storefronts):-1;
  for(let r=1;r<m.rooms.length;r++){
   const kinds=shuffle(rng,["large_room","secret_room","monster_house","water"]);
   let chosen=(r===commerceRoom)?"shop":null;
   for(const kind of kinds){if(chosen)break;if(random(rng)>=rates[kind])continue;
    if(kind==="large_room"&&!enlarge(m,r,rng))continue;
    if(kind==="secret_room"&&!pocket(m,r,rng))continue;
    if(kind==="water"&&!obstacle(m,r,rng,2,4))continue;
    chosen=kind;break;
   }
   if(chosen)m.specials.push({room:r,kind:chosen,triggered:false});
   else if(random(rng)<.12&&obstacle(m,r,rng,3,1))m.specials.push({room:r,kind:"rubble",triggered:false});
  }
 }
 function secretAt(m,i){return m.secrets.find(o=>!o.opened&&(o.door===i||o.cells.includes(i)))}
 function openSecret(s,o){if(!o||o.opened)return false;const m=s.map;o.opened=true;for(const i of [o.door,...o.cells]){m.tiles[i]=1;m.roomIds[i]=-1;m.seen[i]=true}
  for(const i of o.cells.slice(0,2))if(ctx.floorLoad(s)<ctx.floorCapacity)s.items.push({...ctx.drop(s),x:i%m.width,y:Math.floor(i/m.width)});
  say(s,"隠し部屋を発見した。");return true
 }
 function search(s,dir){const [dx,dy]=DIRS[dir],P=s.player,m=s.map;const i=idx(m,P.x+dx,P.y+dy);return openSecret(s,m.secrets.find(o=>!o.opened&&o.door===i))}
 function canOccupy(s,x,y){const m=s.map,P=s.player,t=tile(m,x,y);if(!inner(m,x,y))return false;if(t===1)return true;if(S.has(P,"seal"))return false;return t===2?G.has(P,"water_walk"):t===0&&!secretAt(m,idx(m,x,y))&&G.has(P,"wall_walk")}
 function move(s,dx,dy){const P=s.player,m=s.map,x=P.x+dx,y=P.y+dy;if(!canOccupy(s,x,y))return false;
  if(dx&&dy)return cell(m,P.x,P.y)&&step(m,P.x,P.y,dx,dy);return true}
 function contact(s,e){const P=s.player,dx=P.x-e.x,dy=P.y-e.y;return dist(P,e)===1&&(step(s.map,e.x,e.y,dx,dy)||tile(s.map,P.x,P.y)===2&&(!dx||!dy))}
 function rescue(s,force=false){const P=s.player,m=s.map;if(cell(m,P.x,P.y)||!force&&canOccupy(s,P.x,P.y))return;
  const safe=m.tiles.flatMap((v,k)=>v===1?[{x:k%m.width,y:Math.floor(k/m.width)}]:[]).filter(z=>!s.enemies.some(e=>e.x===z.x&&e.y===z.y)&&!ctx.T.at(s,z.x,z.y));safe.sort((a,b)=>dist(P,a)-dist(P,b));if(safe.length){Object.assign(P,safe[0]);say(s,"通行能力が失われたため安全な床へ戻った。")}
 }
 function breakObject(s,dir){const P=s.player,m=s.map,[dx,dy]=DIRS[dir],x=P.x+dx,y=P.y+dy;if(!inner(m,x,y)||dx&&dy&&!step(m,P.x,P.y,dx,dy))return false;
  const k=idx(m,x,y);if(m.tiles[k]===3){m.tiles[k]=1;say(s,"障害物を破壊した。");return true}
  const t=ctx.T.at(s,x,y);if(t){s.traps=s.traps.filter(z=>z!==t);say(s,"罠を破壊した。");return true}return false
 }
 function enterRoom(s){const m=s.map,P=s.player,r=m.roomIds[idx(m,P.x,P.y)],h=m.specials.find(z=>z.room===r&&z.kind==="monster_house"&&!z.triggered);if(!h)return;
  h.triggered=true;const remaining=mc.enemy_limit-s.enemies.length,spots=shuffle(s,ctx.emptyCells(s).filter(z=>m.roomIds[idx(m,z.x,z.y)]===r));let n=0;
  while(n<Math.min(8,remaining)&&spots.length){if(ctx.spawn(s,spots.pop()))n++}
  for(const e of s.enemies)if(m.roomIds[idx(m,e.x,e.y)]===r)e.alertUntil=s.turn+10;
  say(s,"モンスターハウス！ "+n+"体の敵が出現した。")
 }
 function valid(s){const m=s.map;if(!Array.isArray(m.specials)||!Array.isArray(m.secrets)||m.specials.length>m.rooms.length||m.secrets.length>m.rooms.length)return false;
  const ids=new Set(),cells=new Set();for(const z of m.specials){if(!Number.isInteger(z.room)||z.room<=0||z.room>=m.rooms.length||ids.has(z.room)||!["large_room","secret_room","monster_house","water","rubble","shop"].includes(z.kind)||typeof z.triggered!=="boolean")return false;ids.add(z.room)}
  const secretRooms=new Set();for(const o of m.secrets){if(secretRooms.has(o.room)||!m.specials.some(z=>z.room===o.room&&z.kind==="secret_room")||typeof o.opened!=="boolean"||!Array.isArray(o.cells)||o.cells.length!==4)return false;for(const i of [o.door,...o.cells]){if(!Number.isInteger(i)||i<0||i>=m.tiles.length||!inner(m,i%m.width,Math.floor(i/m.width))||cells.has(i)||m.tiles[i]!== (o.opened?1:0))return false;cells.add(i)}secretRooms.add(o.room)}
  return validDry(m)
 }
 // Supplemental elemental attacks table is a reversible runtime rule, not a master edit.
 const elements={"M09-3":"fire","M09-4":"fire","M15-3":"lightning","M15-4":"lightning","M20-3":"ice","M20-4":"ice","M28-3":"ice","M28-4":"ice","M18-4":"magic","M19-4":"magic","M29-4":"magic"};
 const label={fire:"火炎",ice:"氷結",lightning:"雷鳴",magic:"魔力"};
 const statuses={fire:"burn",ice:"freeze",lightning:"paralyze"};
 function reduce(s,n,kind){if(!kind||!n)return n;const P=s.player;if(ctx.T.immune(P,kind))return 0;return Math.max(1,Math.round(n*(1-ctx.grid.clamp(G.sum(P,kind+"_resist"),0,.95))))}
 return {plain,decorate,search,secretAt,openSecret,canOccupy,move,rescue,breakObject,enterRoom,valid,contact,elements,label,statuses,reduce};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyTerrain=init;
})(globalThis);
