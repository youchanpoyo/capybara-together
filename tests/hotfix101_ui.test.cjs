// DOM wiring smoke test; pure simulated elements, not a browser layout test.
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const path=require('path'),split=process.env.CAPY_SPLIT_ROOT;const html=fs.readFileSync(split?path.join(split,'index.html'):path.join(__dirname,'../capybara_LANG_preview.html'),'utf8');
const imageRequests=[];const detailRequests=()=>imageRequests.filter(v=>v.startsWith('assets/detail/')||(v.startsWith('data:image/webp;')&&!Object.values(context.CAPY_HUB_INLINE||{}).includes(v)));
class Node{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.textContent='';this.className='';this.hidden=false;this.style={};this.dataset={};const classes=new Set();this.classList={contains:x=>classes.has(x),toggle(x,v){if(v===undefined)v=!classes.has(x);v?classes.add(x):classes.delete(x)},add:x=>classes.add(x),remove:x=>classes.delete(x)}}
 append(...nodes){this.children.push(...nodes);if(this.tagName==="SELECT"&&this.value===undefined&&this.children.length)this.value=this.children[0].value}
 prepend(...nodes){this.children.unshift(...nodes)}
 replaceChildren(...nodes){this.children=nodes;if(this.tagName==="SELECT")this.value=nodes[0]?.value}
 addEventListener(n,fn){this['on'+n]=fn}
 click(){this.onclick?.({target:this})}
 querySelector(sel){return deep(this).find(n=>n.className===sel.slice(1))||null}
 querySelectorAll(){return []}
 showModal(){this.open=true} close(){this.open=false} remove(){}
 set src(v){this._src=v;imageRequests.push(v)} get src(){return this._src} removeAttribute(k){delete this["_"+k]}
 setAttribute(k,v){this[k]=v} get firstChild(){return this.children[0]} get options(){return this.children} getContext(){return {fillRect(){},fillStyle:''}}
 getBoundingClientRect(){return {left:0,top:0,right:176,bottom:176,width:176,height:176}}
}
const deep=n=>[n,...(n.children||[]).filter(x=>x instanceof Node).flatMap(deep)];
const ids=new Map([...html.matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"/g)].map(m=>[m[2],new Node(m[1])]));
const dirs=Array.from({length:8},(_,i)=>{const n=new Node('button');n.dataset.dir=String(i);return n}),timers=new Map();let timerSeq=0;
const db=new Map(),doc={querySelector:sel=>sel==='meta[name="capybara-locale-revision"]'?{content:html.match(/<meta name="capybara-locale-revision" content="([^"]+)"/)?.[1]}:null,getElementById:id=>{assert(ids.has(id),id);return ids.get(id)},querySelectorAll:sel=>sel==="[data-dir]"?dirs:[],createElement:t=>new Node(t),createTextNode:t=>t,body:new Node('body')};
const requests=[];const context=vm.createContext({fetch:async(url)=>{requests.push(url);assert(/^locales\/[\w-]+\.json(?:\?v=[0-9a-f]{16})?$/.test(url),url);return {ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(split,url.split('?')[0]),"utf8"))}},document:doc,window:{addEventListener(){}},localStorage:{getItem:k=>db.get(k)||null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)},confirm:()=>true,alert:msg=>{throw Error(msg)},console,setTimeout:(fn,ms)=>{const id=++timerSeq;timers.set(id,{fn,ms});return id},clearTimeout:id=>timers.delete(id)});
const engine=require('../js/engine').init(require('../capybara_master_v0.1.json'));
const saves=require('../js/save')({getItem:k=>db.get(k)||null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)},engine);
const fresh=engine.createNewGame(101),cleared=engine.create(102),old=engine.create(103);
cleared.tutorialStatus='cleared';old.tutorialStatus='skipped';
saves.write(2,fresh);saves.write(3,cleared);
if(split){for(const match of html.matchAll(/<script(?: defer)? src="([^"]+)"><\/script>/g))vm.runInContext(fs.readFileSync(path.join(split,match[1].split('?')[0]),'utf8'),context)}else for(const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(match[1],context);
const $=id=>ids.get(id),clickText=(node,t)=>{const n=deep(node).find(n=>n.tagName==='BUTTON'&&n.textContent===t);assert(n,t);n.click()};





const has=(node,t)=>deep(node).some(n=>n.tagName==='BUTTON'&&n.textContent===t);
const slotRow=i=>$('slots').children[i-1];
const expect=(a,b,c)=>assert.deepEqual([1,2,3].map(i=>has(slotRow(i),'図鑑')),[a,b,c]);
(async()=>{
 expect(false,false,true);assert(has(slotRow(1),'開始'));assert(has(slotRow(2),'続き'));
 clickText(slotRow(3),'図鑑');assert(has($('modalBody'),'図鑑'));assert(deep($('modalBody')).some(n=>n.className==='item-row'));$('closeModal').click();
 clickText(slotRow(3),'続き');$('research').click();assert(has($('modalBody'),'図鑑'));$('closeModal').click();
 // Actual tutorial restore marks clear; replay preserves the permanent backup.
 const complete=JSON.parse(JSON.stringify(fresh));assert(engine.Tutorial.restore(complete,'clear'));assert.equal(complete.tutorialStatus,'cleared');saves.write(2,complete);
 saves.write(1,old);assert(engine.Tutorial.enter(cleared));saves.write(3,cleared);
 $('hubBack').click();expect(true,true,true);clickText(slotRow(3),'図鑑');assert(has($('modalBody'),'図鑑'));$('closeModal').click();
 // A valid legacy/new hub save is another possible entry to Research.
 saves.write(1,engine.create(104));await $('languageSelect').onchange();expect(false,true,true);
 clickText(slotRow(1),'続き');$('research').click();assert(!has($('modalBody'),'図鑑'));$('closeModal').click();
 // Reset/damaged states must never expose the catalogue.
 saves.clear(1);db.set('capybara_rogue_v1:imp03:2','invalid');db.delete('capybara_rogue_v1:imp03:2:previous');
 $('hubBack').click();expect(false,false,true);
 console.log('PASS v1.0.1: empty, incomplete, cleared, migrated, replay, research and reset/damaged slots');
})().catch(e=>{console.error(e);process.exitCode=1});
