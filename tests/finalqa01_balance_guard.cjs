const assert=require('node:assert/strict'),path=require('node:path'),base=process.argv[2];
assert(base,'Usage: node tests/finalqa01_balance_guard.cjs /absolute/pristine/v0.34');
const old=require(path.join(base,'js/engine')).init(require(path.join(base,'capybara_master_v0.1.json'))),E=require('../js/engine').init(require('../capybara_master_v0.1.json'));
assert.deepEqual(E.master,old.master);
const normalize=s=>{s.history.lastActionAt=0;s.history.stats.activeSeconds=0;return s};
for(let seed=1;seed<=100;seed++){const a=old.create(seed),b=E.create(seed);a.tutorialStatus=b.tutorialStatus='cleared';assert(old.act(a,{type:'enter',dungeon:'D01'}));assert(E.act(b,{type:'enter',dungeon:'D01'}));assert.deepEqual(normalize(a),normalize(b));for(let t=0;t<20&&a.phase==='playing';t++){const cmd={type:t%3===0?'attack':'wait'};assert.equal(old.act(a,cmd),E.act(b,cmd));assert.deepEqual(normalize(a),normalize(b));}}
const s=E.create(1),o=old.create(1);for(const id of E.G.shopIds){assert.equal(E.G.price(E.G.newItem(s,id)),old.G.price(old.G.newItem(o,id)),id);}
console.log('PASS: identical master, 100 NORMAL D01 seed/initial states and up to 20 turns, '+E.G.shopIds.length+' shop prices unchanged');
