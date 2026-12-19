/* Individual identification and mutually exclusive curse/blessing. */
(function(root){
"use strict";
function init(ctx){
 const {G,get,say}=ctx,{shuffle,random}=ctx.grid;
 const labels={weapon:"武器",shield:"盾",accessory:"足輪",medicine:"薬",scroll:"巻物",staff:"杖",pot:"壺",throw:"投擲物"};
 const groups=Object.fromEntries(Object.keys(labels).map(k=>[k,[...ctx.master.weapons,...ctx.master.shields,...ctx.master.accessories,...ctx.master.evolutions,...ctx.master.items].filter(x=>G.type(x.id)===k).map(x=>x.id)]));
 const eligible=id=>Object.hasOwn(labels,G.type(id));
 function start(s){
  // Independent seeded sequence: aliases do not perturb dungeon RNG.
  const rng={rng:((s.rng^0x6a09e667)>>>0)||1},aliases={};
  for(const [type,ids] of Object.entries(groups))shuffle(rng,ids).forEach((id,i)=>aliases[id]="未識別の"+labels[type]+" "+String(i+1).padStart(2,"0"));
  s.identification={aliases};
  sync(s)
 }
 function sync(s){for(const i of G.records([...G.all(s.player),...s.warehouse,...(s.items||[]),...(s.enemies||[]).flatMap(e=>e.stolen)]))if(i.identified===false)i.alias=s.identification.aliases[i.id]}
 function valid(s){const a=s.identification?.aliases;if(!a||typeof a!=="object"||Array.isArray(a)||Object.keys(a).length!==Object.values(groups).flat().length)return false;return Object.entries(groups).every(([k,ids])=>new Set(ids.map(id=>a[id])).size===ids.length&&ids.every(id=>typeof a[id]==="string"&&a[id].startsWith("未識別の"+labels[k]+" ")&&/^\d+$/.test(a[id].split(" ").at(-1))&&Number(a[id].split(" ").at(-1))>=1&&Number(a[id].split(" ").at(-1))<=ids.length))}
 function validItem(i,s){if(i.identified!==false)return true;const k=G.type(i.id),ids=groups[k];return !!ids&&(!s||i.alias===s.identification.aliases[i.id])&&typeof i.alias==="string"&&i.alias.startsWith("未識別の"+labels[k]+" ")&&/^\d+$/.test(i.alias.split(" ").at(-1))&&Number(i.alias.split(" ").at(-1))>=1&&Number(i.alias.split(" ").at(-1))<=ids.length}
 function unknown(s,i){if(!eligible(i.id))return i;i.identified=true;i.alias=null;const r=random(s);i.cursed=r<.08;i.blessed=r>=.08&&r<.13;return i}
 function reveal(s,i,announce=true){if(i.identified!==false)return false;const old=G.name(i);i.identified=true;i.alias=null;if(announce)say(s,old+"は"+G.name(i)+"だった。");return true}
 function revealAll(s){let n=0;for(const i of G.records(G.all(s.player)))if(reveal(s,i,false))n++;say(s,n+"個の道具を識別した。");return n}
 function auto(s){if(!ctx.S.has(s.player,"seal")&&G.has(s.player,"identify"))for(const i of G.records(G.all(s.player)))reveal(s,i)}
 function curse(s,i){const roots=[...G.all(s.player),...s.items,...s.warehouse,...s.enemies.flatMap(e=>e.stolen)];if(roots.some(p=>G.type(p.id)==="pot"&&get(p.id).effects.some(e=>e.op==="curse_protect")&&p.contents.includes(i)))return false;i.cursed=true;i.blessed=false;return true}
 function bless(i){i.cursed=false;i.blessed=true}
 function uncurse(i){i.cursed=false}
 function uncurseAll(s){let n=0;for(const i of G.records(G.all(s.player)))if(i.cursed){uncurse(i);n++}say(s,n+"個の呪いを解除した。");return n}
 // 0=known blocked, 1=discover curse (one action, item retained), 2=allowed.
 function gate(s,i){if(!i.cursed)return 2;if(reveal(s,i)){say(s,"呪われていて使用できない。");return 1}return 0}
 const preserve=(s,i)=>!!i.blessed&&random(s)<.25;
 function probe(s,i){if(i.identified!==false||G.type(i.id)!=="pot"||ctx.J.free(i)<=0)return false;const g=gate(s,i);if(g!==2)return g===1;reveal(s,i);i.potSpent++;say(s,"調べるため空き容量を1消費した。");return true}
 return {start,sync,valid,validItem,eligible,unknown,reveal,revealAll,auto,curse,bless,uncurse,uncurseAll,gate,preserve,probe,labels};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyIdentification=init;
})(globalThis);
