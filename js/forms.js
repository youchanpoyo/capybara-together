/* Player adaptation of monster-family skills. Meat derives from monster IDs,
   not additional authored item-master rows. Both meat forms and captured
   abilities use the same dispatch table. */
(function(root){
"use strict";
function init(ctx){
 const {G,c,S,T,get,say}=ctx,{DIRS,dist,step,cell,idx,pick,int,random,clamp}=ctx.grid;
 const named={guard:"防御強化",melee:"通常攻撃",ranged:"遠隔攻撃",throw:"投石",steal:"道具奪取",steal_gold:"G奪取",rust:"防御低下",eat_food:"食料摂取",poison:"毒",venom:"猛毒",dig:"掘削",explode:"自爆攻撃",warp:"転移",summon:"身代わり召喚",sleep:"睡眠",drain:"吸収",reflect:"反射",loot:"道具回収",seal:"封印",fear:"恐怖",slow:"鈍足・拘束",charge:"突進",fast:"加速"};
 const global=new Set(["guard","explode","summon","reflect","fast","eat_food"]);
 const monster=id=>ctx.master.monsters.find(m=>m.id===id);
 const active=s=>s.player.form&&s.player.form.until>s.turn?monster(s.player.form.monsterId):null;
 const label=id=>named[monster(id)?.ai]||"特殊能力";
 const needsDir=id=>!global.has(monster(id)?.ai);
 const available=(s)=>s.phase==="playing"&&!S.has(s.player,"seal")&&!S.disabled(s.player);
 function clear(s,announce=false){if(s.player.form&&announce)say(s,"変身が解除された。");s.player.form=null}
 function tick(s){if(s.player.form&&s.player.form.until<=s.turn)clear(s,true)}
 function eat(s,item){const m=monster(get(item.id)?.monsterId);if(item.cursed||!available(s)||!m||!s.player.bag.includes(item))return false;G.take(s.player,item.uid);s.player.form={monsterId:m.id,until:s.turn+21};say(s,m.name+"に変身した（20ターン）。");return true}
 const free=(s,z)=>cell(s.map,z.x,z.y)&&!ctx.R.safe(s,z)&&!s.enemies.some(e=>e.x===z.x&&e.y===z.y)&&!(s.player.x===z.x&&s.player.y===z.y);
 const hit=(s,e,m,drain=false)=>{
  if(S.has(e,"invulnerable")){say(s,"ダメージなし。");return true}
  const P=s.player,base=Math.max(1,Math.min(Math.round(m.attack*c.enemy_baseline.attack),Math.max(3,2*ctx.playerAttack(P)))),r=ctx.damage(s,base,e.defense*ctx.B.mult(s,"defense_mult",e),true),n=Math.min(e.hp,r.amount);
  if(n){e.hp-=r.amount;ctx.fxDamage(s,e,r.amount,r.critical);S.onHit(s,e,s.turn+1);if(drain)P.hp=Math.min(P.maxHP,P.hp+Math.floor(n*.25));say(s,get(e.id).name+"に "+r.amount+" ダメージ。");if(e.hp<=0)ctx.killEnemy(s,e)}
  else say(s,"攻撃は外れた。");return true
 };
 function dig(s,d){const P=s.player,[dx,dy]=DIRS[d],x=P.x+dx,y=P.y+dy;if(dx&&dy||x<=0||y<=0||x>=s.map.width-1||y>=s.map.height-1||s.map.tiles[idx(s.map,x,y)]!==0||ctx.Z.secretAt(s.map,idx(s.map,x,y)))return false;const k=idx(s.map,x,y);s.map.tiles[k]=1;s.map.roomIds[k]=-1;say(s,"壁を掘った。");return true}
 function acquire(s,i){if(!G.add(s.player,i))return false;ctx.Records.recoverPickup(s,i);ctx.Records.obtain(s,i);say(s,G.name(i)+"を獲得した。");return true}
 const status=id=>(s,m,e)=>{S.apply(s,e,id);return true};
 const handlers={
  guard:(s)=>{ctx.B.apply(s,"defense_mult",1.5,3);return true},
  melee:(s,m,e)=>hit(s,e,m),ranged:(s,m,e)=>hit(s,e,m),throw:(s,m,e)=>hit(s,e,m),
  steal(s,m,e){
   if(e.noReward)return false;
   if(e.stolen.length){const i=e.stolen[0];if(!acquire(s,i))return false;e.stolen.shift();return true}
   if(e.pickpocketed||G.count(s.player,"meat")>=c.balance04.inventory.each_slots)return false;
   const i=ctx.drop(s);if(!acquire(s,i))return false;e.pickpocketed=true;return true
  },
  steal_gold(s,m,e){if(e.noReward||(!e.stolenGold&&e.goldTaken))return false;const recovered=e.stolenGold>0,n=e.stolenGold||Math.min(1000,Math.max(1,Math.floor(get(e.id).xp*ctx.p.gold_multiplier*.1)));if(e.stolenGold)e.stolenGold=0;else e.goldTaken=true;const oldGold=s.gold;s.gold=Math.min(c.economy.bank_max,s.gold+n);if(!recovered)ctx.Records.add(s,"gold_earned",s.gold-oldGold);say(s,n+"Gを奪った。");return true},
  rust(s,m,e){if(e.defense<=0)return false;e.defense--;say(s,get(e.id).name+"の防御力が1低下した。");return true},
  eat_food(s){const i=s.items.find(i=>G.type(i.id)==="food"&&!i.cursed&&dist(i,s.player)<=1&&((i.x===s.player.x&&i.y===s.player.y)||step(s.map,s.player.x,s.player.y,i.x-s.player.x,i.y-s.player.y)));if(i){const {x,y,...food}=i;if(!G.add(s.player,food))return false;s.items=s.items.filter(x=>x!==i);const held=s.player.bag.find(x=>x.uid===food.uid)||s.player.bag.find(x=>x.id===food.id&&x.identified===food.identified&&x.alias===food.alias&&x.cursed===food.cursed&&x.blessed===food.blessed);return !!held&&ctx.itemsApi.use(s,held)}const food=s.player.bag.find(i=>G.type(i.id)==="food"&&!i.cursed);return !!food&&ctx.itemsApi.use(s,food)},
  poison:status("poison"),venom:status("venom"),sleep:status("sleep"),seal:status("seal"),fear:status("fear"),
  slow(s,m,e){S.apply(s,e,m.rank>=3?"bind":"slow",m.rank>=3?2:undefined);return true},
  dig:(s,m,e,d)=>dig(s,d),
  explode(s,m){const P=s.player,n=Math.max(1,Math.min(Math.round(m.attack*1.5),ctx.playerAttack(P)*2));for(const e of s.enemies.slice())if(dist(P,e)<=1&&!S.has(e,"invulnerable"))ctx.Q.staffHandlers.damage(s,e,n);if(!S.has(P,"invulnerable")&&!T.immune(P,"explosion")){ctx.Records.damage(s);const oldHP=P.hp;P.hp=Math.max(1,P.hp-Math.max(1,Math.floor(P.maxHP*.25*(1-clamp(G.sum(P,"explosion_resist")+G.sum(P,"all_resist"),0,.95)))));ctx.fxDamage(s,P,oldHP-P.hp);}clear(s,true);say(s,"自爆攻撃を発動した。");return true},
  warp(s,m,e){const spots=T.freeCells(s,{rooms:false,noTraps:true});if(!spots.length)return false;Object.assign(e,pick(s,spots));return true},
  summon(s,m){const spots=ctx.grid.shuffle(s,T.freeCells(s,{rooms:true,noItems:true,noTraps:true})).filter(z=>dist(z,s.player)<=5);let n=0;while(n<(m.rank>=3?2:1)&&spots.length&&s.enemies.length<c.map.enemy_limit){const e=ctx.spawn(s,spots.shift());if(e){e.noReward=true;e.decoyUntil=s.turn+11;n++}}if(n)say(s,n+"体の身代わりを召喚した。");return n>0},
  drain:(s,m,e)=>hit(s,e,m,true),
  reflect(s){ctx.B.apply(s,"reflect_mult",1.2,3);return true},
  loot(s,m,e,d){const cells=[s.player,...ctx.Q.ray(s,d,6)];const i=cells.map(z=>s.items.find(t=>t.x===z.x&&t.y===z.y&&!t.bundle)).find(Boolean);if(!i)return false;const {x,y,...item}=i;if(!acquire(s,item))return false;s.items=s.items.filter(t=>t!==i);return true},
  charge(s,m,e,d){const P=s.player,[dx,dy]=DIRS[d];const cells=ctx.Q.ray(s,d,6);for(const z of cells){if(z.x===e.x&&z.y===e.y)break;if(!free(s,z)||T.at(s,z.x,z.y))return false}
   for(const z of cells){if(z.x===e.x&&z.y===e.y)break;P.x=z.x;P.y=z.y}hit(s,e,m);const z={x:e.x+dx,y:e.y+dy};if(s.enemies.includes(e)&&step(s.map,e.x,e.y,dx,dy)&&free(s,z))Object.assign(e,z);return true},
  fast(s){S.apply(s,s.player,"haste",3);return true}
 };
 function activate(s,id,dir){
  const m=monster(id);if(!available(s)||!m||!Object.hasOwn(handlers,m.ai)||needsDir(id)&&(!Number.isInteger(dir)||!DIRS[dir]))return false;
  const P=s.player,ai=m.ai;const d=needsDir(id)&&S.has(P,"confusion")?int(s,0,7):dir;
  let e;if(needsDir(id)&&!["dig","loot"].includes(ai)){const n=["ranged","throw","charge"].includes(ai)?6:1;e=ctx.Q.ray(s,d,n).map(z=>s.enemies.find(t=>t.x===z.x&&t.y===z.y)).find(Boolean);if(!e)return false}
  if(!handlers[ai](s,m,e,d))return false;if(needsDir(id))s.direction=d;say(s,m.name+"の"+named[ai]+"を使った。");return true
 }
 function useForm(s,dir){const m=active(s);return !!m&&activate(s,m.id,dir)}
 function release(s,pot,index,dir){if(!s.player.bag.includes(pot)||pot.id!=="PO12"||!Number.isInteger(index)||index<0||index>=pot.captured.length||!activate(s,pot.captured[index],dir))return false;pot.captured.splice(index,1);G.take(s.player,pot.uid);return true}
 function valid(s){const f=s.player.form;return f===null||!!f&&!!monster(f.monsterId)&&Number.isInteger(f.until)&&f.until>=0&&f.until<=s.turn+21}
 function drop(s,e){const m=monster(e.id);if(!m||e.noReward||ctx.floorLoad(s)>=ctx.floorCapacity||random(s)>=m.meat_chance*c.balance.meat_multiplier)return;const i=G.newItem(s,"MEAT:"+m.id);s.items.push({...i,x:e.x,y:e.y});say(s,m.name+"の肉が落ちた。")}
 return {active,label,needsDir,clear,tick,eat,activate,useForm,release,valid,drop,dig,handlers};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyForms=init;
})(globalThis);
