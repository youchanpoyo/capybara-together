const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),crypto=require('crypto'),path=require('path');
const root=path.resolve(__dirname,'..'),env=vm.createContext({Image:class {set src(v){this.url=v;images.push(this)}}}),images=[];
for(const f of ['art.generated.js','art.js'])vm.runInContext(fs.readFileSync(path.join(root,'js',f),'utf8'),env);
const art=env.CapyArt(),table=env.CAPY_ART;assert.equal(images.length,0);const draws=[],ctx={drawImage:(im)=>draws.push(im.url)};
const key=Object.keys(table.hd).find(k=>k.startsWith('hero/'));assert(key);assert(!art.paint(ctx,key,0,0,32,32,'high'));assert.equal(images.length,2);assert(images.some(i=>i.url===table.hd[key]));for(const im of images){im.naturalWidth=im.naturalHeight=im.url===table.hd[key]?128:32;im.onload()}assert(art.paint(ctx,key,0,0,32,32,'high'));assert.equal(draws.at(-1),table.hd[key]);assert.equal(images.length,2);
const detail=Object.keys(table.details)[0];assert(detail);assert.equal(env.CapyArt.source(detail,'details'),table.details[detail]);assert.equal(images.length,2);assert.equal(env.CapyArt.source('unapproved','details'),null);
const html=fs.readFileSync(path.join(root,'capybara_LANG_preview.html'),'utf8'),inline=vm.createContext({});vm.runInContext([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].startsWith('globalThis.CAPY_DOT_INLINE'))[1],inline);
let n=0;for(const [group,dict] of [['dots',inline.CAPY_DOT_INLINE],['hd',inline.CAPY_HD_INLINE],['details',inline.CAPY_DETAIL_INLINE],['title',inline.CAPY_DOT_INLINE]])for(const [k,v] of Object.entries(table[group])){assert(Buffer.from(dict[k].split(',')[1],'base64').equals(fs.readFileSync(path.join(root,v))),k);n++}
console.log('PASS lazy image loading, HD cache reuse and inline exact bytes',n);
