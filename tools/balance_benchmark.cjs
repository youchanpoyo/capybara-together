// Reproducible benchmark: generated floor population + isolated normal attack distributions.
// Usage: node tools/balance_benchmark.cjs [project directory]
const path=require('node:path'),root=path.resolve(process.argv[2]||path.join(__dirname,'..')),D=require(root+'/js/engine.js'),m=require(root+'/capybara_master_v0.1.json'),E=D.init(m),G=E.G;
Date.now=()=>1700000000000;
const mean=(n,d)=>+(n/d).toFixed(3),rarity=id=>['R','E','L','M'].includes(E.get(id)?.rarity);
function unlocked(seed,id,mode){const s=E.create(seed);for(const d of m.dungeons.filter(E.finite)){s.dungeonRecords[d.id]={clears:1,maxFloor:d.floors};s.clears++}s.difficulty=mode;E.enter(s,id);return s}
const rows=[];
for(const id of ['D01','D02','D03','D04','D05','D06','D07','D08','D09','D10','D11'])for(const mode of ['EASY','NORMAL','HARD']){
 const dungeon=E.definitions.get(id),end=dungeon.floors||99;
 for(const floor of [...new Set([1,Math.ceil(end/2),end])]){
  let count=0,items=0,stock=0,hp=0,atk=0,def=0,food=0,heal=0,gear=0,rare=0,one=0,hit=0,turns=0;
  for(let seed=1;seed<=60;seed++){
   const s=unlocked(seed,id,mode);s.floor=floor;E.generate(s);
   // Standardized fixed loadout and level, not an assumed actual player build.
   const P=s.player;P.level=id==='D01'?(floor===1?1:floor===3?3:5):Math.max(1,Math.round(1+floor/3));P.equipment.weapon=G.newItem(s,'W01');P.equipment.shield=G.newItem(s,'S02');
   items+=s.items.length;stock+=E.Shop.stock(s).length;
   for(const i of s.items){if(G.type(i.id)==='food')food++;if(G.type(i.id)==='medicine')heal++;if(G.gear(i.id)){gear++;if(rarity(i.id))rare++}}
   for(const e of s.enemies){count++;hp+=e.hp;atk+=e.attack;def+=e.defense;let left=e.hp,n=0;while(left>0&&n<200){const r=E.damage(s,E.playerAttack(P),e.defense,true);if(n===0){hit++;if(r.amount>=left)one++}left-=r.amount;n++}turns+=n}
  }
  rows.push({id,mode,floor,items:mean(items,60),shopStock:mean(stock,60),enemies:mean(count,60),enemyHP:mean(hp,count),enemyAttack:mean(atk,count),enemyDefense:mean(def,count),food:mean(food,60),medicine:mean(heal,60),gear:mean(gear,60),rareShare:gear?mean(rare,gear):0,oneActionKill:mean(one,hit),attacksToKill:mean(turns,count)});
 }
}
console.log(JSON.stringify(rows,null,2));
