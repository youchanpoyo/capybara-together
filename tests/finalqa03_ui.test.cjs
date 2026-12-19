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
const engine=require('../js/engine').init(require('../capybara_master_v0.1.json')),fs0=engine.create(101);fs0.tutorialStatus='cleared';const fw=engine.G.newItem(fs0,'W02');fw.plus=10;fs0.player.bag.push(fw,engine.G.newItem(fs0,'SC01'),engine.G.newItem(fs0,'MT08',3),engine.G.newItem(fs0,'ST16',3),engine.G.newItem(fs0,'MT01'));fs0.gold=99999;for(let n=0;n<6;n++){const i=engine.G.newItem(fs0,'W01');i.plus=1;i.militaryLoot=true;fs0.militaryStock.push(i)}db.set('capybara_rogue_v1:balance05:1',JSON.stringify(fs0));
if(split){for(const match of html.matchAll(/<script(?: defer)? src="([^"]+)"><\/script>/g))vm.runInContext(fs.readFileSync(path.join(split,match[1].split('?')[0]),'utf8'),context)}else for(const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(match[1],context);
const $=id=>ids.get(id),clickText=(node,t)=>{const n=deep(node).find(n=>n.tagName==='BUTTON'&&n.textContent===t);assert(n,t);n.click()};





(async()=>{
clickText($('slots'),'続き');
$('shop').click();
assert(deep($('modalBody')).some(n=>n.className==='npc-stage'));
for(const name of ['盾','足輪','食料','薬','巻物','杖','投げ物','素材','壺','肉','武器']){
 clickText($('modalBody'),name);assert(!deep($('modalBody')).some(n=>n.className==='npc-stage'));
 const tabs=deep($('modalBody')).find(n=>n.className==='shop-tabs');assert.equal(tabs.children.length,11);assert.equal(tabs.children.find(n=>n.textContent===name)['aria-pressed'],'true');
 assert(deep($('modalBody')).some(n=>n.className==='item-row'));
}
$('modalBody').scrollTop=123;
clickText($('modalBody'),'属性品');assert($('closeModal').textContent.includes('戻る'));
$('closeModal').click();assert.equal($('modalBody').scrollTop,123);assert(deep($('modalBody')).some(n=>n.className==='shop-tabs'));
clickText($('modalBody'),'ルール説明');assert(deep($('modalBody')).some(n=>n.textContent.includes('価格ボタンを押すと購入')));assert($('closeModal').textContent.includes('戻る'));
$('closeModal').click();assert.equal($('modalBody').scrollTop,123);
clickText($('modalBody'),'商店主を表示');assert(deep($('modalBody')).some(n=>n.className==='npc-stage'));
clickText($('modalBody'),'食料');clickText($('modalBody'),'数量指定');assert($('closeModal').textContent.includes('戻る'));$('closeModal').click();assert(deep($('modalBody')).some(n=>n.className==='shop-tabs'));
clickText($('modalBody'),'売却');assert(deep($('modalBody')).some(n=>n.className==='item-row'));$('closeModal').click();assert(!$('modal').open);
for(const id of ['warehouse','bank','forge','research','management','enterDungeon']){$(id).click();clickText($('modalBody'),'ルール説明');assert($('closeModal').textContent.includes('戻る'));assert(deep($('modalBody')).filter(n=>n.tagName==='P').length>=2);$('closeModal').click();assert(deep($('modalBody')).some(n=>n.className==='npc-stage'));$('closeModal').click();assert(!$('modal').open)}
$('research').click();clickText($('modalBody'),'図鑑');assert($('closeModal').textContent.includes('戻る'));$('closeModal').click();assert(deep($('modalBody')).some(n=>n.textContent.includes('永続成長')));$('closeModal').click();
$('forge').click();clickText($('modalBody'),'属性・進化');assert(!deep($('modalBody')).some(n=>n.tagName==='SELECT'));clickText($('modalBody'),'ベースにする');assert(deep($('modalBody')).some(n=>n.tagName==='BUTTON'&&n.textContent==='実行'));$('closeModal').click();$('closeModal').click();
$('forge').click();clickText($('modalBody'),'ベースにする');clickText($('modalBody'),'素材を一括選択');assert(deep($('modalBody')).some(n=>n.textContent.includes('上限超過')));$('closeModal').click();$('closeModal').click();
$('shop').click();clickText($('modalBody'),'売却');clickText($('modalBody'),'一括売却');clickText($('modalBody'),'全選択');assert(deep($('modalBody')).some(n=>n.textContent.includes('売却合計')));clickText($('modalBody'),'売却');clickText($('modalBody'),'キャンセル');assert(deep($('modalBody')).some(n=>n.textContent.includes('売却合計')));$('closeModal').click();
console.log('PASS QA03: forge selection, merge preview, bulk sale and cancel');
console.log('PASS all 11 shop tabs, collapse/reopen, quantity and attribute back, preserved scroll, sell, 6 facility help and encyclopedia navigation');
})().catch(e=>{console.error(e);process.exitCode=1});
