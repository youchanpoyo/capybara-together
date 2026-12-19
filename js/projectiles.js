/* Directional staffs and thrown items; effects use master values. */
(function(root){
"use strict";
function init(ctx){
 const {G,S,c,p,T,get,say}=ctx,{DIRS,step,dist,cell,idx,random,int,pick}=ctx.grid;
 const same=(a,b)=>a.x===b.x&&a.y===b.y;
 const free=(s,z,ignore)=>cell(s.map,z.x,z.y)&&!same(z,s.player)&&!ctx.R.safe(s,z)&&!s.enemies.some(e=>e!==ignore&&same(e,z));
 const alive=(s,e)=>s.enemies.includes(e);
 const ray=(s,dir,range=8)=>{const [dx,dy]=DIRS[dir],P=s.player,cells=[];let x=P.x,y=P.y;for(let i=0;i<range&&ctx.grid.strictStep(s.map,x,y,dx,dy);i++){x+=dx;y+=dy;cells.push({x,y})}return cells};
 const at=(s,z)=>s.enemies.find(e=>same(e,z));
 function fixedDamage(s,e,n){if(!alive(s,e)||S.has(e,"invulnerable"))return false;n=ctx.rangedDamage(s,e,n);e.hp-=n;ctx.fxDamage(s,e,n);S.onHit(s,e,s.turn+1);say(s,get(e.id).name+"に "+n+" ダメージ。");if(e.hp<=0)ctx.killEnemy(s,e);return true}
 function move(s,e,dx,dy,n){let count=0;for(let i=0;i<n;i++){const z={x:e.x+dx,y:e.y+dy};if(!step(s.map,e.x,e.y,dx,dy)||!free(s,z,e))break;Object.assign(e,z);count++}return count}
 function rank(s,e,n){const m=get(e.id),to=ctx.master.monsters.find(x=>x.family===m.family&&x.rank===m.rank+n);if(to){ctx.K.stats(s,e,to);say(s,to.name+"に変化した。")}else say(s,"これ以上ランクは変化しない。")}
 const staffHandlers={
  knockback:(s,e,v,d)=>{const [x,y]=DIRS[d];move(s,e,x,y,v)},
  swap:(s,e)=>{const P=s.player;if(!cell(s.map,P.x,P.y)||ctx.R.safe(s,P)||T.at(s,e.x,e.y)){say(s,"安全に場所を替えられない。");return}const x=P.x,y=P.y;P.x=e.x;P.y=e.y;e.x=x;e.y=y;},
  pull:(s,e,v,d)=>{const [x,y]=DIRS[d];move(s,e,-x,-y,8)},
  warp:(s,e)=>{const stairs=s.map.stairs,spots=[stairs,...T.freeCells(s,{rooms:false,noTraps:true}).filter(z=>dist(z,stairs)<=1)];const z=spots.find(z=>free(s,z,e));if(z)Object.assign(e,z)},
  status:(s,e,v)=>S.apply(s,e,v[0],v[1]),
  decoy:(s,e,v)=>{e.decoyUntil=s.turn+v+1;say(s,get(e.id).name+"が身代わりになった。")},
  transform:(s,e)=>{const pool=ctx.master.monsters.filter(m=>ctx.enemyAllowed(s,m)&&m.id!==e.id&&m.rank===get(e.id).rank);if(pool.length){const m=pick(s,pool);ctx.K.stats(s,e,m);say(s,m.name+"に変化した。")}},
  monster_rank:rank,
  heal:(s,e,v)=>{e.hp=Math.min(e.maxHP,e.hp+v);say(s,get(e.id).name+"のHPが回復した。")},
  damage:fixedDamage
 };
 const throwHandlers={damage:fixedDamage,status:(s,e,v)=>S.apply(s,e,v[0],v[1]),area:()=>{},pierce:()=>{}};
 const medicineHandlers={
  heal:staffHandlers.heal,heal_full:(s,e)=>{e.hp=e.maxHP},max_hp:(s,e,v)=>{e.maxHP=Math.min(ctx.enemyStatCap(s),e.maxHP+v)},strength:(s,e,v)=>{e.attack=Math.min(ctx.enemyStatCap(s),e.attack+v)},
  cure:(s,e,v)=>S.cure(s,e,v,s.turn+1),status:staffHandlers.status,restore_strength:()=>{},reveal_traps:()=>{},hunger:()=>{},
  attack_mult:(s,e,v,d)=>ctx.B.apply(s,"attack_mult",v,d,e),defense_mult:(s,e,v,d)=>ctx.B.apply(s,"defense_mult",v,d,e),duration:()=>{}
 };
 const canCast=id=>get(id)?.category==="staff"&&get(id).effects.every(e=>Object.hasOwn(staffHandlers,e.op));
 const canThrow=id=>{const d=get(id);return !!d&&["throw","medicine"].includes(d.category)&&d.effects.every(e=>Object.hasOwn(d.category==="medicine"?medicineHandlers:throwHandlers,e.op))};
 function direction(s,d){return S.has(s.player,"confusion")?int(s,0,7):d}
 function cast(s,item,d){
  if(s.phase!=="playing"||!s.player.bag.includes(item)||!canCast(item.id)||!Number.isInteger(item.charges)||item.charges<=0||!Number.isInteger(d)||!DIRS[d])return false;
  const gate=ctx.I.gate(s,item);if(gate!==2)return gate===1;ctx.I.reveal(s,item);d=direction(s,d);s.direction=d;if(!ctx.I.preserve(s,item))G.take(s.player,item.uid);else say(s,"祝福により杖が残った。");say(s,get(item.id).name+"を振った。");
  const target=ray(s,d).map(z=>at(s,z)).find(Boolean);if(!target){say(s,"何にも当たらなかった。");return true}
  for(const e of get(item.id).effects){if(!alive(s,target))break;staffHandlers[e.op](s,target,e.value,d)}return true
 }
 function thrown(s,item,d){
  if(s.phase!=="playing"||!s.player.bag.includes(item)||!canThrow(item.id)||!Number.isInteger(d)||!DIRS[d])return false;
  if(ctx.floorLoad(s)>=ctx.floorCapacity)return false;
  const gate=ctx.I.gate(s,item);if(gate!==2)return gate===1;ctx.I.reveal(s,item);d=direction(s,d);s.direction=d;
  const P=s.player,def=get(item.id),medicine=def.category==="medicine",handlers=medicine?medicineHandlers:throwHandlers,area=def.effects.find(e=>e.op==="area")?.value||0,pierce=!!def.effects.find(e=>e.op==="pierce")||(!S.has(P,"seal")&&G.has(P,"throw_pierce")),duration=def.effects.find(e=>e.op==="duration")?.value;
  const cells=ray(s,d),targets=[],affected=new Set();let land={x:P.x,y:P.y},hit=false;
  for(const z of cells){land=z;const e=at(s,z);if(!e)continue;targets.push(e);if(!pierce)break}
  // One physical object is removed from the stack; recover it on an entirely missed throw.
  const unit={...item,marks:[...item.marks],qty:1,uid:item.qty===1?item.uid:ctx.uid(s)};G.take(P,item.uid);
  say(s,def.name+"を投げた。");
  for(const e of targets){
   if(!alive(s,e)||affected.has(e))continue;
   if(!G.has(P,"sure_hit")&&(random(s)>=p.base_hit||random(s)<p.base_evade)){say(s,get(e.id).name+"に当たらなかった。");continue}
   hit=true;
   const victims=area?s.enemies.filter(t=>dist(t,e)<=area&&(same(t,e)||step(s.map,e.x,e.y,t.x-e.x,t.y-e.y))):[e];
   for(const t of victims){if(affected.has(t))continue;affected.add(t);for(const effect of def.effects){if(!alive(s,t))break;handlers[effect.op](s,t,medicine&&item.blessed&&effect.op==="heal"?effect.value*2:effect.value,duration)}}
  }
  if(!hit){s.items.push({...unit,...land});say(s,def.name+"は床に落ちた。")}
  return true
 }
 const decoy=(s,e)=>e.decoyUntil>s.turn;
 return {canCast,canThrow,cast,thrown,ray,decoy,staffHandlers,throwHandlers,medicineHandlers};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyProjectiles=init;
})(globalThis);
