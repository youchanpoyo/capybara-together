/* turn: independent module, explicit dependencies. */
(function(root){
"use strict";
function init(ctx){
const {c,d,p,mc,G,get,diff,basicItems,say,S,itemsApi,T}=ctx;
const {DIRS,step,dist,idx,pick,int}=ctx.grid;
const visibility=(...a)=>ctx.visibility(...a),emptyCells=(...a)=>ctx.emptyCells(...a),spawn=(...a)=>ctx.spawn(...a),enemyAct=(...a)=>ctx.enemyAct(...a),end=(...a)=>ctx.end(...a),strike=(...a)=>ctx.strike(...a),enter=(...a)=>ctx.enter(...a),returnHub=(...a)=>ctx.returnHub(...a),generate=(...a)=>ctx.generate(...a),killEnemy=(...a)=>ctx.killEnemy(...a);
 function finishTurn(s,skipRepop=false){
  if(!skipRepop&&!ctx.Tutorial.active(s))s.repopTurn=(s.repopTurn||0)+1;
  ctx.syncHP(s);const actionCount=s.fastPending?2:1;s.fastPending=false;s.turn++;s.floorTurn++;ctx.B.tick(s);ctx.F.tick(s);for(const e of s.enemies)ctx.B.tick(s,e);
  for(const e of s.enemies.slice().sort((a,b)=>a.uid-b.uid)){
   if(s.phase!=="playing")break;
   const speed=S.has(e,"slow")?.5:S.has(e,"haste")?2:e.speed;const count=S.disabled(e)?0:speed===.5?(s.turn%2===0?1:0):speed===2?2:1;
   for(let i=0;i<count&&s.phase==="playing"&&s.enemies.includes(e);i++)enemyAct(s,e);
  }
  if(s.phase!=="playing"){ctx.Z.rescue(s,true);visibility(s);return}
  ctx.Z.rescue(s);ctx.Shop.after(s);ctx.Z.enterRoom(s);const P=s.player,protectedTurn=S.has(P,"invulnerable");for(const e of s.enemies.slice()){S.tick(s,e);if(e.hp<=0)killEnemy(s,e)}S.tick(s,P);if(P.hp<=0){end(s,"状態異常");if(s.phase!=="playing")return}
  P.hungerTicks+=Math.round(1000*actionCount*diff(s).hunger_rate*(ctx.Tutorial.active(s)?c.balance.tutorial_hunger_multiplier:c.balance.hunger_multiplier)*Math.max(.1,G.mult(P,"hunger_mult")));while(P.hungerTicks>=p.hunger_turns_per_point*1000){P.hunger=Math.max(0,P.hunger-1);P.hungerTicks-=p.hunger_turns_per_point*1000}
  if(P.hunger===0&&!protectedTurn){ctx.Records.damage(s);P.hp-=Math.max(1,Math.floor(P.maxHP*.01));ctx.fxDamage(s,P,Math.max(1,Math.floor(P.maxHP*.01)));if(P.hp<=0){end(s,"空腹");return}}
  else if(P.hunger>0&&s.turn%p.regen_interval===0)P.hp=Math.min(P.maxHP,P.hp+(ctx.Tutorial.active(s)?Math.max(1,Math.floor(P.maxHP*.01))*c.balance.tutorial_regen_base:Math.max(1,Math.floor(P.maxHP*(s.dungeon==="D05"?c.balance05.d05[s.difficulty].regen:s.dungeon==="D04"?c.balance05.supply.D04_pressure.regen:(c.imp03.early_regen[s.dungeon]??.016)))))*(s.dungeon==="D05"&&c.balance04.tactical_enabled?c.balance04.combat.D05_tactical.mode_parameters[s.difficulty].regen:diff(s).regen)*G.mult(P,"regen_mult")+G.sum(P,"regen_add"));P.hp=Math.round(P.hp);
  if(mc.warnings.map(n=>Math.round(n*diff(s).floor_turn_limit)).includes(s.floorTurn))say(s,"警告：フロア滞在時間が長すぎる。");
  if(s.floorTurn>=Math.round(mc.floor_turn_limit*diff(s).floor_turn_limit)){end(s,"フロア滞在時間超過");return}
  if(!ctx.Tutorial.active(s)){
   const q=c.imp03,interval=Math.max(4,Math.round(q.spawn_interval/(diff(s).enemy_spawn*(s.dungeon==="D05"?c.balance05.d05[s.difficulty].spawn:s.dungeon==="D04"?c.balance05.supply.D04_pressure.spawn:1))));
   if(!skipRepop&&(s.repopTurn||0)>=interval){s.repopTurn=0;const v=visibility(s),spots=ctx.grid.shuffle(s,emptyCells(s).filter(z=>!v[idx(s.map,z.x,z.y)]&&dist(z,P)>=q.spawn_min_distance&&!T.at(s,z.x,z.y)));let count=int(s,...q.spawn_batch);while(count--&&spots.length&&s.enemies.length<ctx.spawnLimit(s)){const e=spawn(s,spots.pop());if(e)e.respawned=true}}
  }
  ctx.Shop.issue(s);visibility(s);
 }
 function pickupFloor(s,it,automatic=false){
  if(!it||it.shopUnpaid)return false;
  const P=s.player,{x,y,...item}=it;if(item.id==="GOLD"){const prev=s.gold;s.gold=Math.min(c.economy.bank_max,s.gold+item.qty);ctx.Records.add(s,"gold_earned",s.gold-prev);s.items=s.items.filter(i=>i.uid!==it.uid);say(s,item.qty+" Gを拾った。");ctx.fx(s,"pickup");return true}
  if(item.bundle){if(s.dungeon!=="D08"||s.militaryStock.length+1+item.bundle.length>4000)return false;const group=item.bundle;delete item.bundle;s.militaryStock.push(item,...group);s.items=s.items.filter(i=>i.uid!==it.uid);for(const i of [item,...group])ctx.Records.obtain(s,i);say(s,G.name(it)+"を回収した。");ctx.fx(s,"pickup");if([item,...group].some(i=>get(i.id).rarity==="M"))ctx.fx(s,"rare");return true}
  if(!S.has(P,"seal")&&G.has(P,"identify"))ctx.I.reveal(s,item,false);
  const base=ctx.Tutorial.active(s)?null:G.autoMerge(P,item);if(base){ctx.Records.add(s,"merges");ctx.Records.max(s,"enhance_max",base.plus)}if(!base&&!G.add(P,item))return false;
  s.items=s.items.filter(i=>i.uid!==it.uid);ctx.Records.recoverPickup(s,item);ctx.Records.obtain(s,item);say(s,base?G.name(item)+"を自動合成 → "+G.name(base):G.name(item)+"を拾った。");ctx.fx(s,"pickup");ctx.fxItem(s,item);return true
 }
 function act(s,a){
  if(!a||typeof a!=="object"||typeof a.type!=="string")return false;
  if(a.type==="tutorialIntro")return ctx.Tutorial.intro(s);if(a.type==="tutorialFloorRetry")return ctx.Tutorial.floorRetry(s);if(a.type==="tutorialSkip")return ctx.Tutorial.skip(s);if(a.type==="tutorialRetry")return ctx.Tutorial.retry(s);
  if(a.type==="enter")return enter(s,a.dungeon);if(a.type==="returnHub")return returnHub(s);if(s.phase==="hub"){if(a.type==="devour")return G.devour(s,a);if(["register","unregister"].includes(a.type))return ctx.Records.register(s,a);if(a.type==="potBreak"){const pot=s.player.bag.find(i=>i.uid===a.uid);return pot?.id==="PO12"&&pot.cursed?ctx.J.act(s,a):false}if(["potInsert","potWithdraw","potUse","potProbe"].includes(a.type))return false;if(a.type==="use"){const item=s.player.bag.find(x=>x.uid===a.uid);return item&&["SC03","PO09","SC08","PO03","SC04","PO07"].includes(item.id)?itemsApi.use(s,item,a):false}const done=G.hub(s,a);if(done)ctx.I.auto(s);return done}if(s.phase!=="playing")return false;
  const P=s.player,m=s.map;
  if(a.type==="face"){if(Number.isInteger(a.dir)&&DIRS[a.dir])s.direction=a.dir;return false}
  const actions=["move","attack","wait","pickup","swapFloor","devour","dropItem","equip","unequip","merge","use","cast","throw","potInsert","potWithdraw","potBreak","potUse","potProbe","potRelease","formSkill","stairs","shopPay","shopReturn","shopSell","shopSellBatch","stockWithdraw","stockReturn","militaryExit"];if(!actions.includes(a.type))return false;
  if(a.type==="move"&&Number.isInteger(a.dir)&&DIRS[a.dir]&&!S.has(P,"confusion")){
   const [dx,dy]=DIRS[a.dir];if(ctx.Z.move(s,dx,dy)&&s.enemies.some(e=>e.x===P.x+dx&&e.y===P.y+dy)){s.direction=a.dir;return false}
  }
  if(a.type==="attack"&&a.targetUid!==undefined){
   if(S.has(P,"confusion")||S.has(P,"fear")||S.disabled(P)||!Number.isInteger(a.dir)||!DIRS[a.dir]||!ctx.visibleTargets(s,a.dir).some(e=>e.uid===a.targetUid))return false;
  }
  if(a.type==="move"&&ctx.Shop.wouldExit(s,a.dir)&&a.confirmTheft!==true){say(s,"未精算です。退店には盗難確認が必要です。");return false}
  if(s.shopDebt.length&&["stockWithdraw","stockReturn","militaryExit","devour","dropItem","swapFloor","equip","unequip","merge","use","cast","throw","potInsert","potWithdraw","potBreak","potUse","potProbe","potRelease","formSkill"].includes(a.type)){say(s,"未精算品があります。支払いか返却を先に行ってください。");return false}
  if(a.type==="use"&&P.bag.find(i=>i.uid===a.uid)?.id==="SC24"&&s.shopWanted){say(s,"盗難中は緊急帰還できません。");return false}
  if(S.disabled(P)||(S.has(P,"slow")&&s.turn%2===1)){say(s,"状態異常により行動できない。");finishTurn(s);return true}
  let engaged=false;const wasHaste=S.has(P,"haste");if(!ctx.grid.cell(m,P.x,P.y)&&(!["move","wait","attack"].includes(a.type)||a.type==="attack"&&m.tiles[idx(m,P.x,P.y)]===0)){say(s,"通常の床に戻ってから実行してください。");return false}
  if(a.type==="move"){
   if(!Number.isInteger(a.dir)||!DIRS[a.dir])return false;
   s.direction=S.has(P,"confusion")?int(s,0,7):a.dir;const [dx,dy]=DIRS[s.direction];if(!ctx.Z.move(s,dx,dy)){if(S.has(P,"confusion")){say(s,"混乱して壁にぶつかった。");finishTurn(s);return true}return false}
   const e=s.enemies.find(e=>e.x===P.x+dx&&e.y===P.y+dy);if(e){if(S.has(P,"confusion")){finishTurn(s);return true}return false}else {P.x+=dx;P.y+=dy;ctx.Shop.after(s);ctx.Z.enterRoom(s);const product=ctx.Shop.at(s);if(product)say(s,G.name(product)+"：販売価格 "+product.price+" G");let it=s.items.find(i=>i.x===P.x&&i.y===P.y);if(it&&!a.dash&&!ctx.Tutorial.active(s)&&!product){if(!pickupFloor(s,it,true))say(s,G.name(it)+"が落ちている。")}else if(it)say(s,G.name(it)+"が落ちている。");if(P.x===m.stairs.x&&P.y===m.stairs.y)say(s,"階段に到着した。");const trap=T.trigger(s);if(s.phase!=="playing"){s.turn++;return true}if(trap.nextFloor&&!ctx.Tutorial.active(s)){ctx.Shop.theft(s);s.fastPending=false;s.turn++;ctx.J.nextFloor(s);if(s.floor===Number.MAX_SAFE_INTEGER||s.floor===ctx.definition(s).floors){say(s,"これ以上下の階はありません。");return true}s.floor++;generate(s);return true}}
  }else if(a.type==="attack"){
   if(S.has(P,"confusion"))s.direction=int(s,0,7);else if(!S.has(P,"fear"))s.direction=a.targetUid!==undefined?a.dir:ctx.autoDirection(s);if(S.has(P,"fear"))say(s,"恐怖で攻撃できない。");else if(!(engaged=strike(s))){if(ctx.Z.search(s,s.direction)){}else if(!S.has(P,"seal")&&G.has(P,"break_objects")&&ctx.Z.breakObject(s,s.direction)){}else if(!S.has(P,"seal")&&G.has(P,"dig")&&ctx.F.dig(s,s.direction)){}else if(!T.search(s,s.direction))say(s,"空振り。");}
  }else if(a.type==="wait"){}
  else if(a.type==="pickup"){
   const it=s.items.find(i=>i.x===P.x&&i.y===P.y);
   if(!it){if(!ctx.Shop.pickup(s))return false;ctx.fx(s,"pickup");}else if(!pickupFloor(s,it))return false;
  }else if(a.type==="swapFloor"){
   const it=s.items.find(i=>i.uid===a.ground&&i.x===P.x&&i.y===P.y),i=P.bag.find(j=>j.uid===a.uid);
   if(ctx.Tutorial.active(s)||!it||!i||it.id==="GOLD"||it.bundle||it.shopUnpaid||i.locked||i.militaryLoan||i.militaryLoot||i.shopUnpaid||i.recoveryId||G.group(it.id)!==G.group(i.id)||ctx.Shop.at(s))return false;
   const {x,y,...incoming}=it,trial={...P,bag:P.bag.filter(j=>j!==i).map(j=>({...j}))};
   if(!G.add(trial,incoming))return false;
   P.bag=trial.bag;s.items=s.items.map(j=>j===it?{...i,x,y}:j);ctx.Records.recoverPickup(s,incoming);ctx.Records.obtain(s,incoming);say(s,G.name(i)+" ↔ "+G.name(incoming));ctx.fx(s,"pickup");ctx.fxItem(s,incoming);
  }else if(a.type==="devour"){if(!G.devour(s,a))return false;}else if(a.type==="dropItem"){const i=P.bag.find(j=>j.uid===a.uid),n=a.qty??i?.qty;if(ctx.Tutorial.active(s)||!i||i.locked||i.militaryLoan||i.shopUnpaid||i.recoveryId||i.militaryLoot||!Number.isInteger(n)||n<1||n>i.qty||ctx.floorLoad(s)>=ctx.floorCapacity||s.items.some(j=>j.x===P.x&&j.y===P.y)||ctx.Shop.at(s))return false;const out={...i,uid:n===i.qty?i.uid:ctx.uid(s),qty:n,x:P.x,y:P.y};G.take(P,i.uid,n);s.items.push(out);say(s,G.name(out)+"を置いた。");}else if(a.type==="stockWithdraw"||a.type==="stockReturn"){if(!G.military(s,a))return false;}else if(a.type==="militaryExit"){if(s.dungeon!=="D08"||s.shopWanted||P.x!==m.stairs.x||P.y!==m.stairs.y)return false;s.phase="returned";s.reason="途中帰還";s.turn++;s.fastPending=false;return true;}else if(a.type==="merge"){if(!G.merge(P,a))return false;ctx.fx(s,"use");}else if(a.type==="equip"){if(!G.equip(P,a.uid,a.slot))return false;ctx.fx(s,"use");}else if(a.type==="unequip"){if(!G.unequip(P,a.slot))return false;ctx.fx(s,"use");}else if(a.type==="use"){
   const item=P.bag.find(i=>i.uid===a.uid);if(!item)return false;
   const floor=s.floor;if(!itemsApi.use(s,item,a))return false;ctx.fx(s,"use");if(s.floor!==floor)return true;
  }else if(a.type==="cast"||a.type==="throw"){
   const item=P.bag.find(i=>i.uid===a.uid);if(!item||!(a.type==="cast"?ctx.Q.cast(s,item,a.dir):ctx.Q.thrown(s,item,a.dir)))return false;ctx.fx(s,"use");
  }else if(a.type==="formSkill"){
   if(!ctx.F.useForm(s,a.dir))return false;ctx.fx(s,"use");
  }else if(["potInsert","potWithdraw","potBreak","potUse","potProbe","potRelease"].includes(a.type)){
   if(P.bag.find(i=>i.uid===a.uid)?.id!=="PO12"||!(["potUse","potRelease"].includes(a.type)||a.type==="potBreak"&&P.bag.find(i=>i.uid===a.uid)?.cursed)||!ctx.J.act(s,a))return false;ctx.fx(s,"use");
  }else if(["shopPay","shopReturn","shopSell","shopSellBatch"].includes(a.type)){if(!ctx.Shop.action(s,a))return false;ctx.fx(s,"market");
  }else if(a.type==="stairs"){
   if(P.x!==m.stairs.x||P.y!==m.stairs.y)return false;
   if(ctx.Tutorial.active(s))return ctx.Tutorial.stairs(s);
   ctx.Shop.theft(s);s.fastPending=false;s.turn++;
   const d=ctx.definition(s);if(s.floor===d.floors){s.phase="cleared";ctx.F.clear(s);const oldGold=s.gold;s.gold=Math.min(c.economy.bank_max,s.gold+d.reward_gold);ctx.Records.add(s,"gold_earned",s.gold-oldGold);s.clears++;ctx.Records.clear(s);s.dungeonRecords[s.dungeon].clears++;s.completed=true;if(s.dungeon==="D03"&&s.dungeonRecords.D03.clears===1||s.dungeon==="D08"&&(s.dungeonRecords.D08.clears===1||!s.militaryStone.weapon&&!s.militaryStone.shield))s.militaryStone={weapon:true,shield:true};for(const id of d.reward_items||[]){const i=G.newItem(s,id);if(!G.add(P,i)){if(s.warehouse.length<s.warehouseCap)s.warehouse.push(i);else say(s,"報酬素材は容量不足で受領できなかった。")}}say(s,d.name+"を攻略した。");return true}
   ctx.J.nextFloor(s);if(s.floor===Number.MAX_SAFE_INTEGER){say(s,"数値表現の安全限界です。帰還してください。");return true}s.floor++;generate(s);return true;
  }else return false;
  if(s.phase!=="playing"){ctx.Z.rescue(s,true);return true;}
  ctx.Z.rescue(s);ctx.Shop.after(s);ctx.Z.enterRoom(s);ctx.I.auto(s);
  if(!s.fastPending&&!S.disabled(P)&&((wasHaste&&S.has(P,"haste"))||(!S.has(P,"seal")&&(G.sum(P,"speed")>=2||G.sum(P,"extra_turn_chance")>0&&ctx.grid.random(s)<Math.min(1,G.sum(P,"extra_turn_chance")))))){if(!engaged&&!ctx.Tutorial.active(s))s.repopTurn=(s.repopTurn||0)+1;s.fastPending=true;say(s,"加速：追加行動。");return true}
  finishTurn(s,engaged);return true;
 }

return {finishTurn,act};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyTurn=init;
})(globalThis);
