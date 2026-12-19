/* Compare public rules and transient effects of two source versions without touching either save. */
const assert=require('node:assert/strict'),path=require('node:path');
const roots=[path.resolve(process.argv[2]),path.resolve(__dirname,'..')];
const engines=roots.map(root=>require(root+'/js/engine').init(require(root+'/capybara_master_v0.1.json')));
Date.now=()=>1700000000000;
let actions=0;
for(const id of engines[0].master.dungeons.map(d=>d.id))for(const mode of ['EASY','NORMAL','HARD'])for(let seed=1;seed<=8;seed++){
 const states=engines.map(E=>{const s=E.create(seed);s.difficulty=mode;for(const d of E.master.dungeons.filter(E.finite)){s.dungeonRecords[d.id]={clears:1,maxFloor:d.floors};s.clears++}return s});
 assert.deepEqual(...states);
 const act=a=>{const out=engines.map((E,i)=>E.actWithEffects(states[i],a));assert.deepEqual(out[0],out[1]);assert.deepEqual(states[0],states[1]);assert(engines.every((E,i)=>E.valid(states[i])));actions++};
 act({type:'enter',dungeon:id});if(id==='D00')act({type:'tutorialIntro'});
 for(let n=0;n<100;n++){const s=states[0];if(s.phase!=='playing')break;const i=s.player.bag.find(i=>engines[0].itemsApi.canUse(i.id)&&!i.shopUnpaid);
 const a=n%13===0&&i?{type:'use',uid:i.uid}:n%11===0?{type:'pickup'}:n%7===0?{type:'attack'}:n%5===0?{type:'wait'}:{type:'move',dir:(seed+n)%8};act(a)}
}
console.log('PASS: exact prior/new outcomes, transient effects and entire game state, '+actions+' actions across 288 dungeon/mode/seed runs.');
