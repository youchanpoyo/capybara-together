/* LANG-01/02: presentation only. Game state and saved Japanese logs stay untouched. */
(function(root){
"use strict";
const codes=Object.freeze(["ja","en","ko","th","es","pt-BR"]),KEY="capybara_locale_v1";
const jp=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const placeholder=/\{p\d+\}/g,esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const particleSpace=(id,original,v)=>v===" "&&((id==="text.de77c92e70001383"&&original==="は")||(id==="text.e3b21956ce958d25"&&original==="が"));
const sameVars=(a,b)=>(a.match(placeholder)||[]).sort().join("|")===(b.match(placeholder)||[]).sort().join("|");
function create({storage,load}={}){
 let active="ja",requested="ja",epoch=0,exact=new Map(),patterns=[],tokens=null,cache=new Map(),ja=null;
 const read=()=>{try{const k=storage?.getItem(KEY);return codes.includes(k)?k:"ja"}catch{return "ja"}};
 function compile(base,pack){
  const nextExact=new Map(),nextPatterns=[],fragments=[];
  for(const [id,original] of Object.entries(base)){
   if(typeof original!=="string"||!Object.hasOwn(pack,id))continue;
   const translated=pack[id];if(typeof translated!=="string"||(!translated.trim()&&!particleSpace(id,original,translated))||!sameVars(original,translated))continue;
   if(original===translated)continue;
   if(id.startsWith("pattern.")){
    const parts=original.split(/(\{p\d+\})/g),fixed=parts.filter(x=>!/^\{p\d+\}$/.test(x)),anchor=fixed.reduce((a,b)=>a.length>=b.length?a:b,"");
    if(!anchor.trim())continue;
    const vars=parts.filter(x=>/^\{p\d+\}$/.test(x));
    const re=new RegExp("^"+parts.map(x=>/^\{p\d+\}$/.test(x)?"([\\s\\S]+?)":esc(x)).join("")+"$");
    nextPatterns.push({re,vars,anchor,score:fixed.join("").length,translated});
   }else if(!nextExact.has(original)){nextExact.set(original,translated);
    // Only meaningful fragments participate in compound labels; avoid arbitrary single-character substitutions.
    if(jp.test(original)&&original.trim().length>=2)fragments.push(original);
   }
  }
  nextPatterns.sort((a,b)=>b.score-a.score||b.anchor.length-a.anchor.length||a.vars.length-b.vars.length);
  fragments.sort((a,b)=>b.length-a.length);
  exact=nextExact;patterns=nextPatterns;tokens=fragments.length?new RegExp(fragments.map(esc).join("|"),"gu"):null;cache=new Map();
 }
 function translate(value,depth=0){
  if(active==="ja"||typeof value!=="string"||!value||depth>8)return value;
  if(exact.has(value))return exact.get(value);
  if(!jp.test(value))return value;
  if(depth===0&&cache.has(value))return cache.get(value);
  let result=value;
  if(value.length<=1600){
   for(const p of patterns){if(!value.includes(p.anchor))continue;const m=p.re.exec(value);if(!m||m.slice(1).some(x=>x===value))continue;
    const args=Object.fromEntries(p.vars.map((v,i)=>[v,translate(m[i+1],depth+1)]));
    result=p.translated.replace(placeholder,k=>args[k]??k);break;
   }
  }
  if(result===value&&tokens)result=value.replace(tokens,x=>exact.get(x)??x);
  if(depth===0){if(cache.size>=1024)cache.clear();cache.set(value,result)}return result;
 }
 async function select(code){
  if(!codes.includes(code))code="ja";const ticket=++epoch;requested=code;
  let base,pack;
  if(code!=="ja")try{[base,pack]=await Promise.all([ja?Promise.resolve(ja):load("ja"),load(code)]);if(!base||!pack||Array.isArray(pack)||typeof pack!=="object")throw Error("locale");}catch{pack=null}
  if(ticket!==epoch)return {stale:true,active,requested};
  if(code!=="ja"&&pack){ja=base;compile(base,pack);active=exact.size||patterns.length?code:"ja"}
  else {active="ja";exact=new Map();patterns=[];tokens=null;cache=new Map()}
  try{storage?.setItem(KEY,requested)}catch{}
  return {stale:false,active,requested,available:active===code};
 }
 return {read,select,translate,get active(){return active},get requested(){return requested}};
}
async function fetchPack(code){
 const inline=root.CAPY_LOCALE_INLINE;
 if(inline){if(!Object.hasOwn(inline,code))throw Error("language unavailable");return JSON.parse(inline[code])}
 const controller=typeof AbortController==="function"?new AbortController():null;
 const timeout=controller?setTimeout(()=>controller.abort(),8000):null;
 const revision=root.document?.querySelector?.('meta[name="capybara-locale-revision"]')?.content;
 const suffix=/^[0-9a-f]{16}$/.test(revision||"")?"?v="+revision:"";
 try{const r=await fetch("locales/"+code+".json"+suffix,controller?{signal:controller.signal}:{});if(!r.ok)throw Error("language unavailable");return await r.json()}finally{if(timeout!==null)clearTimeout(timeout)}
}
let storage;try{storage=root.localStorage}catch{}
const instance=create({storage,load:fetchPack});
const api={codes,KEY,create,fetchPack,instance,t:v=>instance.translate(v)};
if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.CapyI18n=api;
})(globalThis);
