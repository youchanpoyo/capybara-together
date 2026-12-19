const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const digest=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,16);
const refs=[...html.matchAll(/(?:src|href)="((?:js\/[\w.-]+\.js|style\.css)\?v=([0-9a-f]{16}))"/g)];
assert.equal(refs.length,fs.readdirSync(path.join(root,'js')).filter(x=>x.endsWith('.js')).length+1);
for(const [,ref,h] of refs)assert.equal(h,digest(fs.readFileSync(path.join(root,ref.split('?')[0]))));
const revision=html.match(/<meta name="capybara-locale-revision" content="([0-9a-f]{16})">/)[1];
global.document={querySelector:s=>s==='meta[name="capybara-locale-revision"]'?{content:revision}:null};
const {fetchPack,codes,create}=require('../js/i18n');
const requests=[];
global.fetch=async (url)=>{requests.push(url);return {ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(root,url.split('?')[0]),'utf8'))}};
(async()=>{
 for(const code of codes){assert(await fetchPack(code));assert.equal(requests.at(-1),'locales/'+code+'.json?v='+revision)}
 const l=create({load:fetchPack});
 for(const code of codes){assert((await l.select(code)).available);assert(l.translate('正式版 v1.0.2').includes('1.0.2'))}
 console.log('PASS v1.0.2: all scripts, stylesheet and six versioned locale requests');
})().catch(e=>{console.error(e);process.exitCode=1});
