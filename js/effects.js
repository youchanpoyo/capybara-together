/* P3c: presentation only. No gameplay state, RNG, persistent save or dependency on assets. */
(function(root){
"use strict";
const KEY="capybara_fx_v1",DEFAULT={sound:false,volume:50,vibration:false,reduced:false};
function normalize(raw){const r=raw&&typeof raw==="object"?raw:{};return {sound:r.sound===true,volume:typeof r.volume==="number"&&Number.isFinite(r.volume)?Math.max(0,Math.min(100,Math.round(r.volume))):50,vibration:r.vibration===true,reduced:r.reduced===true}}
function create({storage,Audio=root.AudioContext||root.webkitAudioContext,navigator=root.navigator,now=()=>Date.now()}={}){
 let prefs={...DEFAULT},audio=null,pending=null,last=-Infinity,voices=new Set(),generation=0,request=0;
 try{prefs=normalize(JSON.parse(storage?.getItem(KEY)||"null"))}catch{}
 const get=()=>({...prefs});
 function set(patch){prefs=normalize({...prefs,...patch});try{storage?.setItem(KEY,JSON.stringify(prefs))}catch{}if(!prefs.sound||!prefs.volume){generation++;for(const v of voices)try{v.stop()}catch{}voices.clear()}if(!prefs.vibration)try{navigator?.vibrate?.(0)}catch{}return get()}
 function unlock(){if(!prefs.sound||!prefs.volume||!Audio)return;try{if(!audio)audio=new Audio();if(audio.state==="suspended"&&!pending)pending=Promise.resolve(audio.resume()).catch(()=>{}).finally(()=>{pending=null})}catch{}}
 // Original, short synthetic cues: frequency sweeps and envelopes, no music or samples.
 const cues={attack:[[220,95,.075,"triangle"]],hit:[[155,70,.07,"square"]],hurt:[[110,65,.12,"triangle"]],
 pickup:[[420,680,.09,"sine"]],use:[[330,510,.095,"triangle"]],stairs:[[350,710,.16,"sine"]],
 market:[[540,780,.10,"sine"]],level:[[400,620,.09,"triangle"],[620,860,.11,"sine"]],
 evolve:[[235,480,.12,"triangle"],[480,980,.16,"sine"]],rare:[[720,1320,.16,"sine"],[1000,1600,.10,"sine"]],
 clear:[[400,800,.16,"triangle"],[660,1100,.20,"sine"]],death:[[200,80,.20,"triangle"]],return:[[620,350,.13,"sine"]]};
 function sound(kind){
  if(!prefs.sound||!prefs.volume||!audio||!cues[kind]||now()-last<60)return;
  last=now();const epoch=generation,serial=++request;
  const play=()=>{if(serial!==request||epoch!==generation||!prefs.sound||!prefs.volume||audio.state!=="running")return;try{
   let t=audio.currentTime+.005;
   for(const [f,to,dur,wave] of cues[kind]){
    if(voices.size>=6)break;
    const osc=audio.createOscillator(),gain=audio.createGain();osc.type=wave;osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(to,t+dur);
    gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,prefs.volume/100*.065),t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+dur);
    osc.connect(gain);gain.connect(audio.destination);voices.add(osc);
    osc.onended=()=>{voices.delete(osc);try{osc.disconnect();gain.disconnect()}catch{}};osc.start(t);osc.stop(t+dur+.015);t+=dur*.8;
   }
  }catch{}};
  if(pending)pending.then(play);else play();
 }
 function vibrate(kind){if(!prefs.vibration||typeof navigator?.vibrate!=="function")return;try{navigator.vibrate(["clear","evolve","rare","level"].includes(kind)?[24,35,30]:kind==="hurt"?28:12)}catch{}}
 const priority=["clear","death","evolve","rare","level","stairs","return","hurt","hit","pickup","market","use","attack"];
 function cue(events){const types=new Set(events.map(e=>e.type==="damage"?e.player?"hurt":"hit":e.type));const kind=priority.find(k=>types.has(k));if(kind){sound(kind);vibrate(kind)}return kind}
 return {get,set,unlock,sound,cue,vibrate,supportsAudio:!!Audio,supportsVibration:typeof navigator?.vibrate==="function"};
}
function select(events,{map,beforeMap,beforeVisible,afterVisible,beforeReveal=false,afterReveal=false,idx,view}){
 // Only already-visible/legitimately revealed damage on the displayed floor. No enemy identity or rarity from hidden items.
 const inView=e=>view&&e.x>=view.x&&e.y>=view.y&&e.x<view.x+view.cols&&e.y<view.y+view.rows;
 return events.filter(e=>{
  if(e.type!=="damage"&&e.type!=="attack")return true;
  if(e.map!==map||e.hidden===true)return false;
  if(e.type==="attack"||e.player)return inView(e);
  return inView(e)&&((beforeMap===map&&(beforeReveal||beforeVisible?.[idx(map,e.x,e.y)]))||afterReveal||afterVisible?.[idx(map,e.x,e.y)]);
 });
}
const labels={clear:"ダンジョン攻略完了！",death:"探索終了",evolve:"装備が固有進化した！",rare:"レア以上の装備を入手！",stairs:"次の階へ",return:"緊急帰還"};
function message(events){for(const k of ["clear","death","evolve","rare","level","stairs","return"]){const e=events.find(e=>e.type===k);if(e)return k==="level"?"レベルアップ！ Lv."+e.level:labels[k]}return ""}
function damageLabels(events){
 const cells=new Map();for(const e of events){if(e.type!=="damage")continue;const k=e.x+":"+e.y+":"+e.player;let d=cells.get(k);if(d){d.amount+=e.amount;d.critical||=e.critical}else cells.set(k,{...e})}return [...cells.values()].slice(0,12)
}
const api={create,normalize,select,message,damageLabels,KEY};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.CapyEffects=api;
})(globalThis);
