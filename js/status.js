/* Status durations, resistance, application and expiry. Master config owns durations. */
(function(root){
"use strict";
function init(ctx){
 const {c,G,say,get,diff}=ctx,{random,clamp}=ctx.grid,defs=c.status;
 const labels={poison:"毒",venom:"猛毒",burn:"火傷",freeze:"凍結",paralyze:"麻痺",sleep:"睡眠",confusion:"混乱",slow:"鈍足",haste:"加速",seal:"封印",blind:"盲目",hallucination:"幻覚",fear:"恐怖",bind:"金縛り",invulnerable:"無敵"};
 const disables=new Set(["freeze","paralyze","sleep","bind"]),beneficial=new Set(["haste","invulnerable"]);
 const has=(a,id)=>Object.hasOwn(a.statuses||{},id);
 const disabled=a=>[...disables].some(id=>has(a,id));
 const name=(s,a)=>a===s.player?"かぴばら":get(a.id)?.name||"敵";
 function initActor(a){a.statuses={};a.statusResistUntil={}}
 function clear(s,a,id,turn=s.turn){if(!has(a,id))return false;delete a.statuses[id];if(disables.has(id))a.statusResistUntil[id]=turn+2;say(s,name(s,a)+"の"+labels[id]+"が解除された。");return true}
 function cure(s,a,ids,turn=s.turn){for(const id of ids==="all"?Object.keys(a.statuses):ids)clear(s,a,id,turn)}
 function immuneStatus(s,a,id){
  if(a!==s.player||beneficial.has(id))return false;
  return G.active(a).some(e=>e.op==="immune"&&[e.value].flat().some(v=>v===id||v==="all_status"||(v==="poison"&&id==="venom")));
 }
 function resist(s,a,id){
  if(a!==s.player||beneficial.has(id))return 0;
  return clamp(G.sum(a,"status_resist")+G.sum(a,"status_resist_"+id)+(id==="venom"?G.sum(a,"status_resist_poison"):0)+G.sum(a,({burn:"fire",freeze:"ice",paralyze:"lightning"})[id]+"_resist"),0,.95)
 }
 // Status applied as a player action starts on the upcoming world turn.
 // Enemy/world abilities pass the current world turn explicitly.
 function apply(s,a,id,duration,at=s.turn+1){
  if(!Object.hasOwn(defs,id)||!a.statuses||!a.statusResistUntil)return false;
  if(immuneStatus(s,a,id)||(a.statusResistUntil[id]||0)>=at&&disables.has(id)){say(s,name(s,a)+"は"+labels[id]+"を防いだ。");return false}
  if(resist(s,a,id)>0&&random(s)<resist(s,a,id)){say(s,name(s,a)+"は"+labels[id]+"を防いだ。");return false}
  let n=duration===undefined?defs[id].duration:duration==="until_hit"?null:Number(duration);
  if(n===null&&id!=="bind")return false;
  if(id==="bind"&&n===null)n=10;
  if(n!==null){if(!Number.isFinite(n)||n<=0||n>1000)return false;n=Math.max(1,Math.round(n*(a===s.player&&!beneficial.has(id)?diff(s).bad_status_duration*(s.dungeon==="D05"?c.balance05.d05[s.difficulty].status_duration:c.imp03.early_status_duration[s.dungeon]??1):1)))}
  if(id==="bind"){n=Math.min(10,n);if(has(a,id))return false;}
  if(id==="slow"||id==="haste"){const other=id==="slow"?"haste":"slow";if(has(a,other))clear(s,a,other,at)}
  const prior=a.statuses[id];if(prior){if(prior.remaining===null)return false;if(n!==null&&prior.remaining>=n)return false}
  a.statuses[id]={remaining:n,appliedAt:at};say(s,name(s,a)+"は"+labels[id]+"状態になった。");return true
 }
 function onHit(s,a,at=s.turn+1){for(const id of Object.keys(a.statuses))if(defs[id].break_on_hit)clear(s,a,id,at)}
 function onAttack(s,enemy){
  const P=s.player;if(has(P,"seal"))return;
  for(const id of Object.keys(defs)){
   if(beneficial.has(id))continue;
   const chance=clamp(G.sum(P,id),0,1);if(chance>0&&random(s)<chance)apply(s,enemy,id)
  }
 }
 function tick(s,a){
  let amount=0;const protectedNow=has(a,"invulnerable");
  for(const [id,v] of Object.entries(a.statuses)){
   if(v.appliedAt>=s.turn)continue;
   if(defs[id].damage_hp_fraction>0&&!protectedNow){
    let factor=a===s.player&&s.dungeon==="D05"?c.balance05.d05[s.difficulty].status_damage:a===s.player?(c.imp03.early_status_damage[s.dungeon]??1):1;
    if(a===s.player&&id==="burn")factor*=1-clamp(G.sum(a,"fire_resist")+G.sum(a,"all_resist"),0,.95);
    if(!immuneStatus(s,a,id))amount+=Math.max(1,Math.floor(a.maxHP*defs[id].damage_hp_fraction*factor));
   }
   if(v.remaining!==null){v.remaining--;if(v.remaining<=0)clear(s,a,id,s.turn)}
  }
  for(const [id,until] of Object.entries(a.statusResistUntil))if(until<=s.turn)delete a.statusResistUntil[id];
  if(amount){if(a===s.player)ctx.Records.damage(s);a.hp-=amount;ctx.fxDamage(s,a,amount);say(s,name(s,a)+"は状態異常で "+amount+" ダメージ。")}
  return amount
 }
 function validActor(a,turn){
  if(!a.statuses||typeof a.statuses!=="object"||Array.isArray(a.statuses)||!a.statusResistUntil||typeof a.statusResistUntil!=="object"||Array.isArray(a.statusResistUntil))return false;
  return Object.entries(a.statuses).every(([id,v])=>Object.hasOwn(defs,id)&&v&&typeof v==="object"&&(Number.isInteger(v.remaining)&&v.remaining>0&&v.remaining<=(id==="bind"?10:1200))&&Number.isInteger(v.appliedAt)&&v.appliedAt>=0&&v.appliedAt<=turn+1)&&Object.entries(a.statusResistUntil).every(([id,v])=>disables.has(id)&&Number.isInteger(v)&&v>=0&&v<=turn+3)
 }
 function migrateBind(a,turn){const v=a?.statuses?.bind;if(!v||!Number.isInteger(v.appliedAt)||v.appliedAt<0||v.appliedAt>turn+1)return;if(v.remaining===null||Number.isInteger(v.remaining)&&v.remaining>0){const left=Math.min(v.remaining??10,10-Math.max(0,turn-v.appliedAt));if(left<=0)delete a.statuses.bind;else v.remaining=left}}
 const describe=a=>Object.entries(a.statuses||{}).map(([id,v])=>({id,name:labels[id],remaining:v.remaining,text:labels[id]+(v.remaining===null?"": " "+v.remaining+"T")}));
 return {defs,labels,has,disabled,initActor,clear,cure,apply,onHit,onAttack,tick,validActor,migrateBind,describe,immuneStatus}
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyStatus=init;
})(globalThis);
