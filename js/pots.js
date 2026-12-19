/* Pot inventory, effects and lifecycle. All content records retain distinct UIDs. */
(function(root){
"use strict";
function init(ctx){
 const {G,c,get,say,S,T}=ctx,{idx,dist,shuffle,pick}=ctx.grid;
 const effects=i=>get(i.id).effects;
 const op=i=>effects(i)[0].op;
 const free=i=>i.potCapacity-i.contents.length-i.potSpent-i.captured.length;
 const preserving=i=>op(i)==="store";
 const insertOps=new Set(["store","merge","enhance","weaken","change","curse","uncurse","warehouse","identify","bless"]);
 const deferred=new Set();
 const isPot=i=>i&&G.type(i.id)==="pot";
 const canInsert=(s,pot,i)=>{
  if(!isPot(pot)||pot.identified===false||pot.cursed||!i||!s.player.bag.includes(pot)||!s.player.bag.includes(i)||isPot(i)||i.militaryLoan||i.uid===pot.uid||free(pot)<=0||!insertOps.has(op(pot)))return false;
  const t=G.type(i.id),action=op(pot),base=pot.contents[0];
  if(action==="merge")return i.identified!==false&&["weapon","shield"].includes(t)&&(!base||G.type(base.id)===t&&!i.cursed&&new Set([...pot.contents.flatMap(j=>j.marks),...i.marks]).size<=G.capacity(base));
  if(action==="enhance"||action==="weaken")return ["weapon","shield"].includes(t)||t==="staff";

  if(action==="warehouse")return s.warehouse.length<s.warehouseCap;
  return true
 };
 const insertHandlers={
  store:(s,pot,i)=>pot.contents.push(i),
  merge:(s,pot,i)=>pot.contents.push(i),
  enhance:(s,pot,i)=>pot.contents.push(i),
  weaken:(s,pot,i)=>pot.contents.push(i),
  change:(s,pot,i)=>{
   const pool=[...ctx.master.weapons,...ctx.master.shields,...ctx.master.accessories,...ctx.master.items.filter(d=>d.category!=="pot"&&(ctx.itemsApi.canUse(d.id)||ctx.Q.canCast(d.id)||ctx.Q.canThrow(d.id)||d.category==="material"))].filter(d=>d.id!==i.id);
   const changed=ctx.I.unknown(s,G.newItem(s,pick(s,pool).id));changed.uid=i.uid;if(i.militaryLoot)changed.militaryLoot=true;if(i.commercePrice)changed.commercePrice=i.commercePrice;if(i.stolenGoods)changed.stolenGoods=true;pot.contents.push(changed);say(s,G.name(i)+"が"+G.name(changed)+"に変化した。")
  },
  curse:(s,pot,i)=>{ctx.I.curse(s,i);pot.contents.push(i)},
  uncurse:(s,pot,i)=>{ctx.I.uncurse(i);pot.contents.push(i)},
  identify:(s,pot,i)=>{ctx.I.reveal(s,i);pot.contents.push(i)},
  bless:(s,pot,i)=>{ctx.I.bless(i);pot.contents.push(i)},
  warehouse:(s,pot,i)=>{s.warehouse.push(i);pot.potSpent++;say(s,"倉庫へ転送した。")}
 };
 function insert(s,pot,i){if(!canInsert(s,pot,i))return false;s.player.bag=s.player.bag.filter(x=>x!==i);insertHandlers[op(pot)](s,pot,i);say(s,G.name(i)+"を壺に入れた。");return true}
 function withdraw(s,pot,i){if(!preserving(pot)||!pot.contents.includes(i)||!G.add(s.player,i))return false;pot.contents=pot.contents.filter(x=>x!==i);say(s,G.name(i)+"を壺から取り出した。");return true}
 function outputs(pot){if(op(pot)!=="merge"||!pot.contents.length)return pot.contents.slice();const [base,...materials]=pot.contents;const i={...base,marks:[...new Set([base,...materials].flatMap(x=>x.marks))],plus:Math.min(G.cap(base),base.plus+materials.reduce((sum,x)=>sum+G.gain(base,x,true),0))};if(materials.some(x=>x.stolenGoods))i.stolenGoods=true;return [i]}
 function breakPot(s,pot){
  const P=s.player,out=outputs(pot),fee=op(pot)==="merge"&&pot.contents.length>1&&!ctx.Tutorial.active(s)?500:0;if(s.gold<fee)return false;
  if(s.phase==="hub"){
   // Atomic dry run, including stack merges. No loss if the bag is full.
   const shadow={...P,bag:P.bag.filter(i=>i!==pot).map(i=>({...i}))};
   for(const i of out)if(!G.add(shadow,{...i}))return false;
   P.bag=shadow.bag;
  }else{
   const spots=T.freeCells(s,{rooms:false,noItems:true,noTraps:true}).sort((a,b)=>dist(a,P)-dist(b,P));
   const fallback=spots[0]||s.map.tiles.flatMap((v,k)=>v===1?[{x:k%s.map.width,y:Math.floor(k/s.map.width)}]:[]).find(z=>z.x!==s.map.stairs.x||z.y!==s.map.stairs.y);
   if(ctx.floorLoad(s)+out.length>ctx.floorCapacity||out.length&&!fallback)return false; // no destructive partial operation
   P.bag=P.bag.filter(i=>i!==pot);
   for(const i of out)s.items.push({...i,...(spots.shift()||fallback)});
  }
  s.gold-=fee;if(op(pot)==="merge"&&pot.contents.length>1){ctx.Records.add(s,"merges");ctx.Records.max(s,"enhance_max",out[0].plus)}say(s,G.name(pot)+"を割った。"+out.length+"個の道具を取り出した。");return true
 }
 function use(s,pot,a){
  if(s.phase!=="playing"||free(pot)<=0)return false;
  switch(op(pot)){
   case "heal_full":s.player.hp=s.player.maxHP;pot.potSpent++;say(s,"HPが全回復した。");return true;
   case "summon":{const v=effects(pot)[0].value,spots=shuffle(s,T.freeCells(s,{rooms:true,noItems:true,noTraps:true})).sort((a,b)=>dist(a,s.player)-dist(b,s.player));let n=0;while(n<v&&spots.length&&s.enemies.length<c.map.enemy_limit){ctx.spawn(s,spots.shift());n++}pot.potSpent++;say(s,n+"体の魔物が現れた。");return true}
   case "absorb_monster_skill":{if(!Number.isInteger(a.dir)||!ctx.grid.DIRS[a.dir])return false;const dir=S.has(s.player,"confusion")?ctx.grid.int(s,0,7):a.dir;s.direction=dir;const e=ctx.Q.ray(s,dir).map(z=>s.enemies.find(t=>t.x===z.x&&t.y===z.y)).find(Boolean);if(!e){say(s,"吸収対象がいなかった。");return true}if(ctx.Shop.guard(e.id)){say(s,"警備員の能力は吸収できない。");return true}pot.captured.push(e.id);say(s,get(e.id).name+"の能力を吸収した。");return true}
   default:return false
  }
 }
 function act(s,a){
  if(!["playing","hub"].includes(s.phase))return false;const pot=s.player.bag.find(i=>i.uid===a.uid&&isPot(i));if(!pot)return false;
  if(a.type==="potProbe")return ctx.I.probe(s,pot);
  if(a.type!=="potBreak"&&(pot.identified===false||pot.cursed))return false;
  if(a.type==="potInsert")return insert(s,pot,s.player.bag.find(i=>i.uid===a.target));
  if(a.type==="potWithdraw")return withdraw(s,pot,pot.contents.find(i=>i.uid===a.target));
  if(a.type==="potBreak")return breakPot(s,pot);
  if(a.type==="potUse")return use(s,pot,a);
  if(a.type==="potRelease")return ctx.F.release(s,pot,a.index,a.dir);
  return false
 }
 function nextFloor(s){for(const pot of s.player.bag.filter(isPot)){const action=op(pot);if(!["enhance","weaken"].includes(action))continue;const delta=action==="enhance"?1:-1;for(const i of pot.contents){if(G.type(i.id)==="staff")i.charges=Math.min(get(i.id).charges[1],Math.max(0,i.charges+delta));else{const old=i.plus;i.plus=Math.min(G.cap(i),Math.max(0,i.plus+delta));if(i.plus>old){ctx.Records.add(s,"enhances");ctx.Records.max(s,"enhance_max",i.plus)}}say(s,G.name(i)+"の性能が"+(delta>0?"上昇":"低下")+"した。")}}}
 const supported=ctx.master.items.filter(d=>d.category==="pot"&&!deferred.has(d.effects[0].op));
 return {act,free,isPot,op,preserving,canInsert,nextFloor,supported,deferred,insertOps};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyPots=init;
})(globalThis);
