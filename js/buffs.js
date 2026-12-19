/* Timed combat modifiers, separate from the 15 status definitions. */
(function(root){
"use strict";
function init(ctx){
 const {say}=ctx;
 const labels={attack_mult:"攻撃力強化",defense_mult:"防御力強化",reflect_mult:"反射強化"};
 function reset(P){P.buffs={}}
 function apply(s,op,value,duration,P=s.player){P.buffs[op]={value,until:s.turn+duration+1};say(s,labels[op]+" "+duration+"ターン。")}
 const mult=(s,op,a=s.player)=>a.buffs?.[op]?.until>s.turn?a.buffs[op].value:1;
 function tick(s,a=s.player){for(const [id,b] of Object.entries(a.buffs))if(b.until<=s.turn){delete a.buffs[id];say(s,labels[id]+"が切れた。")}}
 function valid(s,a=s.player){const b=a.buffs;return !!b&&typeof b==="object"&&!Array.isArray(b)&&Object.entries(b).every(([k,v])=>Object.hasOwn(labels,k)&&v&&Number.isFinite(v.value)&&v.value>=1&&v.value<=10&&Number.isInteger(v.until)&&v.until>=0&&v.until<=s.turn+1001)}
 function describe(s,a=s.player){return Object.entries(a.buffs).filter(([k,b])=>b.until>s.turn).map(([k,b])=>({text:labels[k]+" "+Math.max(0,b.until-s.turn)+"T"}))}
 return {reset,apply,mult,tick,valid,describe};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyBuffs=init;
})(globalThis);
