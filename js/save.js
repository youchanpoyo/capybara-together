/* Versioned persistence. P1a records are read-only migration sources. */
(function(root){
"use strict";
function createStore(storage,engine){
 const prefix=engine.c.save.key_prefix+"imp03:",legacies=["imp02:","imp01:","final01:","balance05:","balance04:","p3a1:","p2e:","p2d1:","p2d:","p2c:","p2b:","p2a:","p1g:","p1f:","p1e4:","p1e3:","p1e2:","p1e1:","p1d:","p1c:","p1b:","p1a:"].map(x=>engine.c.save.key_prefix+x);
 let lastSlot=null,lastRaw=null;const maxImportBytes=8*1024*1024;
 const key=(slot,backup=false)=>prefix+slot+(backup?":previous":"");
 // Compact only untouched military gear; all variant/modified items remain lossless objects.
 const encode=state=>{const groups={},other=[];for(const i of state.militaryStock||[]){const keys=Object.keys(i).sort().join(",");const standard=keys==="alias,attribute,blessed,cursed,id,identified,marks,militaryLoot,plus,qty,uid"&&i.militaryLoot===true&&i.plus===1&&i.qty===1&&i.identified&&!i.cursed&&!i.blessed&&i.attribute===null&&i.alias===null&&JSON.stringify(i.marks)===JSON.stringify(engine.get(i.id).marks||[]);if(standard)(groups[i.id]??=[]).push(i.uid);else other.push(i)}const {militaryStock,...rest}=state;return JSON.stringify({...rest,militaryPacked:{groups,other}})};
 const unpack=raw=>{const s=JSON.parse(raw);if(!s||!Object.hasOwn(s,"militaryPacked"))return s;if(Object.hasOwn(s,"militaryStock"))return null;const pack=s.militaryPacked;if(!pack||typeof pack.groups!=="object"||Array.isArray(pack.groups)||!Array.isArray(pack.other))return null;const stock=[...pack.other];for(const [id,uids] of Object.entries(pack.groups)){if(!["weapon","shield"].includes(engine.G.type(id))||engine.get(id).source||!Array.isArray(uids)||uids.length>4000||stock.length+uids.length>4000)return null;for(const uid of uids)stock.push({uid,id,qty:1,plus:1,marks:(engine.get(id).marks||[]).slice(),attribute:null,cursed:false,blessed:false,identified:true,alias:null,militaryLoot:true})}stock.sort((a,b)=>a.uid-b.uid);s.militaryStock=stock;delete s.militaryPacked;return s};
 const parse=raw=>{try{const state=unpack(raw);return engine.valid(state)?state:null}catch{return null}};
 const migrate=raw=>{try{return engine.migrate(unpack(raw))}catch{return null}};
 function load(slot){
  try{const main=storage.getItem(key(slot));const state=parse(main);if(state)return {state,recovered:false};const backup=storage.getItem(key(slot,true)),b=parse(backup);if(b)return {state:b,recovered:true};
   if(main||backup)return {state:null,damaged:true};
   if(storage.getItem(key(slot)+":reset"))return {state:null,damaged:false};
   let damaged=false;for(const legacy of legacies){const old=storage.getItem(legacy+slot),oldBackup=storage.getItem(legacy+slot+":previous"),primary=(legacy.endsWith("balance05:")?parse(old):null)||migrate(old),m=primary||(legacy.endsWith("balance05:")?parse(oldBackup):null)||migrate(oldBackup);if(m)return {state:m,migrated:true,recovered:!primary};damaged||=!!(old||oldBackup)}return {state:null,damaged};
  }catch{return {state:null,unavailable:true}}
 }
 function write(slot,state){
  if(!engine.valid(state))throw Error("セーブデータの検証に失敗");
  const k=key(slot),main=storage.getItem(k),next=encode(state);
  // Exact previously validated bytes are safe to reuse; externally changed bytes are always parsed.
  const validMain=main!==null&&((lastSlot===slot&&lastRaw===main)||!!parse(main));
  // A no-op save must not replace the older recovery point with the same data.
  if(validMain&&main===next){lastSlot=slot;lastRaw=main;return}
  if(validMain)storage.setItem(key(slot,true),main);
  storage.setItem(k,next);lastSlot=slot;lastRaw=next;
 }
 function clear(slot){if(lastSlot===slot){lastSlot=null;lastRaw=null;}storage.setItem(key(slot)+":reset","1");storage.removeItem(key(slot));storage.removeItem(key(slot,true))}
 function decode(text){if(typeof text!=="string"||text.length>maxImportBytes)throw Error("ファイルが大きすぎます");const s=parse(text)||migrate(text);if(!s)throw Error("P3a-1/P2e/P2d-1/P2d/P2c/P2b/P2a/P1g/P1f/P1e4/P1e3/P1e2/P1e1/P1d/P1c/P1b/P1aの有効なセーブデータではありません");return s}
 return {load,write,clear,decode,maxImportBytes};
}
if(typeof module!=="undefined"&&module.exports)module.exports=createStore;else root.CapySave=createStore;
})(globalThis);
