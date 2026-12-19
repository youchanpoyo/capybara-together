/* P1c: floor trap placement, discovery and data-driven effect dispatch.
   Rules specific to this stage (not individual trap content) live here. */
(function(root){
"use strict";
function init(ctx){
 const {master,c,mc,d,G,get,S,diff,say,uid}=ctx,{DIRS,idx,cell,step,dist,random,int,pick,shuffle,clamp}=ctx.grid;
 const ALERT_TURNS=10;
 const definitions=new Map(master.traps.map(t=>[t.id,t]));
 const immune=(P,id)=>G.active(P).some(e=>e.op==="immune"&&[e.value].flat().includes(id));
 const at=(s,x,y)=>s.traps.find(t=>t.x===x&&t.y===y);
 const make=(s,id,x,y)=>({uid:uid(s),id,x,y,revealed:false});
 const inRoom=(s,x,y)=>cell(s.map,x,y)&&s.map.roomIds[idx(s.map,x,y)]>=0;
 const isStairs=(s,x,y)=>x===s.map.stairs.x&&y===s.map.stairs.y;
 const isStart=(s,x,y)=>x===s.map.start.x&&y===s.map.start.y;
 const occupied=(s,x,y)=>s.player.x===x&&s.player.y===y||s.enemies.some(e=>e.x===x&&e.y===y);
 const itemAt=(s,x,y)=>s.items.some(i=>i.x===x&&i.y===y)||!!ctx.Shop.at(s,x,y);
 function freeCells(s,{rooms=true,noItems=false,noTraps=false,excludeStart=false}={}){
  return s.map.tiles.flatMap((v,i)=>{const x=i%s.map.width,y=Math.floor(i/s.map.width);return v===1&&(!rooms||inRoom(s,x,y))&&!isStairs(s,x,y)&&(!excludeStart||!isStart(s,x,y))&&!occupied(s,x,y)&&!ctx.R.safe(s,{x,y})&&(!noItems||!itemAt(s,x,y))&&(!noTraps||!at(s,x,y))?[{x,y}]:[]});
 }
 function generate(s){
  s.traps=[];
  const available=master.traps.filter(t=>t.min_floor<=s.floor&&t.weight>0);
  if(!available.length)return;
  let spots=shuffle(s,freeCells(s,{rooms:true,noItems:true,noTraps:true,excludeStart:true}));
  const count=Math.max(0,Math.round(int(s,...mc.traps)*mc.trap_base_multiplier*diff(s).trap_count));
  const weight=available.reduce((n,t)=>n+t.weight,0);
  for(let i=0;i<count&&spots.length;i++){let roll=random(s)*weight;let def=available.find(t=>(roll-=t.weight)<0)||available.at(-1);let {x,y}=spots.pop();s.traps.push(make(s,def.id,x,y))}
  revealEquipped(s);
 }
 function reveal(s,t){if(!t||t.revealed)return false;t.revealed=true;return true}
 function revealAll(s){let count=0;for(const t of s.traps)if(reveal(s,t))count++;return count}
 function revealEquipped(s){if(G.has(s.player,"reveal_traps"))revealAll(s)}
 function search(s,dir){const [dx,dy]=DIRS[dir];const P=s.player;if(!step(s.map,P.x,P.y,dx,dy))return false;const t=at(s,P.x+dx,P.y+dy);if(reveal(s,t)){say(s,definitions.get(t.id).name+"を発見した。");return true}return false}
 function damage(s,def,value){
  const P=s.player;if(S.has(P,"invulnerable")){say(s,"無敵で罠のダメージを防いだ。");return}
  const blast=def.effects.some(e=>e.op==="explosion");
  if(blast&&immune(P,"explosion")){say(s,"爆発を無効化した。");return}
  let resist=G.sum(P,"all_resist");
  if(blast)resist+=G.sum(P,"explosion_resist");
  if(["TR03","TR04"].includes(def.id))resist+=G.sum(P,"ranged_resist");
  const amount=Math.max(1,Math.round(value*diff(s).trap_damage*(1-clamp(resist,0,c.caps.damage_reduction))));
  ctx.Records.damage(s);P.hp-=amount;ctx.fxDamage(s,P,amount);S.onHit(s,P,s.turn+1);say(s,"罠で "+amount+" ダメージ。");
  if(P.hp<=0)ctx.end(s,def.name,def.id);
 }
 const handlers={
  damage:(s,def,v)=>damage(s,def,v),
  hp_damage_fraction:(s,def,v)=>damage(s,def,Math.max(1,Math.floor(s.player.maxHP*v))),
  status:(s,def,v)=>S.apply(s,s.player,v[0],v[1]),
  hunger:(s,def,v)=>{s.player.hunger=clamp(s.player.hunger+v,0,c.player.max_hunger);say(s,"満腹度が "+Math.abs(v)+" 変化した。")},
  enhance_shield:(s,def,v)=>{const P=s.player;if(immune(P,"rust")){say(s,"錆を無効化した。");return}const shield=P.equipment.shield;if(shield){const old=shield.plus;shield.plus=clamp(shield.plus+v,0,G.cap(shield));say(s,old!==shield.plus?"盾の強化値が低下した。":"盾の強化値はこれ以上低下しない。")}},
  curse:(s,def,v)=>{const P=s.player;if(immune(P,"curse")){say(s,"呪いを無効化した。");return}const eligible=G.occupied(P).filter(i=>!i.cursed);if(eligible.length){let i=pick(s,eligible);ctx.I.curse(s,i);say(s,G.name(i)+"が呪われた。")}else say(s,"呪う対象がなかった。")},
  warp:(s,def,v)=>{const P=s.player;if(G.has(P,"warp_immune")){say(s,"転移を無効化した。");return}let cells=freeCells(s,{rooms:false,noTraps:true,excludeStart:false});if(cells.length){const spot=pick(s,cells);P.x=spot.x;P.y=spot.y;say(s,"別の場所へ転移した。")}},
  drop_random:(s,def,v)=>{const P=s.player;let dropped=0;for(let n=0;n<v;n++){const paid=P.bag.filter(i=>!i.shopUnpaid);if(!paid.length||ctx.floorLoad(s)>=ctx.floorCapacity)break;const i=pick(s,paid);const choices=[{x:P.x,y:P.y},...DIRS.filter(([dx,dy])=>step(s.map,P.x,P.y,dx,dy)).map(([dx,dy])=>({x:P.x+dx,y:P.y+dy}))];const pos=choices.find(q=>!isStairs(s,q.x,q.y)&&!itemAt(s,q.x,q.y)&&!s.enemies.some(e=>e.x===q.x&&e.y===q.y));if(!pos)break;P.bag=P.bag.filter(x=>x.uid!==i.uid);s.items.push({...i,...pos});dropped++;say(s,G.name(i)+"を落とした。")}if(!dropped)say(s,"落とせる持ち物がなかった。")},
  alert_enemies:(s,def,v)=>{for(const e of s.enemies)e.alertUntil=Math.max(e.alertUntil||0,s.turn+ALERT_TURNS);say(s,"敵が警報に反応した。")},
  summon:(s,def,v)=>{let cells=shuffle(s,freeCells(s,{rooms:true,noTraps:true,noItems:true}));cells.sort((a,b)=>dist(a,s.player)-dist(b,s.player));let n=0;while(n<v&&cells.length&&s.enemies.length<mc.enemy_limit){ctx.spawn(s,cells.shift());n++}say(s,n+"体の魔物が召喚された。")},
  unequip:(s,def,v)=>{let n=0;for(const k of Object.keys(s.player.equipment))if(G.unequip(s.player,k))n++;say(s,n?n+"個の装備が外れた。":"外せる装備がなかった。")},
  explosion:(s,def,v)=>{const fraction=def.effects.find(e=>e.op==="hp_damage_fraction")?.value||0;for(const e of s.enemies.slice()){if(dist(e,s.player)>1||S.has(e,"invulnerable"))continue;const n=Math.max(1,Math.floor(e.maxHP*fraction));e.hp-=n;ctx.fxDamage(s,e,n);S.onHit(s,e,s.turn+1);if(e.hp<=0)ctx.killEnemy(s,e)}},
  next_floor:(s,def,v,result)=>{result.nextFloor=true}
 };
 function trigger(s){
  const P=s.player,t=at(s,P.x,P.y),result={triggered:false,nextFloor:false};
  if(!t)return result;t.revealed=true;ctx.Records.trap(s,t.id);result.triggered=true;const def=definitions.get(t.id);say(s,def.name+"が発動した。");
  if(G.has(P,"trap_immune")){say(s,"罠を無効化した。");return result}
  for(const effect of def.effects){if(s.phase!=="playing")break;const fn=handlers[effect.op];if(!fn)throw Error("Unknown trap operation: "+effect.op);fn(s,def,effect.value,result)}
  if(s.phase!=="playing")result.nextFloor=false;
  if(result.nextFloor&&!ctx.infinite(ctx.definition(s))&&s.floor>=ctx.definition(s).floors){result.nextFloor=false;say(s,"最下層のため落下できなかった。")}
  return result
 }
 function valid(s){if(!Array.isArray(s.traps)||s.traps.length>50)return false;const spots=new Set();return s.traps.every(t=>{const d=definitions.get(t.id);if(!d||d.min_floor>s.floor||!Number.isInteger(t.x)||!Number.isInteger(t.y)||!inRoom(s,t.x,t.y)||isStart(s,t.x,t.y)||isStairs(s,t.x,t.y)||typeof t.revealed!=="boolean"||spots.has(idx(s.map,t.x,t.y)))return false;spots.add(idx(s.map,t.x,t.y));return true})}
 return {at,make,generate,revealAll,revealEquipped,search,trigger,valid,immune,freeCells,handlers}
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyTraps=init;
})(globalThis);
