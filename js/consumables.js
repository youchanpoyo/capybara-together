/* Food/medicine dispatch table. Unimplemented operations do not silently consume items. */
(function(root){
"use strict";
function init(ctx){
 const {master,c,p,G,get,diff,say}=ctx,S=ctx.S,T=ctx.T;
 const handlers={
  hunger:(s,P,v)=>P.hunger=Math.min(p.max_hunger,P.hunger+Math.round(v*diff(s).food_value)),
  hunger_full:(s,P)=>P.hunger=p.max_hunger,
  heal:(s,P,v)=>P.hp=Math.min(P.maxHP,P.hp+v),
  heal_full:(s,P)=>P.hp=P.maxHP,
  max_hp:(s,P,v)=>{const actual=Math.min(v,p.hp_cap-P.maxHP);P.hpBonus+=actual;P.maxHP+=actual},
  strength:(s,P,v)=>{P.baseStrength=Math.min(p.strength_cap,P.baseStrength+v);P.strength=Math.min(p.strength_cap,P.strength+v)},
  restore_strength:(s,P)=>P.strength=P.baseStrength,
  status:(s,P,v)=>S.apply(s,P,v[0],v[1]),
  poison:(s,P,v)=>S.apply(s,P,"poison",v),
  cure:(s,P,v)=>S.cure(s,P,v,s.turn+1),
  reveal_traps:(s,P)=>{const n=T.revealAll(s);say(s,n+"個の罠を発見した。")},
  attack_mult:(s,P,v,d)=>ctx.B.apply(s,"attack_mult",v,d),
  defense_mult:(s,P,v,d)=>ctx.B.apply(s,"defense_mult",v,d),
  duration:()=>{},
  uncurse:(s,P,v)=>{let n=0;for(const i of G.all(P)){if(i.cursed){i.cursed=false;n++}}say(s,n+"個の呪いを解除した。")}
 };
 const canUse=id=>!!get(id)&&(get(id).category==="meat"||(["food","medicine"].includes(get(id).category)?get(id).effects.every(e=>Object.hasOwn(handlers,e.op)):!!ctx.R?.canUse(id)));
 function use(s,item,a={}){if(!canUse(item.id))return false;const gate=ctx.I.gate(s,item);if(gate!==2)return gate===1;if(item.identified===false&&ctx.R.targetOp(item.id)&&a.target===undefined){ctx.I.reveal(s,item);say(s,"対象を選んで使用してください。");return true}if(get(item.id).category==="meat")return ctx.F.eat(s,item);if(["scroll","pot"].includes(get(item.id).category))return ctx.R.use(s,item,a);ctx.I.reveal(s,item);const effects=get(item.id).effects,d=effects.find(e=>e.op==="duration")?.value;for(const e of effects)handlers[e.op](s,s.player,item.blessed&&["heal","hunger"].includes(e.op)?e.value*2:e.value,d);G.take(s.player,item.uid);say(s,get(item.id).name+"を使用した。");return true}
 const supported=master.items.filter(x=>["food","medicine"].includes(x.category)&&canUse(x.id));
 return {canUse,use,supported}
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyConsumables=init;
})(globalThis);
