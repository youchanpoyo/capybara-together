/* combat: independent module, explicit dependencies. */
(function(root){
"use strict";
function init(ctx){
const {c,p,G,diff,get,say,S}=ctx;
const {DIRS,step,random,clamp}=ctx.grid;
const drop=(...a)=>ctx.drop(...a);
 function xpNeed(l){const a=c.xp_curve.anchors;for(let i=1;i<a.length;i++)if(l<=a[i][0]){let [x,y]=a[i-1],[X,Y]=a[i];return Math.floor(y+(Y-y)*(l-x)/(X-x))}return Infinity}
 function maxHP(l){return Math.min(p.hp_cap,Math.round(15+5*(l-1)+.025*(l-1)**2))}
 function xp(s,n){let P=s.player;P.xp=Math.min(100000000,P.xp+Math.round(n*p.xp_multiplier*diff(s).xp*G.mult(P,"xp_mult")));while(P.level<p.max_level&&P.xp>=xpNeed(P.level+1)){const old=P.maxHP;P.level++;P.maxHP=s.dungeon==="D00"?Math.min(p.hp_cap,maxHP(P.level)+P.hpBonus):gearedHP(P);P.hp=Math.min(P.maxHP,P.hp+P.maxHP-old+Math.floor(P.maxHP*.1));say(s,"Lv."+P.level+" に上がった。")}}
 function playerAttack(P){if(G.practice(P.equipment.weapon)){const b=P.level===1?5:P.level<=26?2*P.level+2:P.level+28;return Math.floor(b*(8+P.strength+G.power(P.equipment.weapon)/2)/16)}return Math.max(1,4+.18*(P.level-1)+.9*G.power(P.equipment.weapon)+.18*(P.strength-8)+(P.growthPaused?0:(P.growth?.attack||0)/100))}
 function gearedHP(P){return Math.min(p.hp_cap,maxHP(P.level)+P.hpBonus+Math.floor((P.growthPaused?0:P.growth?.hp||0)/100)+Math.round(.75*G.power(P.equipment.weapon)+1.1*G.power(P.equipment.shield)))}
 function syncHP(s,full=false){if(s.dungeon==="D00")return;const P=s.player;P.maxHP=gearedHP(P);P.hp=full?P.maxHP:Math.min(P.hp,P.maxHP)}
 function rangedDamage(s,e,mult){const P=s.player;return Math.max(1,Math.min(p.damage_cap,Math.round(playerAttack(P)*ctx.B.mult(s,"attack_mult")*affinity(s,e,P.equipment.weapon)*mult*100/(100+e.defense*ctx.B.mult(s,"defense_mult",e)*(1-Math.min(.95,G.sum(P,"ignore_def")))))))}
 function affinity(s,e,i,shield=false){if(s.dungeon!=="D05"||!c.balance04.tactical_enabled)return 1;const a=c.balance04.combat.D05_tactical,w=a.weakness_by_family[get(e.id)?.family],k=i?.attribute||get(i?.id)?.attribute,mode=a.mode_parameters[s.difficulty];if(!w)return 1;return shield?(k&&w.includes(k)?a.shield_matched_incoming_factor:1):!k?mode.neutral:w.includes(k)?mode.matched:mode.wrong_element}
 function damage(s,atk,def,playerHits=false,neutral=false){
  const P=s.player,evade=playerHits||neutral?p.base_evade:Math.min(c.caps.evade,p.base_evade+G.sum(P,"evade_add"));
  if(!(playerHits&&G.has(P,"sure_hit"))&&(random(s)>=p.base_hit||random(s)<evade))return {amount:0,critical:false};
  const critical=random(s)<Math.min(1,p.base_crit+(playerHits?G.sum(P,"crit_add"):0)),effective=(s.dungeon==="D00"?(def<=100?def:100+.35*(def-100)):def)*(playerHits?1-Math.min(.95,G.sum(P,"ignore_def")):1);
  return {amount:clamp(Math.round(atk*(s.dungeon==="D00"?.985**effective:playerHits||neutral?100/(100+effective):60/(60+effective))*(p.attack_variance[0]+random(s)*(p.attack_variance[1]-p.attack_variance[0]))*(critical?2:1)*(playerHits||neutral?1:1-Math.min(.95,G.sum(P,"physical_resist")+G.sum(P,"all_resist")))),1,p.damage_cap),critical};
 }
 function equipmentFactor(s){const threshold=ctx.requirement(s);if(!threshold)return 1;const P=s.player,actual=G.power(P.equipment.weapon)+(P.growthPaused?0:(P.growth?.attack||0)/100);return Math.min(1,Math.pow(Math.max(0,actual)/threshold,c.imp03.attack_deficit_exponent))}
 function hitEnemy(s,e){
  const P=s.player,name=get(e.id).name,r=S.has(e,"invulnerable")?{amount:0,critical:false}:damage(s,playerAttack(P)*equipmentFactor(s)*ctx.B.mult(s,"attack_mult")*affinity(s,e,P.equipment.weapon),e.defense*ctx.B.mult(s,"defense_mult",e),true);
  if(r.amount)P.hp=Math.min(P.maxHP,P.hp+Math.floor(Math.min(e.hp,r.amount)*Math.min(c.caps.drain,G.sum(P,"drain")))+G.sum(P,"heal_on_hit"));
  const actual=Math.min(e.hp,r.amount);if(r.amount>0){e.hp-=r.amount;ctx.fxDamage(s,e,r.amount,r.critical);S.onHit(s,e);if(e.hp>0)S.onAttack(s,e)}say(s,r.amount?name+"に "+r.amount+" ダメージ"+(r.critical?"（会心）":"")+"。":name+"への攻撃は外れた。");
  if(e.hp<=0)killEnemy(s,e,true);else if(r.amount&&!S.has(P,"seal")&&G.sum(P,"knockback_chance")>0&&random(s)<Math.min(1,G.sum(P,"knockback_chance"))){const dx=Math.sign(e.x-P.x),dy=Math.sign(e.y-P.y),z={x:e.x+dx,y:e.y+dy};if(step(s.map,e.x,e.y,dx,dy)&&!ctx.R.safe(s,z)&&!s.enemies.some(t=>t.x===z.x&&t.y===z.y)&&!(P.x===z.x&&P.y===z.y)){Object.assign(e,z);say(s,name+"を吹き飛ばした。")}}ctx.K.reflect(s,e,actual);
 }
 function killEnemy(s,e,weapon=false){const P=s.player,name=get(e.id).name;if(!s.enemies.some(x=>x.uid===e.uid))return;s.enemies=s.enemies.filter(x=>x.uid!==e.uid);ctx.K.recover(s,e,null);say(s,name+"を倒した。");if(e.noReward)return;ctx.Records.kill(s,e,weapon);s.kills++;const reward=ctx.enemyReward(s,get(e.id));xp(s,reward*(e.respawned?.25:1));const oldGold=s.gold;s.gold=Math.min(c.economy.bank_max,s.gold+Math.round(reward*(e.respawned?.10:1)*p.gold_multiplier*diff(s).gold*G.mult(P,"gold_mult")));ctx.Records.add(s,"gold_earned",s.gold-oldGold);
   if(!e.respawned&&ctx.floorLoad(s)<ctx.floorCapacity&&random(s)<Math.min(1,get(e.id).drop_chance*c.balance.drop_multiplier*G.mult(P,"drop_mult"))&&!s.items.some(i=>i.x===e.x&&i.y===e.y))s.items.push({...drop(s),x:e.x,y:e.y});if(!e.respawned)ctx.F.drop(s,e);
   const q=c.imp03;if(s.dungeon!=="D00"&&ctx.definition(s).rule!=="no_food"&&!ctx.Shop.guard(e.id)&&ctx.floorLoad(s)<ctx.floorCapacity&&random(s)<(e.respawned?q.respawn_food_chance:q.food_chance)){
    const spots=ctx.T.freeCells(s,{rooms:false,noItems:true,noTraps:true}).filter(z=>ctx.grid.dist(z,e)<=1).sort((a,b)=>ctx.grid.dist(a,e)-ctx.grid.dist(b,e));if(spots.length){let r=random(s)*q.food_weights.reduce((a,b)=>a+b,0),j=0;while(j<q.food_weights.length-1&&(r-=q.food_weights[j])>=0)j++;s.items.push({...G.newItem(s,q.food_ids[j]),...spots[0]})}
   }
 }
 function targets(s,dir=s.direction){const P=s.player,m=s.map,sealed=S.has(P,"seal"),dirs=!sealed&&G.has(P,"all8")?DIRS:!sealed&&G.has(P,"arc3")?[DIRS[(dir+7)%8],DIRS[dir],DIRS[(dir+1)%8]]:[DIRS[dir]],range=!sealed&&G.has(P,"pierce")&&!G.has(P,"all8")&&!G.has(P,"arc3")?2:1;
  const targets=[];for(const [dx,dy] of dirs)for(let r=1;r<=range;r++){if(r>1&&!ctx.grid.strictStep(m,P.x,P.y,dx,dy))break;if(!(r===1?step:ctx.grid.strictStep)(m,P.x+dx*(r-1),P.y+dy*(r-1),dx,dy))break;let e=s.enemies.find(x=>x.x===P.x+dx*r&&x.y===P.y+dy*r);if(e&&!targets.includes(e))targets.push(e)}
  return targets
 }
 // Auto-target visibility is separate from collision/hit detection. Future invisible enemies
 // can set invisible:true without changing physical attack eligibility.
 function visibleTargets(s,dir=s.direction,v=null){return targets(s,dir).filter(e=>ctx.isVisible(s,e,v))}
 function aimOptions(s,v=null){
  const direct=[];for(let dir=0;dir<8;dir++){const [dx,dy]=DIRS[dir],P=s.player,e=s.enemies.find(e=>e.x===P.x+dx&&e.y===P.y+dy);if(e&&step(s.map,P.x,P.y,dx,dy)&&ctx.isVisible(s,e,v))direct.push({dir,uid:e.uid})}return direct
 }
 function aim(s,v=null,choose=true){
  const direct=aimOptions(s,v),facing=direct.find(o=>o.dir===s.direction);
  if(facing)return facing;
  const current=visibleTargets(s,s.direction,v);if(current.length)return {dir:s.direction,uid:current[0].uid};
  if(direct.length)return direct[choose&&direct.length>1?Math.floor(random(s)*direct.length):0];
  // Preserve extended-range weapon effects; only visible targets can guide an attack.
  const ranged=[];for(let dir=0;dir<8;dir++){const e=visibleTargets(s,dir,v)[0];if(e)ranged.push({dir,uid:e.uid})}
  return ranged.length?ranged[choose&&ranged.length>1?Math.floor(random(s)*ranged.length):0]:null
 }
 function autoDirection(s){return aim(s,ctx.visibility(s))?.dir??s.direction}
 function strike(s){ctx.fx(s,"attack",{x:s.player.x,y:s.player.y,dir:s.direction});const P=s.player,sealed=S.has(P,"seal"),list=targets(s);let extra=false;for(const e of list){if(s.phase!=="playing")break;hitEnemy(s,e);if(s.phase==="playing"&&!sealed&&!extra&&e.hp>0&&random(s)<Math.min(1,G.sum(P,"extra_attack"))){extra=true;hitEnemy(s,e)}}return !!list.length
 }
 function end(s,reason,trapId){ctx.Z.rescue(s,true);if(s.player.hp<=0&&reason!=="フロア滞在時間超過"){const P=s.player,slot=Object.keys(P.equipment).find(k=>P.equipment[k]&&G.effects(P.equipment[k]).some(e=>e.op==="revive_once"&&e.value));if(slot){P.equipment[slot]=null;P.hp=P.maxHP;S.cure(s,P,"all");say(s,"身代わりの足輪が壊れ、復活した。");return}}const rule=G.deathRule(s);s.deathRule=rule;const P=s.player;P.bag=P.bag.filter(i=>!i.shopUnpaid&&!i.stolenGoods);for(const k of Object.keys(P.equipment))if(P.equipment[k]?.stolenGoods)P.equipment[k]=null;for(const i of P.bag)if(i.contents)i.contents=i.contents.filter(x=>!x.stolenGoods&&!x.shopUnpaid);ctx.Records.death(s,reason,trapId);s.phase="dead";s.shopDebt=[];ctx.F.clear(s);s.fastPending=false;s.loss={items:rule==="NO_LOSS"?0:P.bag.length+(rule==="CLASSIC"?G.occupied(P).length:0)+(s.militaryStock?.length||0),gold:rule==="NO_LOSS"?0:s.gold};if(rule!=="NO_LOSS"){P.bag=[];s.gold=0;s.militaryStock=[]}if(rule==="CLASSIC")for(const k of Object.keys(P.equipment))P.equipment[k]=null;s.reason=reason;s.player.hp=Math.max(0,s.player.hp);say(s,"探索終了："+reason)}

return {equipmentFactor,rangedDamage,xpNeed,maxHP,gearedHP,syncHP,affinity,xp,playerAttack,damage,hitEnemy,killEnemy,targets,visibleTargets,aim,autoDirection,strike,end};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyCombat=init;
})(globalThis);
