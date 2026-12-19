// Original P1a stair-directed bot: uses public actions, map oracle, only picks items on route; not human play.
const assert=require('node:assert/strict'),path=require('node:path'),root=path.resolve(process.argv[2]||path.join(__dirname,'..')),D=require(root+'/js/engine'),E=D.init(require(root+'/capybara_master_v0.1.json')),G=E.G;
Date.now=()=>1700000000000;
for(const mode of ['EASY','NORMAL','HARD']){
let clears=0,deaths=0,returns=0,blocked=0,stalled=0;
for(let seed=1;seed<=30;seed++){
 let g=E.create(seed);g.difficulty=mode;assert(E.act(g,{type:'enter'}));let n=0;
 while(g.phase==='playing'&&n++<3500){
  const P=g.player,m=g.map;
  const adjacent=g.enemies.find(e=>D.dist(e,P)===1&&D.step(m,P.x,P.y,e.x-P.x,e.y-P.y));
  const healing=P.bag.find(i=>!i.cursed&&E.get(i.id).effects?.every(e=>e.op==='heal'&&e.value<=100));
  const food=P.bag.find(i=>!i.cursed&&E.get(i.id).effects?.every(e=>e.op==='hunger'&&e.value<=100));
  const better=P.bag.find(i=>!i.cursed&&!P.equipment[G.type(i.id)]?.cursed&&['weapon','shield'].includes(G.type(i.id))&&G.power(i)>G.power(P.equipment[G.type(i.id)]));
  const ring=P.bag.find(i=>!i.cursed&&G.type(i.id)==='accessory'&&(!P.equipment.ring1||!P.equipment.ring2));
  const item=g.items.find(i=>i.x===P.x&&i.y===P.y);
  let a;
  if(P.hp<=P.maxHP*.5&&healing)a={type:'use',uid:healing.uid};
  else if(P.hunger<40&&food)a={type:'use',uid:food.uid};
  else if(adjacent)a={type:'move',dir:D.DIRS.findIndex(([x,y])=>x===adjacent.x-P.x&&y===adjacent.y-P.y)};
  else if(better)a={type:'equip',uid:better.uid,slot:G.type(better.id)};
  else if(ring)a={type:'equip',uid:ring.uid,slot:P.equipment.ring1?'ring2':'ring1'};
  else if(item&&G.count(P)<20)a={type:'pickup'};
  else if(P.x===m.stairs.x&&P.y===m.stairs.y)a={type:'stairs'};
  else {const prev=D.reachable(m,P),start=D.idx(m,P.x,P.y);let target=D.idx(m,m.stairs.x,m.stairs.y);while(prev.get(target)!==start)target=prev.get(target);a={type:'move',dir:D.DIRS.findIndex(([x,y])=>P.x+x===target%m.width&&P.y+y===Math.floor(target/m.width))}}
  if(!E.act(g,a)){blocked++;if(g.shopDebt.length){if(!E.act(g,{type:'shopPay'}))for(const debt of g.shopDebt.slice())E.act(g,{type:'shopReturn',uid:debt.uid})}else E.act(g,{type:'wait'});}assert(E.valid(g),JSON.stringify({seed,n,a,phase:g.phase}));
 }
 if(g.phase==='playing'){stalled++;continue}if(g.phase==='cleared')clears++;else if(g.phase==='dead')deaths++;else returns++;
 assert(E.act(g,{type:'returnHub'}));assert(E.valid(g));
}
console.log(JSON.stringify({mode,clears,deaths,returns,blocked,stalled}));

}
