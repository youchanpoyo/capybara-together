const assert=require('node:assert/strict'), engine=require('../js/engine'), E=engine.init(require('../capybara_master_v0.1.json')), G=E.G;
const checks=[];
function fresh(seed=7){const s=E.create(seed);s.tutorialStatus='cleared';s.gold=100000;assert(E.act(s,{type:'enter',dungeon:'D01'}));s.items=[];s.enemies=[];s.traps=[];s.player.bag=[];s.player.hp=5;s.player.hunger=10;return s}
function add(s,id,qty=1){const i=G.newItem(s,id,qty);assert(G.add(s.player,i),id);return i}
function target(s,rank=2){const dir=E.grid.DIRS.findIndex((_,d)=>E.Q.ray(s,d).length>=1);const pos=E.Q.ray(s,dir)[0];const e=E.spawn(s,pos);E.K.stats(s,e,E.get('M01-'+rank));s.player.hp=s.player.maxHP;E.S.apply(s,e,'bind',10);assert(E.valid(s),'target fixture');return {e,dir}}
function run(id,fn){try{fn();checks.push({id,pass:true})}catch(e){checks.push({id,pass:false,error:String(e.stack)})}}
for(const d of E.master.items)run(d.id,()=>{
 let s=fresh(),P=s.player,i=add(s,d.id),a={type:'use',uid:i.uid};
 const op=d.effects[0].op;
 if(d.category==='material'){assert(E.act(s,{type:'returnHub'})===false);s.phase='returned';assert(E.act(s,{type:'returnHub'}));if(op==='devour'){const val=d.effects[0].value,b=P.growth[val];assert(E.act(s,{type:'devour',items:[{uid:i.uid,qty:1}]}));assert(P.growth[val]>b)}else{const base=add(s,'W02');assert(E.act(s,{type:'attribute',uid:base.uid,material:i.uid}));assert.equal(base.attribute,d.effects[0].value)}}
 else if(d.category==='staff'||d.category==='throw'){const {e,dir}=target(s);a={type:d.category==='staff'?'cast':'throw',uid:i.uid,dir};const before=e.hp;assert(E.act(s,a));assert(!P.bag.includes(i));if(d.category==='staff'&&d.effects.some(x=>x.op==='damage'))assert(e.hp<before||!s.enemies.includes(e))}
 else if(d.id==='PO12'){const {e,dir}=target(s);assert(E.act(s,{type:'potUse',uid:i.uid,dir}));assert.equal(i.captured[0],e.id);s.player.statuses={};assert(E.act(s,{type:'potRelease',uid:i.uid,index:0,dir}));assert(!P.bag.includes(i))}
 else {
  if(['merge','mark','remove_mark','bless','curse_item','change_item','send_warehouse'].includes(op)){
    if(op==='merge'){const b=add(s,'W02'),m=add(s,'W03');a.target=b.uid;a.material=m.uid}
    else if(op==='mark'){a.target=add(s,'S02').uid}
    else if(op==='remove_mark'){const b=add(s,'W19');assert(b.marks.length);a.target=b.uid;a.mark=b.marks[0]}
    else {a.target=add(s,'FO01').uid}
  }
  if(op==='room_status'||op==='room_damage')target(s);
  if(op==='uncurse')P.equipment.weapon.cursed=true;
  assert(E.act(s,a),JSON.stringify(a));
  assert(!P.bag.includes(i),'not consumed');
  if(op==='uncurse')assert(!P.equipment.weapon.cursed);
  if(op==='stairs_reveal')assert(s.stairsRevealed);
  if(op==='stairs_warp')assert.deepEqual([P.x,P.y],[s.map.stairs.x,s.map.stairs.y]);
  if(op==='floor_jump')assert.equal(s.floor,d.effects[0].value==='last'?10:Math.min(10,1+d.effects[0].value));
  if(op==='return')assert.equal(s.phase,'returned');
  if(op==='heal'||op==='heal_full'||op==='heal_player')assert(P.hp>5);
  if(op==='hunger'||op==='hunger_full')assert(P.hunger>10);
  if(op==='send_warehouse')assert(s.warehouse.some(j=>j.uid===a.target));
 }
 assert(E.valid(s),'invalid state '+s.phase);
});
for(const m of E.master.monsters)run('MEAT:'+m.id,()=>{const s=fresh();const i=add(s,'MEAT:'+m.id);assert(E.act(s,{type:'use',uid:i.uid}));assert.equal(s.player.form.monsterId,m.id);assert(!s.player.bag.includes(i));assert(E.valid(s))});
console.log(JSON.stringify(checks,null,2));console.error('PASS',checks.filter(x=>x.pass).length,'/',checks.length);if(checks.some(x=>!x.pass))process.exitCode=1;
