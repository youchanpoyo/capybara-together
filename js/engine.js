/* Engine composition root. Modules are independently testable. */
(function(root){
"use strict";
const node=typeof module!=="undefined"&&module.exports;
const grid=node?require("./grid.js"):root.CapyGrid;
const factories=[["dungeon","CapyDungeon"],["combat","CapyCombat"],["enemy","CapyEnemy"],["state","CapyState"],["turn","CapyTurn"]];
function init(master){
 const c=master.config,d=master.dungeons.find(x=>x.id==="D01"),p=c.player,mc=c.map;
 const catalog=new Map(Object.entries(master).flatMap(([k,v])=>Array.isArray(v)?v.filter(x=>x.id).map(x=>[x.id,x]):[]));
 for(const m of master.monsters)catalog.set("MEAT:"+m.id,{id:"MEAT:"+m.id,name:m.name+"の肉",category:"meat",monsterId:m.id,stack_max:99,price:100,effects:[],description:"食べると20ターン変身する。"});
 catalog.set("GOLD",{id:"GOLD",name:"ゴールド",category:"gold",stack_max:999999,price:0,effects:[]});
 const get=id=>catalog.get(id);
 const G=(node?require("./gear.js"):root.CapyGear)(master,get,grid);
 const diff=s=>c.difficulty[s.difficulty];
 const basicItems=master.items.filter(x=>["food","medicine"].includes(x.category)&&x.effects.every(e=>["heal","hunger"].includes(e.op))&&x.effects.every(e=>e.value<=100));
 // D01 remains the default for legacy callers; active definitions are per save.
 const definitions=new Map(master.dungeons.map(x=>[x.id,x]));
 const definition=s=>definitions.get(s.dungeon);
 const finite=x=>!!x&&Number.isInteger(x.floors)&&x.rule!=="tutorial";
 const infinite=x=>!!x&&x.floors===null&&["infinite","infinite_no_carry"].includes(x.rule);
 const playable=x=>finite(x)||infinite(x);
 const noCarry=x=>["no_carry","infinite_no_carry"].includes(x?.rule);
 const unlocked=(s,x)=>playable(x)&&(x.id==="D01"||s.legacyUnlocked?.includes(x.id)||!x.unlock||(s.dungeonRecords[x.unlock]?.clears||0)>0);
 const depth=s=>infinite(definition(s))?Math.min(1,(s.floor-1)/98):definition(s).floors<=1?0:(s.floor-1)/(definition(s).floors-1);
 const scaling=(s,stat)=>{if(!infinite(definition(s)))return 1;const a=c.indefinite_scaling.anchor_floors,v=c.indefinite_scaling[stat];if(s.floor<=a[0])return v[0];let i=a.findIndex(f=>f>=s.floor);if(i<0)i=a.length-1;return v[i-1]+(v[i]-v[i-1])*(s.floor-a[i-1])/(a[i]-a[i-1]);};
 const earlyNoCarry=s=>noCarry(definition(s))&&s.floor<=c.balance.no_carry_early.floors;
 const enemyBalance=(s,stat)=>{if(s.dungeon==="D00")return 1;const table=s.dungeon==="D01"?c.balance.d01_depth:c.balance.finite_depth;const depthFactor=infinite(definition(s))?1:1+(table[stat]-1)*depth(s);let factor=1;if(stat!=="defense"){const a=c.balance04.combat.enemy_stage_multipliers[s.dungeon];if(Array.isArray(a))factor=a[stat==="hp"?0:1];else if(s.dungeon==="D05"){const q=c.balance05.d05[s.difficulty][stat],f=(s.floor-1)/99;factor=q[0]+(q[1]-q[0])*f;if(c.balance04.tactical_enabled)factor*=c.balance04.combat.D05_tactical.mode_parameters[s.difficulty].stage_pressure}if(s.difficulty==="HARD"&&s.dungeon!=="D05")factor*=1.04/1.15}return factor*depthFactor*(earlyNoCarry(s)?c.balance.no_carry_early[stat]??1:1)*(noCarry(definition(s))&&s.floor<=c.balance05.supply.no_carry_intro.floors&&stat==="attack"?c.balance05.supply.no_carry_intro.enemy_attack:1)};
 const enemyStatCap=s=>infinite(definition(s))?c.indefinite_scaling.stat_cap:999999;
 const theme=s=>{const x=definition(s);return x.theme==="rotating"?master.themes.filter(t=>t.id!=="garden")[Math.floor((s.floor-1)/5)%8].id:x.theme};
 const imp=c.imp03;
 const broad=s=>["D01","D02","D03","D04","D05"].includes(s.dungeon);
 const enemyAllowed=(s,m)=>!!m&&Number.isInteger(m.rank)&&(broad(s)||definition(s).enemy_families.includes(m.family));
 const rankProbability=s=>{
  const n=finite(definition(s))?definition(s).floors:imp.infinite_rank_floors,f=Math.min(n,s.floor),bounds=[0,Math.ceil(n/4),Math.ceil(n/2),Math.ceil(n*3/4),n];
  const i=bounds.slice(1).findIndex(x=>f<=x);const out=[0,0,0,0];if(i>=3){out[3]=1;return out}
  const span=bounds[i+1]-bounds[i],progress=span<=1?0:(f-bounds[i]-1)/(span-1),lo=imp.rank_low_upper,hi=imp.rank_high_upper;
  const prob=Math.min(1,lo+(hi-lo)*progress);out[i]=1-prob;out[i+1]=prob;return out;
 };
 const rank=s=>{if(s.dungeon==="D00")return 1;let r=grid.random(s);const weights=rankProbability(s);for(let i=0;i<4;i++){r-=weights[i];if(r<0)return i+1}return 4};
 const enemyBase=m=>master.monsters.find(x=>x.family===m.family&&x.rank===1)||m;
 const enemyReward=(s,m)=>{if(s.dungeon==="D00"||!m.rank)return m.xp||0;return Math.max(1,Math.round(enemyBase(m).xp*imp.rank_xp[m.rank-1]*imp.stages[s.dungeon][3]))};
 const requirement=s=>{if(s.dungeon==="D00")return 0;const a=imp.stages[s.dungeon],f=depth(s);return (a[4]+(a[5]-a[4])*f)*imp.difficulty_requirement[s.difficulty]*(infinite(definition(s))&&s.floor>100?Math.sqrt(scaling(s,"hp")):1)};
 const records=()=>Object.fromEntries(master.dungeons.filter(playable).map(x=>[x.id,{clears:0,maxFloor:0}]));
 const dropWeights=s=>master.drop_tables[definition(s).rule]||master.drop_tables.normal;
 const unidentified=()=>false;
 function entryPlan(s,id){const x=definitions.get(id);if(s.phase!=="hub"||!unlocked(s,x))return {ok:false,reason:"未解放・未実装、または探索中です。"};
  if(s.militaryStock?.length)return {ok:false,reason:"旧軍事演習場の戦利品を先に清算してください。"};
  if(s.tutorialStatus!=="cleared")return {ok:false,reason:"チュートリアルを修了してから出発してください。"};
  const depositAll=noCarry(x),noFood=x.rule==="no_food";
  const items=G.all(s.player).filter(i=>depositAll||noFood&&G.records([i]).some(j=>G.type(j.id)==="food"||G.type(j.id)==="meat"));
  const gold=depositAll?s.gold:0;
  if(s.warehouse.length+items.length>s.warehouseCap)return {ok:false,reason:"倉庫の空きが不足しています。"};
  if(s.bank+gold>c.economy.bank_max)return {ok:false,reason:"銀行の預金上限を超えます。"};
  return {ok:true,items,gold};
 }
 const say=(s,t)=>{s.log.push(t);if(s.log.length>100)s.log.shift()};
 const uid=s=>s.nextId++;
 const floorCapacity=500,floorLoad=s=>s.items.length+s.enemies.reduce((n,e)=>n+e.stolen.length,0);
 // Transient presentation events, scoped to a single explicitly observed action; never saved.
 let effectSink=null;
 const fx=(s,type,data={})=>{if(effectSink&&effectSink.length<128)effectSink.push({type,map:s.map,...data})};
 const fxDamage=(s,target,amount,critical=false)=>{if(amount>0)fx(s,"damage",{x:target.x,y:target.y,player:target===s.player,uid:target.uid,amount,critical:!!critical,...(target!==s.player&&(target.invisible===true||get(target.id)?.invisible===true)?{hidden:true}:{})})};
 const fxItem=(s,item)=>{if(item?.identified===true&&!item.shopUnpaid&&!G.practice(item)&&["R","E","L","M"].includes(get(item.id)?.rarity))fx(s,"rare")};
 const ctx={fx,fxDamage,fxItem,master,c,d,p,mc,grid,G,get,diff,basicItems,definitions,definition,finite,infinite,playable,noCarry,unlocked,depth,scaling,earlyNoCarry,enemyBalance,enemyStatCap,theme,rank,rankProbability,enemyAllowed,enemyBase,enemyReward,requirement,records,dropWeights,unidentified,entryPlan,say,uid,floorCapacity,floorLoad};
 ctx.S=(node?require("./status.js"):root.CapyStatus)(ctx);ctx.Z=(node?require("./terrain.js"):root.CapyTerrain)(ctx);ctx.T=(node?require("./traps.js"):root.CapyTraps)(ctx);
 ctx.B=(node?require("./buffs.js"):root.CapyBuffs)(ctx);ctx.R=(node?require("./scrolls.js"):root.CapyScrolls)(ctx);ctx.itemsApi=(node?require("./consumables.js"):root.CapyConsumables)(ctx);ctx.Q=(node?require("./projectiles.js"):root.CapyProjectiles)(ctx);ctx.J=(node?require("./pots.js"):root.CapyPots)(ctx);ctx.F=(node?require("./forms.js"):root.CapyForms)(ctx);ctx.I=(node?require("./identification.js"):root.CapyIdentification)(ctx);ctx.basicItems=ctx.itemsApi.supported;ctx.K=(node?require("./enemy-skills.js"):root.CapyEnemySkills)(ctx);
 ctx.Shop=(node?require("./shop.js"):root.CapyShop)(ctx);
 ctx.Records=(node?require("./records.js"):root.CapyRecords)(ctx);ctx.Tutorial=(node?require("./tutorial.js"):root.CapyTutorial)(ctx);
 for(const [name,global] of factories)Object.assign(ctx,(node?require("./"+name+".js"):root[global])(ctx));
 ctx.knownStairDirection=s=>{const m=s.map,P=s.player,start=grid.idx(m,P.x,P.y),goal=grid.idx(m,m.stairs.x,m.stairs.y);if(start===goal)return -1;if(!m.seen[goal])return null;
 const blocked=new Set([...s.traps.filter(t=>t.revealed),...ctx.Shop.stock(s)].map(t=>grid.idx(m,t.x,t.y)));const path=grid.reachable(m,P,blocked,m.seen);if(!path.has(goal))return null;let k=goal;while(path.get(k)!==start)k=path.get(k);return grid.DIRS.findIndex(([dx,dy])=>P.x+dx===k%m.width&&P.y+dy===Math.floor(k/m.width))};
 const action=ctx.act;ctx.act=(s,a)=>{if(!s||!a||typeof a!=="object")return false;
 if(a.type==="lockGear"&&["hub","playing"].includes(s.phase)&&!ctx.Tutorial.active(s)){const i=G.all(s.player).find(i=>i.uid===a.uid);if(!i||!G.gear(i.id)||i.militaryLoan||i.shopUnpaid)return false;i.locked=!i.locked;return true}
 if(a.type==="autoMergeToggle"&&["hub","playing"].includes(s.phase)){s.player.autoMerge=s.player.autoMerge===false;return true}
 if(a.type==="mergeBatch"){if(!["hub","playing"].includes(s.phase)||ctx.Tutorial.active(s)||!Array.isArray(a.materials)||!a.materials.length||new Set(a.materials).size!==a.materials.length)return false;const base=G.all(s.player).find(i=>i.uid===a.uid),mats=a.materials.map(uid=>s.player.bag.find(i=>i.uid===uid));if(mats.some(m=>!G.mergeEligible(base,m)))return false;let v=base.plus;for(const m of mats){if(v>=G.cap(base))return false;v=G.mergedPlus({...base,plus:v},m)}let done=false;for(const m of mats){if(!["hub","playing"].includes(s.phase)||!ctx.act(s,{type:"merge",uid:a.uid,material:m.uid}))break;done=true;if(s.player.bag.some(i=>i.uid===m.uid))break}return done}
 const tutorial=ctx.Tutorial.active(s),b=ctx.Records.before(s,a);Object.assign(b,{x:s.player.x,y:s.player.y,debt:s.shopDebt.length,targetUnknown:G.all(s.player).find(i=>i.uid===a.target)?.identified===false,materialExists:G.all(s.player).some(i=>i.uid===a.material)});const done=action(s,a);if(done&&s.phase!=="dead"){ctx.syncHP(s);G.sortBag(s.player)}if(tutorial)ctx.Tutorial.observe(s,a,b,done);else ctx.Records.after(s,a,b,done);return done};
 // No observer is called during a rule action; the caller receives a bounded batch after completion.
 ctx.actWithEffects=(s,a)=>{
  if(!s||!a||typeof a!=="object")return {done:false,events:[]};
  const before={map:s.map,floor:s.floor,phase:s.phase,level:s.player.level,id:G.all(s.player).find(i=>i.uid===a.uid)?.id};
  const events=[];let done;effectSink=events;
  try{
   done=ctx.act(s,a);
   if(done){
    if(s.player.level>before.level)fx(s,"level",{level:s.player.level});
    if(s.phase==="cleared"&&before.phase!=="cleared")fx(s,"clear");
    else if(s.phase==="dead"&&before.phase!=="dead")fx(s,"death");
    else if(s.phase==="returned"&&before.phase!=="returned")fx(s,"return");
    else if(s.phase==="playing"&&s.map!==before.map&&(s.floor!==before.floor||a.type==="enter"))fx(s,"stairs");
    if(before.phase==="hub"){
     const i=G.all(s.player).find(i=>i.uid===a.uid);
     if(a.type==="attribute"&&i&&i.id!==before.id&&get(i.id)?.source)fx(s,"evolve");
     else if(["attribute","enhance","merge","mergeBatch","equip","unequip","use","potUse","potBreak","potInsert","potWithdraw"].includes(a.type))fx(s,"use");
     if(a.type==="buy"){fx(s,"pickup");const held=G.all(s.player).find(i=>i.id===a.id&&i.identified===true);if(held)fxItem(s,held)}
     if(["sell","sellBatch","bankDeposit","bankWithdraw","expand"].includes(a.type))fx(s,"market");
    }
   }
  }finally{effectSink=null}
  return {done,events};
 };
 return ctx;
}
const api={...grid,init};
if(node)module.exports=api;else root.CapyEngine=api;
})(globalThis);
