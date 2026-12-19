/* Scroll effect dispatch and explicit target validation. No identification/blessing until P1f. */
(function(root){
"use strict";
function init(ctx){
 const {G,S,T,c,get,say}=ctx,{idx,dist,step,shuffle,pick}=ctx.grid;
 const at=(a,b)=>a.x===b.x&&a.y===b.y;
 const safe=(s,a)=>s.sanctuary.some(z=>at(z,a));
 const roomTargets=(s,list)=>{const P=s.player,m=s.map,r=m.roomIds[idx(m,P.x,P.y)];return list.filter(z=>r>=0?m.roomIds[idx(m,z.x,z.y)]===r:dist(z,P)<=1&&step(m,P.x,P.y,z.x-P.x,z.y-P.y))};
 const targetOps=new Set(["enhance_weapon","enhance_shield","mark","merge","remove_mark","identify","bless","curse_item","change_item","send_warehouse"]);
 const candidates=(s,op)=>G.all(s.player).filter(i=>{
  const t=G.type(i.id);
  if(i.shopUnpaid||i.militaryLoan||i.locked)return false;
  if(op==="curse_item")return !i.cursed;
  if(op==="change_item"||op==="send_warehouse")return s.player.bag.includes(i)&&!i.militaryLoot&&!i.stolenGoods&&G.type(i.id)!=="pot"&&(op!=="change_item"||!G.gear(i.id)&&(i.qty===1||G.room(s.player,i)||s.warehouse.length<s.warehouseCap));
  if(op==="identify")return i.identified===false;
  if(op==="bless")return i.identified===false||!i.blessed;
  if(i.identified===false)return false;
  if(op==="enhance_weapon"||op==="enhance_shield")return t===op.split("_")[1]&&i.plus<G.cap(i);
  if(op==="mark")return t==="shield"&&!i.marks.includes("錆")&&i.marks.length<G.capacity(i);
  if(op==="remove_mark")return ["weapon","shield"].includes(t)&&i.marks.length>0;
  if(op==="merge")return ["weapon","shield"].includes(t)&&materials(s,i).length>0;
  return false
 });
 function materials(s,base){if(base.plus>=G.cap(base))return [];return s.player.bag.filter(i=>i.uid!==base.uid&&!i.locked&&!base.locked&&!i.shopUnpaid&&!base.shopUnpaid&&i.identified!==false&&!i.cursed&&!i.militaryLoan&&!base.militaryLoan&&!base.cursed&&G.type(i.id)===G.type(base.id)&&new Set([...base.marks,...i.marks]).size<=G.capacity(base))}
 const handlers={
  stairs_reveal:s=>{const path=ctx.grid.reachable(s.map,s.player);for(let k=idx(s.map,s.map.stairs.x,s.map.stairs.y);path.has(k)&&k>=0;k=path.get(k))s.map.seen[k]=true;s.map.seen[idx(s.map,s.map.stairs.x,s.map.stairs.y)]=true;s.stairsRevealed=true;say(s,"階段の位置を発見した。")},
  stairs_warp:s=>{Object.assign(s.player,s.map.stairs);say(s,"階段へ転移した。")},
  floor_jump:(s,v)=>{s.fastPending=false;s.turn++;s.floor=v==="last"?ctx.definition(s).floors:Math.min(ctx.definition(s).floors??Number.MAX_SAFE_INTEGER,s.floor+v);ctx.generate(s);say(s,"階層を跳躍した。");},
  curse_item:(s,v,i)=>ctx.I.curse(s,i),
  change_item:(s,v,i)=>{const replacement=G.newItem(s,pick(s,ctx.master.items.filter(x=>G.group(x.id)===G.group(i.id)&&x.id!==i.id)).id);G.take(s.player,i.uid);if(!G.add(s.player,replacement))s.warehouse.push(replacement);say(s,"道具が変化した。")},
  send_warehouse:(s,v,i)=>{s.warehouse.push(i);s.player.bag=s.player.bag.filter(x=>x!==i);say(s,"倉庫へ転送した。")},
  heal_player:s=>{s.player.hp=s.player.maxHP;say(s,"HPが全回復した。")},

  uncurse:s=>ctx.I.uncurseAll(s),
  identify:(s,v,i)=>v==="all"?ctx.I.revealAll(s):ctx.I.reveal(s,i),
  bless:(s,v,i)=>{ctx.I.bless(i);say(s,G.name(i)+"を祝福した。")},
  enhance_weapon:(s,v,i)=>{i.plus=Math.min(G.cap(i),i.plus+v);ctx.Records.add(s,"enhances");ctx.Records.max(s,"enhance_max",i.plus);say(s,G.name(i)+"に強化した。")},
  enhance_shield:(s,v,i)=>handlers.enhance_weapon(s,v,i),
  mark:(s,v,i)=>{i.marks.push(v);say(s,"印「"+v+"」を付与した。")},
  merge:(s,v,i,a)=>{const j=materials(s,i).find(x=>x.uid===a.material);i.plus=G.mergedPlus(i,j,true);if(j.stolenGoods)i.stolenGoods=true;i.marks=[...new Set([...i.marks,...j.marks])];G.take(s.player,j.uid);ctx.Records.add(s,"merges");ctx.Records.max(s,"enhance_max",i.plus);say(s,G.name(i)+"に合成した。")},
  remove_mark:(s,v,i,a)=>{i.marks=i.marks.filter(m=>m!==a.mark);say(s,"印「"+a.mark+"」を消去した。")},
  reveal_floor:s=>{s.map.seen.fill(true);T.revealAll(s);say(s,"フロアの地形と罠を発見した。")},
  remove_traps:s=>{say(s,s.traps.length+"個の罠を消去した。");s.traps=[]},
  spawn_traps:(s,v)=>{const defs=ctx.master.traps.filter(t=>t.min_floor<=s.floor&&t.weight>0),spots=shuffle(s,T.freeCells(s,{rooms:true,noItems:true,noTraps:true,excludeStart:true}).filter(z=>!safe(s,z)));let n=Math.min(v,spots.length,Math.max(0,24-s.traps.length));if(!defs.length)n=0;for(let i=0;i<n;i++){const z=spots[i],d=pick(s,defs);s.traps.push(T.make(s,d.id,z.x,z.y))}say(s,n+"個の罠が出現した。")},
  gather_items:s=>{const P=s.player,m=s.map,r=m.roomIds[idx(m,P.x,P.y)],spots=T.freeCells(s,{rooms:r>=0,noItems:true,noTraps:true}).filter(z=>r>=0?m.roomIds[idx(m,z.x,z.y)]===r:dist(z,P)<=1).sort((a,b)=>dist(a,P)-dist(b,P));let n=0;for(const i of s.items){if(r>=0&&m.roomIds[idx(m,i.x,i.y)]===r)continue;if(!spots.length)break;Object.assign(i,spots.shift());n++}say(s,n+"個の道具を集めた。")},
  room_status:(s,v)=>{for(const e of roomTargets(s,s.enemies))S.apply(s,e,v[0],v[1]);},
  room_damage:(s,v)=>{for(const e of roomTargets(s,s.enemies).slice()){if(S.has(e,"invulnerable"))continue;const n=ctx.rangedDamage(s,e,v);e.hp-=n;ctx.fxDamage(s,e,n);S.onHit(s,e,s.turn+1);say(s,get(e.id).name+"に "+n+" ダメージ。");if(e.hp<=0)ctx.killEnemy(s,e)}},
  safe_tile:s=>{const {x,y}=s.player;if(!safe(s,s.player))s.sanctuary.push({x,y});say(s,"足元に聖域が生まれた。")},
  summon:(s,v)=>{const spots=shuffle(s,T.freeCells(s,{rooms:true,noItems:true,noTraps:true}).filter(z=>!safe(s,z))).sort((a,b)=>dist(a,s.player)-dist(b,s.player));let n=0;while(n<v&&spots.length&&s.enemies.length<c.map.enemy_limit){ctx.spawn(s,spots.shift());n++}say(s,n+"体の魔物が現れた。")},
  warp:s=>{const spots=T.freeCells(s,{rooms:false,noTraps:true});if(spots.length){Object.assign(s.player,pick(s,spots));say(s,"別の場所へ転移した。")}},
  return:s=>{s.fastPending=false;s.turn++;ctx.B.tick(s);s.phase="returned";ctx.F.clear(s);s.reason="緊急帰還";say(s,"緊急帰還した。")}
 };
 const canUse=id=>["scroll","pot"].includes(get(id)?.category)&&id!=="PO12"&&get(id).effects.every(e=>Object.hasOwn(handlers,e.op));
 const targetOp=id=>get(id)?.effects.find(e=>targetOps.has(e.op)&&!(e.op==="identify"&&e.value==="all"))?.op;
 function use(s,item,a={}){
  const effects=get(item.id).effects;
  if((s.shopWanted||s.shopDebt?.length)&&(item.id==="SC24"||effects.some(e=>["stairs_warp","floor_jump","send_warehouse"].includes(e.op))))return false;
  if(effects.some(e=>e.op==="floor_jump"&&(ctx.Tutorial.active(s)||s.dungeon==="D08"||s.floor>= (ctx.definition(s).floors??Number.MAX_SAFE_INTEGER)||e.value==="last"&&!ctx.definition(s).floors)))return false;
  if(effects.some(e=>e.op==="stairs_warp")&&s.enemies.some(e=>e.x===s.map.stairs.x&&e.y===s.map.stairs.y))return false;
  if(effects.some(e=>e.op==="send_warehouse")&&s.warehouse.length>=s.warehouseCap)return false;
  if(item.cursed||!canUse(item.id)||!s.player.bag.includes(item)||s.phase!=="playing"&&!(s.phase==="hub"&&["SC03","PO09","SC08","PO03","SC04","PO07"].includes(item.id)))return false;
  const op=targetOp(item.id);let i;if(op){i=candidates(s,op).find(x=>x.uid===a.target);if(!i||i.uid===item.uid||op==="merge"&&!materials(s,i).some(x=>x.uid===a.material)||op==="remove_mark"&&!i.marks.includes(a.mark))return false}
  if(op==="merge"&&!ctx.Tutorial.active(s)){if(s.gold<500)return false;s.gold-=500;ctx.Records.add(s,"gold_spent",500)}
  ctx.I.reveal(s,item);if(!ctx.I.preserve(s,item))G.take(s.player,item.uid);else say(s,"祝福により巻物が残った。");
  for(const e of get(item.id).effects)handlers[e.op](s,e.value,i,a);
  say(s,get(item.id).name+"を使用した。");return true
 }
 const supported=ctx.master.items.filter(i=>canUse(i.id));
 return {canUse,use,targetOp,candidates,materials,safe,supported,handlers};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyScrolls=init;
})(globalThis);
