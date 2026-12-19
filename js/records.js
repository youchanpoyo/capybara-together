/* P2d permanent encyclopedia, event counters and master-driven achievements. */
(function(root){
"use strict";
function init(ctx){
 const {G,master,get,say}=ctx,sets={seen:master.monsters,defeated:master.monsters,owned:[...master.weapons,...master.shields,...master.accessories,...master.evolutions,...master.items],traps:master.traps,triggered:master.traps},ids=Object.fromEntries(Object.entries(sets).map(([k,v])=>[k,new Set(v.map(x=>x.id))]));
 const counters=["runs","normal_runs","kills","weapon_W01_kills","gold_spent","gold_earned","thefts","lost_gold_one_run","starvation_deaths","no_carry_clear","mythic_found","registered_recovered","deaths","no_damage_clear","enhances","enhance_max","merges","attributes","evolutions","level_max","turns","activeSeconds","gold_saved","warehouse_count"];
 const cap=Number.MAX_SAFE_INTEGER,active=s=>s.dungeon!=="D00",add=(s,k,n=1)=>{if(active(s)&&s.history&&counters.includes(k))s.history.stats[k]=Math.min(cap,s.history.stats[k]+Math.max(0,Math.round(n)))},max=(s,k,n)=>{if(active(s)&&s.history)s.history.stats[k]=Math.max(s.history.stats[k],n)};
 function note(s,k,id){if(active(s)&&s.history&&ids[k]?.has(id)&&!s.history.book[k].includes(id))s.history.book[k].push(id)}
 function initHistory(s,legacy=false){s.history={stats:Object.fromEntries(counters.map(k=>[k,0])),book:Object.fromEntries(Object.keys(sets).map(k=>[k,[]])),trapDeaths:{},deathReasons:{},achieved:[],damaged:legacy&&s.phase!=="hub",evolved:[],registrations:[],lastActionAt:0};s.tutorialStatus=legacy?"skipped":"new";s.lesson=null;s.history.stats.kills=legacy?s.kills:0;s.history.stats.level_max=s.player.level;s.history.stats.gold_saved=s.bank;s.history.stats.warehouse_count=s.warehouse.length;sync(s,false)}
 function death(s,reason,trapId){if(!active(s))return;registerDeath(s);add(s,"deaths");max(s,"lost_gold_one_run",G.deathRule(s)==="NO_LOSS"?0:s.gold);if(reason==="空腹")add(s,"starvation_deaths");if(trapId&&ids.traps.has(trapId))s.history.trapDeaths[trapId]=(s.history.trapDeaths[trapId]||0)+1;const key=String(reason).slice(0,100);if(Object.keys(s.history.deathReasons).length<200||Object.hasOwn(s.history.deathReasons,key))Object.defineProperty(s.history.deathReasons,key,{value:(Object.hasOwn(s.history.deathReasons,key)?s.history.deathReasons[key]:0)+1,writable:true,configurable:true,enumerable:true})}
 function damage(s){if(active(s)&&s.history)s.history.damaged=true}
 function run(s){if(!active(s))return;s.history.damaged=false;add(s,"runs");if(s.difficulty==="NORMAL")add(s,"normal_runs");s.history.lastActionAt=0}
 function clear(s){if(!active(s))return;if(ctx.definition(s).rule==="no_carry")add(s,"no_carry_clear");if(!s.history.damaged)add(s,"no_damage_clear")}
 function kill(s,e,weapon=false){if(!active(s)||!ids.defeated.has(e.id)||e.noReward)return;note(s,"seen",e.id);note(s,"defeated",e.id);add(s,"kills");if(weapon&&s.player.equipment.weapon?.id==="W01")add(s,"weapon_W01_kills")}
 function trap(s,id){note(s,"traps",id);note(s,"triggered",id)}
 function obtain(s,i){if(!active(s)||i.shopUnpaid||i.identified===false)return;note(s,"owned",i.id);if(get(i.id)?.rarity==="M")max(s,"mythic_found",1);max(s,"enhance_max",i.plus)}
 function possessions(s){return G.records([...G.all(s.player),...s.warehouse,...(s.militaryStock||[]),...s.items,...s.enemies.flatMap(e=>e.stolen)])}
 function register(s,a){if(!active(s)||s.phase!=="hub")return false;const l=s.history.registrations;if(a.type==="unregister"){const i=l.findIndex(r=>r.uid===a.uid);if(i<0)return false;l.splice(i,1);return true}const i=G.all(s.player).find(i=>i.uid===a.uid);if(!i||!G.gear(i.id)||i.militaryLoan||i.identified===false||l.length>=20||l.some(r=>r.uid===i.uid))return false;l.push({uid:i.uid,id:i.id,lost:null});say(s,G.name(i)+"を救済登録した。");return true}
 function registerDeath(s){const safe=new Set(G.records([...s.warehouse,...(s.deathRule==="NO_LOSS"?[...G.all(s.player),...(s.militaryStock||[])]:s.deathRule==="CASUAL"?G.occupied(s.player):[])]).map(i=>i.uid));const items=possessions(s);for(const r of s.history.registrations){if(r.lost||safe.has(r.uid))continue;const i=items.find(i=>i.uid===r.uid);if(i){const {x,y,recoveryId,...snapshot}=JSON.parse(JSON.stringify(i));r.id=snapshot.id;r.lost=snapshot}}}
 function registerSync(s){if(!s.history.registrations.length)return;const items=possessions(s);s.history.registrations=s.history.registrations.filter(r=>{if(r.lost)return true;const i=items.find(i=>i.uid===r.uid);if(!i)return false;r.id=i.id;return true})}
 function recovery(s,i){if(!active(s)||s.phase!=="playing"||!G.gear(i.id)||!s.history?.registrations.some(r=>r.lost))return i;const held=possessions(s);const r=s.history.registrations.find(r=>r.lost&&(get(r.id).source||r.id)===i.id&&!held.some(j=>j.recoveryId===r.uid));if(!r||ctx.grid.random(s)>=.01)return i;return {...JSON.parse(JSON.stringify(r.lost)),uid:i.uid,recoveryId:r.uid}}
 function recoverPickup(s,i){if(i.recoveryId===undefined||!active(s))return;const r=s.history.registrations.find(r=>r.uid===i.recoveryId&&r.lost);if(!r)return;delete i.recoveryId;s.history.registrations=s.history.registrations.filter(t=>t!==r);add(s,"registered_recovered");say(s,"登録装備を回収した。救済登録を解除した。")}
 function readItems(s){for(const i of G.records([...G.all(s.player),...s.warehouse]))obtain(s,i)}
 function metrics(s){const h=s.history,v={...h.stats,clears:s.clears,tutorial_clear:s.tutorialStatus==="cleared"?1:0,same_trap_deaths:Math.max(0,...Object.values(h.trapDeaths)),distinct_evolutions:h.evolved.length,infinite_floor:Math.max(s.dungeonRecords.D10?.maxFloor||0,s.dungeonRecords.D11?.maxFloor||0),monster_dex:h.book.seen.length};
  for(const [k,list] of [["weapon",master.weapons],["shield",master.shields],["accessory",master.accessories],["item",master.items]])v[k+"_dex"]=list.filter(x=>h.book.owned.includes(x.id)).length;
  for(const [id,r] of Object.entries(s.dungeonRecords))v[id+"_clear"]=r.clears;return v}
 function sync(s,announce=true){if(!active(s)||!s.history)return;registerSync(s);readItems(s);max(s,"level_max",s.player.level);max(s,"gold_saved",s.bank);max(s,"warehouse_count",s.warehouse.length);
  if(s.phase==="playing"){const v=ctx.visibility(s);for(const e of s.enemies)if(ctx.isVisible(s,e,v))note(s,"seen",e.id);for(const t of s.traps)if(t.revealed)note(s,"traps",t.id)}
  const v=metrics(s);for(const a of master.achievements)if(v[a.metric]>=a.threshold&&!s.history.achieved.includes(a.id)){s.history.achieved.push(a.id);if(announce)say(s,"実績解除："+a.name)}
 }
 function before(s,a){const item=G.all(s.player).find(i=>i.uid===a.uid);return {gold:s.gold,turn:s.turn,phase:s.phase,id:item?.id,plus:item?.plus||0,op:item&&G.type(item.id)==="scroll"?ctx.R.targetOp(item.id):null,floor:s.floor,hp:s.player.hp,known:item?.identified!==false}}
 function after(s,a,b,done){if(!done||!active(s)||!s.history)return;
  if(a.type!=="enter"&&a.type!=="returnHub"&&b.phase==="playing"){add(s,"turns",Math.max(0,s.turn-b.turn));const now=Date.now();if(s.history.lastActionAt)add(s,"activeSeconds",Math.min(60,Math.max(0,(now-s.history.lastActionAt)/1000)));s.history.lastActionAt=now}
  if(b.phase==="hub"&&["buy","sell","sellBatch","expand","enhance","merge","attribute"].includes(a.type)){const delta=s.gold-b.gold;if(delta>0)add(s,"gold_earned",delta);if(delta<0)add(s,"gold_spent",-delta)}
  if(a.type==="enhance")add(s,"enhances");
  if(a.type==="merge"){add(s,"merges");const item=G.all(s.player).find(i=>i.uid===a.uid);if(item)max(s,"enhance_max",item.plus)}
  if(a.type==="attribute"){add(s,"attributes");const i=G.all(s.player).find(i=>i.uid===a.uid);if(i&&i.id!==b.id&&get(i.id)?.source){add(s,"evolutions");if(!s.history.evolved.includes(i.id))s.history.evolved.push(i.id)}}
  sync(s)
 }
 function valid(s){const h=s.history,n=x=>Number.isSafeInteger(x)&&x>=0;if(!h||!["new","skipped","cleared"].includes(s.tutorialStatus)||typeof h.damaged!=="boolean"||!n(h.lastActionAt)||!h.stats||Object.keys(h.stats).length!==counters.length||!counters.every(k=>n(h.stats[k]))||!h.book||Object.keys(h.book).length!==Object.keys(ids).length)return false;
  for(const [k,set] of Object.entries(ids))if(!Array.isArray(h.book[k])||new Set(h.book[k]).size!==h.book[k].length||!h.book[k].every(id=>set.has(id)))return false;
  if(!Array.isArray(h.evolved)||new Set(h.evolved).size!==h.evolved.length||!h.evolved.every(id=>master.evolutions.some(x=>x.id===id))||!Array.isArray(h.achieved)||new Set(h.achieved).size!==h.achieved.length||!h.achieved.every(id=>master.achievements.some(a=>a.id===id)))return false;
  if(!Array.isArray(h.registrations)||h.registrations.length>20||new Set(h.registrations.map(r=>r.uid)).size!==h.registrations.length||!h.registrations.every(r=>n(r.uid)&&r.uid>0&&r.uid<s.nextId&&G.gear(r.id)&&(r.lost===null||r.lost.uid===r.uid&&r.lost.id===r.id&&G.itemValid(r.lost))))return false;const recovered=possessions(s).filter(i=>i.recoveryId!==undefined);if(new Set(recovered.map(i=>i.recoveryId)).size!==recovered.length||!recovered.every(i=>h.registrations.some(r=>r.uid===i.recoveryId&&r.lost&&r.id===i.id)))return false;
  return !!h.trapDeaths&&Object.entries(h.trapDeaths).every(([k,v])=>ids.traps.has(k)&&n(v))&&!!h.deathReasons&&Object.keys(h.deathReasons).length<=200&&Object.entries(h.deathReasons).every(([k,v])=>k.length<=100&&n(v))
 }
 return {sets,initHistory,note,obtain,register,recovery,recoverPickup,add,max,run,clear,kill,trap,death,damage,metrics,sync,before,after,valid};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyRecords=init;
})(globalThis);
