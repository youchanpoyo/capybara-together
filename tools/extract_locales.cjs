/* Run node --expose-internals tools/extract_locales.cjs (Node 24), or install acorn locally. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
let acorn;try{acorn=require('acorn')}catch{acorn=require('internal/deps/acorn/acorn/dist/acorn')}
const root=path.resolve(__dirname,'..'),catalog={},context={},byText=new Map();
const jp=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const hash=s=>crypto.createHash('sha256').update(s).digest('hex').slice(0,16);
function add(s,where,id,params){
 if(typeof s!=='string'||!s.trim()||!jp.test(s))return;
 if(!id)id=byText.get(s)||'text.'+hash(s);
 if(Object.hasOwn(catalog,id)&&catalog[id]!==s)throw Error('collision '+id);
 catalog[id]=s;if(!byText.has(s))byText.set(s,id);
 const c=context[id]??={sources:[],...(params?{parameters:params}:{})};
 if(!c.sources.includes(where))c.sources.push(where);
}
const master=JSON.parse(fs.readFileSync(path.join(root,'capybara_master_v0.1.json')));
for(const [group,value] of Object.entries(master)){
 if(Array.isArray(value))for(const item of value)for(const field of ['name','description'])if(item[field])add(item[field],group+'/'+item.id+'/'+field,'master.'+group+'.'+item.id+'.'+field);
}
function dataWalk(o,p){if(!o||typeof o!=='object')return;for(const [k,v] of Object.entries(o)){if(k==='name'&&typeof v==='string')add(v,p+'.'+k,'master.'+p+'.'+k);else if(typeof v==='object')dataWalk(v,p+'.'+k)}}
dataWalk(master.config,'config');
for(const f of fs.readdirSync(path.join(root,'js')).filter(f=>f.endsWith('.js')&&!f.endsWith('.generated.js')&&f!=='i18n.js')){
 const source=fs.readFileSync(path.join(root,'js',f),'utf8'),ast=acorn.parse(source,{ecmaVersion:'latest',locations:true});
 const src=n=>source.slice(n.start,n.end).slice(0,160);
 const where=n=>f+':'+n.loc.start.line;
 // Treat symbols and numeric calculations as parameters. Expand visible ternary fragments.
 function variants(n){
  if(n.type==='Literal'&&typeof n.value==='string')return [[n.value]];
  if(n.type==='TemplateLiteral'){let a=[];n.quasis.forEach((q,i)=>{a.push(q.value.cooked);if(n.expressions[i])a.push({expr:src(n.expressions[i])})});return [a]}
  if(n.type==='ConditionalExpression'){const out=[...variants(n.consequent),...variants(n.alternate)];return out.length<=24?out:[[{expr:src(n)}]]}
  if(n.type==='BinaryExpression'&&n.operator==='+'){
   const left=variants(n.left),right=variants(n.right);
   if(left.length*right.length<=48&&[...left,...right].some(a=>a.some(x=>typeof x==='string')))return left.flatMap(a=>right.map(b=>[...a,...b]));
  }
  return [[{expr:src(n)}]];
 }
 function template(n){
  for(const a of variants(n)){
   let merged=[];for(const x of a){if(x==='')continue;const prev=merged.at(-1);if(typeof prev==='string'&&typeof x==='string')merged[merged.length-1]=prev+x;else if(prev&&typeof prev==='object'&&typeof x==='object')prev.expr+=' + '+x.expr;else merged.push(typeof x==='object'?{...x}:x)}
   let count=0,params={},fixed=merged.filter(x=>typeof x==='string').join('');
   if(!jp.test(fixed)||(fixed.trim().length<2&&!/\p{Script=Han}/u.test(fixed))||/^[のにはをがへとで・：、。\s]+$/.test(fixed))continue;
   const s=merged.map(x=>typeof x==='string'?x:(params['p'+(++count)]=x.expr,'{p'+count+'}')).join('');
   if(count>0&&count<=8)add(s,where(n),'pattern.'+hash(s),params);
  }
 }
 function visit(n,parent){
  if(!n||typeof n!=='object'||!n.type)return;
  if(n.type==='Literal'&&typeof n.value==='string')add(n.value,where(n));
  if(n.type==='TemplateLiteral'||(n.type==='BinaryExpression'&&n.operator==='+'&&!(parent?.type==='BinaryExpression'&&parent.operator==='+')))template(n);
  for(const [k,v] of Object.entries(n)){if(k==='loc')continue;if(Array.isArray(v))v.forEach(x=>visit(x,n));else if(v&&typeof v==='object'&&v.type)visit(v,n)}
 }
 visit(ast,null);
}
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
for(const m of html.matchAll(/>([^<>]+)</g))add(m[1].trim(),'index.html text');
for(const m of html.matchAll(/(?:aria-label|title|placeholder)="([^"]+)"/g))add(m[1],'index.html attribute');
// Identification aliases are persisted; enumerate type-specific pattern to avoid ambiguous partials.
for(const name of ['武器','盾','足輪','薬','巻物','杖','壺','投擲物'])add('未識別の'+name+' {p1}','identification.js aliases','pattern.'+hash('未識別の'+name+' {p1}'),{p1:'識別番号 (number)'});
for(const s of ['{p1}階','{p1}回','{p1}枠','{p1}体','{p1}を外す','{p1}の肉','{p1}（{p2}）','{p1} ［残{p2}回］','{p1} ［空{p2}/{p3}］','{p1} ［呪］','{p1} ［祝］','{p1} ×{p2}','{p1} +{p2}']) {
 // Pure numeric modifiers don't need translation; preserve and recursively resolve name.
 if(jp.test(s))add(s,'gear.js displayed composite','pattern.'+hash(s),{p1:'display name',p2:'modifier',p3:'capacity'});
}
for(const s of ['EASY','NORMAL','HARD','CASUAL','CLASSIC','CLEAR']){catalog['ui.code.'+s]=s;context['ui.code.'+s]={sources:['index.html / UI difficulty and result display']}}
const sorted=o=>Object.fromEntries(Object.entries(o).sort(([a],[b])=>a.localeCompare(b,'en')));
const write=(file,obj)=>fs.writeFileSync(path.join(root,file),JSON.stringify(sorted(obj),null,2)+'\n');
fs.mkdirSync(path.join(root,'locales'),{recursive:true});write('locales/ja.json',catalog);write('locales_context.json',context);
console.log('Catalog:',Object.keys(catalog).length,'patterns:',Object.keys(catalog).filter(x=>x.startsWith('pattern.')).length,'master:',Object.keys(catalog).filter(x=>x.startsWith('master.')).length);
