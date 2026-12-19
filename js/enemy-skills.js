/* Enemy special actions. Master owns family, chance, rank, speed. */
(function(root){
"use strict";
function init(ctx){
 const {c,G,S,T,get,say,diff}=ctx,{DIRS,dist,step,cell,idx,random,pick,clamp}=ctx.grid;
 const same=(a,b)=>a.x===b.x&&a.y===b.y;
 const immune=(P,id)=>G.active(P).some(x=>x.op==="immune"&&[x.value].flat().includes(id));
 const alive=(s,e)=>s.enemies.includes(e);
 const initEnemy=e=>Object.assign(e,{stolen:[],stolenGold:0,fleeing:false,decoyUntil:0,buffs:{},pickpocketed:false,goldTaken:false,noReward:false});
 function stats(s,e,m){
  if(s.dungeon!=="D00"&&m.rank){
   const q=c.imp03,b=ctx.enemyBase(m),a=q.stages[s.dungeon],r=m.rank-1,f=ctx.depth(s),cap=ctx.enemyStatCap(s),early=ctx.earlyNoCarry(s)?c.balance.no_carry_early:{};
   const calc=(k,i,rankFactor,difficulty,min)=>Math.min(cap,Math.max(min,Math.round(b[k]*a[i]*rankFactor*(1+q.depth_growth[i]*f)*ctx.scaling(s,k)*difficulty*(ctx.earlyNoCarry(s)?early[k]??1:1))));
   const earlyHp=s.dungeon==="D01"&&s.floor===1?q.d01_first_floor_hp:1,earlyAttack=s.dungeon==="D01"&&s.floor===1?q.d01_first_floor_attack:1;
   const hp=calc("hp",0,q.rank_hp[r],diff(s).enemy_hp*earlyHp,1);
   Object.assign(e,{id:m.id,hp,maxHP:hp,attack:calc("attack",1,q.rank_attack[r],diff(s).enemy_attack*earlyAttack,1),defense:calc("defense",2,q.rank_defense[r],1,0),speed:m.speed});return e;
  }
  const cap=ctx.enemyStatCap(s),scaled=(v,k,min=1)=>Math.min(cap,Math.max(min,Math.round(v*ctx.scaling(s,k)*ctx.enemyBalance(s,k))));const hp=scaled(m.hp*c.enemy_baseline.hp*diff(s).enemy_hp,"hp");Object.assign(e,{id:m.id,hp,maxHP:hp,attack:scaled(m.attack*c.enemy_baseline.attack*diff(s).enemy_attack,"attack"),defense:scaled(m.defense,"defense",0),speed:m.speed});return e}
 function free(s,x,y){return cell(s.map,x,y)&&!ctx.R.safe(s,{x,y})&&!same(s.player,{x,y})&&!s.enemies.some(e=>same(e,{x,y}))}
 function recover(s,e,killer){
  if(killer&&alive(s,killer)){killer.stolen.push(...e.stolen);killer.stolenGold+=e.stolenGold;return}
  for(const item of e.stolen){const spot=T.freeCells(s,{rooms:false,noItems:true,noTraps:true}).filter(z=>dist(z,e)<=1)[0]||{x:e.x,y:e.y};s.items.push({...item,...spot});say(s,G.name(item)+"を取り戻せる。")}
  if(e.stolenGold){s.gold=Math.min(c.economy.bank_max,s.gold+e.stolenGold);say(s,e.stolenGold+"Gを取り戻した。")}
 }
 function enemyKill(s,e,killer){if(!alive(s,e))return;s.enemies=s.enemies.filter(x=>x!==e);say(s,get(e.id).name+"が倒れた。");recover(s,e,killer);if(killer&&alive(s,killer)){const m=get(get(killer.id).evolve_to);if(m){stats(s,killer,m);say(s,m.name+"に進化した。")}}}
 function hit(s,e,target,{blast=false,amount=null,ranged=false}={}){
  const P=s.player,player=target===P;
  let n=0;if(!S.has(target,"invulnerable")&&!(player&&ctx.R.safe(s,P))){
   if(blast){n=player&&immune(P,"explosion")?0:Math.max(1,Math.round(amount*(player?1-clamp(G.sum(P,"explosion_resist")+G.sum(P,"all_resist"),0,.95):1)))}
   else n=ctx.damage(s,Math.floor(e.attack*ctx.B.mult(s,"attack_mult",e)),player?(G.power(P.equipment.shield)+(P.growthPaused?0:(P.growth?.defense||0)/100))*ctx.B.mult(s,"defense_mult"):target.defense*ctx.B.mult(s,"defense_mult",target),false,!player).amount;
  }
  if(player&&n>0)n=Math.max(1,Math.round(n*ctx.affinity(s,e,P.equipment.shield,true)));
  if(ranged&&player&&n>0)n=Math.max(1,Math.round(n*(1-clamp(G.sum(P,"ranged_resist"),0,.95))));
  const element=!S.has(e,"seal")&&ctx.Z.elements[e.id];if(player&&element&&n>0){n=ctx.Z.reduce(s,n,element);say(s,ctx.Z.label[element]+"属性攻撃。")}
  const actual=Math.min(target.hp,n);if(player){ctx.Records.note(s,"seen",e.id);if(n>0)ctx.Records.damage(s);}target.hp-=n;ctx.fxDamage(s,target,n);
  if(n)S.onHit(s,target,s.turn);if(n&&player&&target.hp>0&&element&&ctx.Z.statuses[element]&&random(s)<.2)S.apply(s,target,ctx.Z.statuses[element],undefined,s.turn);
  say(s,get(e.id).name+" → "+(player?"かぴばら":get(target.id).name)+(n?"："+n+" ダメージ。":"：ダメージなし。"));
  if(!blast&&get(e.id).ai==="drain"&&!S.has(e,"seal"))e.hp=Math.min(e.maxHP,e.hp+Math.floor(actual*.25));
  if(target.hp<=0){if(player)ctx.end(s,get(e.id).name+"との戦闘");else enemyKill(s,target,e)}
  else if(player&&actual>0&&alive(s,e)&&!blast&&!S.has(P,"seal")&&!S.has(e,"invulnerable")){
   const fraction=clamp(G.sum(P,"reflect")+ctx.B.mult(s,"reflect_mult")-1,0,.95),v=Math.floor(actual*fraction+1e-9);
   if(v>0){e.hp-=v;ctx.fxDamage(s,e,v);S.onHit(s,e,s.turn);say(s,v+" ダメージを反射した。");if(e.hp<=0)ctx.killEnemy(s,e)}
  }
  return n
 }
 // A ray must reach the player geometrically; intervening enemies intercept.
 function line(s,e){const P=s.player,dx=P.x-e.x,dy=P.y-e.y,n=dist(P,e);if(n<1||n>6||dx&&dy&&Math.abs(dx)!==Math.abs(dy))return null;const x=Math.sign(dx),y=Math.sign(dy),cells=[];for(let i=1;i<=n;i++){if(!ctx.grid.strictStep(s.map,e.x+x*(i-1),e.y+y*(i-1),x,y))return null;cells.push({x:e.x+x*i,y:e.y+y*i})}return {x,y,cells,target:cells.map(z=>s.enemies.find(t=>t!==e&&same(z,t))).find(Boolean)||P}}
 function status(id){return (s,e)=>S.apply(s,s.player,id,undefined,s.turn)}
 const handlers={
  ranged:(s,e,l)=>hit(s,e,l.target,{ranged:true})>=0,throw:(s,e,l)=>hit(s,e,l.target,{ranged:true})>=0,
  steal(s,e){const P=s.player;if(immune(P,"theft")){say(s,"盗難を防いだ。");return true}const item=pick(s,P.bag.filter(i=>!i.shopUnpaid));const stolen={...item,qty:1,marks:[...item.marks],uid:item.qty===1?item.uid:ctx.uid(s)};G.take(P,item.uid);e.stolen.push(stolen);e.fleeing=true;say(s,G.name(item)+"を盗まれた。");return true},
  steal_gold(s,e){if(immune(s.player,"gold_theft")){say(s,"盗金を防いだ。");return true}const n=Math.min(1000,Math.max(1,Math.floor(s.gold*.1)));s.gold-=n;e.stolenGold+=n;e.fleeing=true;say(s,n+"Gを盗まれた。");return true},
  rust(s){const P=s.player;if(!immune(P,"rust")){P.equipment.shield.plus--;say(s,"盾の強化値が1低下した。")}else say(s,"錆を防いだ。");return true},
  eat_food(s){const P=s.player;if(!immune(P,"food_loss")){const i=P.bag.find(x=>!x.shopUnpaid&&G.type(x.id)==="food");G.take(P,i.uid);say(s,G.name(i)+"を食べられた。")}else say(s,"食料を守った。");return true},
  poison:status("poison"),venom:status("venom"),sleep:status("sleep"),seal:status("seal"),fear:status("fear"),
  slow(s,e){return S.apply(s,s.player,get(e.id).rank>=3?"bind":"slow",get(e.id).rank>=3?2:undefined,s.turn)},
  dig(s,e,wall){s.map.tiles[idx(s.map,wall.x,wall.y)]=1;s.map.roomIds[idx(s.map,wall.x,wall.y)]=-1;say(s,get(e.id).name+"が壁を掘った。");return true},
  explode(s,e){const n=Math.max(1,Math.round(e.attack*1.5));enemyKill(s,e,null);for(const t of [...s.enemies,s.player])if(dist(t,e)<=1)hit(s,e,t,{blast:true,amount:n});return true},
  warp(s,e,spots){if(G.has(s.player,"warp_immune"))say(s,"転移を防いだ。");else {Object.assign(s.player,pick(s,spots));say(s,"別の場所に転移させられた。")}return true},
  summon(s,e,spots){for(let i=0;i<(get(e.id).rank>=3?2:1)&&spots.length&&s.enemies.length<c.map.enemy_limit;i++){const z=spots.splice(Math.floor(random(s)*spots.length),1)[0];ctx.spawn(s,z)}say(s,get(e.id).name+"が仲間を呼んだ。");return true},
  loot(s,e,item){const {x,y,...i}=item;s.items=s.items.filter(t=>t!==item);e.stolen.push(i);e.fleeing=true;say(s,get(e.id).name+"が床の"+G.name(i)+"を盗んだ。");return true},
  charge(s,e,l){for(const z of l.cells){if(same(z,s.player)||!free(s,z.x,z.y))break;e.x=z.x;e.y=z.y}const P=s.player;if(dist(e,P)===1&&hit(s,e,P)>0&&s.phase==="playing"&&!G.has(P,"knockback_immune")){const x=P.x+l.x,y=P.y+l.y;if(step(s.map,P.x,P.y,l.x,l.y)&&free(s,x,y)&&!s.traps.some(t=>same(t,{x,y}))){P.x=x;P.y=y;say(s,"押し出された。")}}return true}
 };
 function trySkill(s,e,force=false){
  if(S.has(e,"seal")||S.has(e,"blind")||S.disabled(e)||S.has(e,"confusion")||S.has(e,"hallucination")||S.has(e,"fear")||e.fleeing||get(e.id).family===c.imp03.crow_family&&(e.crowFleeActions||0)>=c.imp03.crow_flee_actions)return false;
  const P=s.player,m=get(e.id),ai=m.ai,handler=handlers[ai];if(!handler||ctx.R.safe(s,P)&&!["dig","loot"].includes(ai))return false;
  const near=ctx.Z.contact(s,e);let arg;
  if(["ranged","throw","charge"].includes(ai)){arg=line(s,e);if(!arg||ai==="charge"&&(arg.target!==P||dist(e,P)<2))return false}
  else if(ai==="dig"){arg=DIRS.filter(([dx,dy])=>!dx||!dy).map(([dx,dy])=>({x:e.x+dx,y:e.y+dy})).filter(z=>z.x>0&&z.y>0&&z.x<s.map.width-1&&z.y<s.map.height-1&&s.map.tiles[idx(s.map,z.x,z.y)]===0&&!ctx.Z.secretAt(s.map,idx(s.map,z.x,z.y))&&dist(z,P)<dist(e,P)).sort((a,b)=>dist(a,P)-dist(b,P))[0];if(!arg||dist(e,P)>5)return false}
  else if(ai==="loot"){arg=s.items.find(i=>same(i,e)&&!i.bundle);if(!arg)return false}
  else {if(!near)return false;
   if(ai==="steal"&&(!P.bag.some(i=>!i.shopUnpaid)||ctx.floorLoad(s)>=ctx.floorCapacity)||ai==="steal_gold"&&!s.gold||ai==="rust"&&!P.equipment.shield?.plus||ai==="eat_food"&&!P.bag.some(i=>!i.shopUnpaid&&G.type(i.id)==="food"))return false;
   if(ai==="summon"||ai==="warp"){arg=T.freeCells(s,{rooms:ai==="summon",noItems:true,noTraps:true}).filter(z=>ai==="warp"||dist(z,e)<=3);if(!arg.length||ai==="summon"&&s.enemies.length>=c.map.enemy_limit)return false}
  }
  if(!force&&random(s)>=m.skill_chance*(c.imp03.early_skill_factor[s.dungeon]??1))return false;return handler(s,e,arg)
 }
 function reflect(s,e,n){if(get(e.id).ai!=="reflect"||S.has(e,"seal")||S.has(s.player,"invulnerable")||!n)return;const v=Math.floor(n*(s.dungeon==="D05"?c.balance05.d05[s.difficulty].reflect:.2));if(v){ctx.Records.damage(s);s.player.hp-=v;ctx.fxDamage(s,s.player,v);S.onHit(s,s.player,s.turn+1);say(s,v+" ダメージを反射された。");if(s.player.hp<=0)ctx.end(s,"反射ダメージ")}}
 return {initEnemy,stats,trySkill,hit,reflect,recover,enemyKill,handlers,line};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyEnemySkills=init;
})(globalThis);
