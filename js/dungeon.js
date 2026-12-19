/* dungeon: independent module, explicit dependencies. */
(function(root){
"use strict";
function init(ctx){
const {master,c,d,p,mc,G,diff,basicItems,say,uid,get,S,T}=ctx;
const {DIRS,idx,inside,cell,step,dist,random,int,pick,shuffle,reachable,mapGen}=ctx.grid;
 function visibility(s){
  T.revealEquipped(s);const m=s.map,P=s.player,r=m.roomIds[idx(m,P.x,P.y)],v=Array(m.tiles.length).fill(false),blind=S.has(P,"blind"),sealed=S.has(P,"seal");
  const mark=(x,y)=>{if(inside(m,x,y))v[idx(m,x,y)]=true};
  // A room stays entirely readable. In a corridor, sight travels in straight rays;
  // a corner cannot reveal a floor behind a wall. Nearby opaque walls remain visible.
  if(r>=0&&!blind){const R=m.rooms[r];for(let y=R.y-1;y<=R.y+R.h;y++)for(let x=R.x-1;x<=R.x+R.w;x++)mark(x,y)}
  // Adjacent diagonal tiles are legally enterable and attackable under the
  // project's corner-cutting rule. Preserve this immediate awareness so an enemy
  // cannot attack from a legally adjacent cell without being seen.
  for(let y=P.y-1;y<=P.y+1;y++)for(let x=P.x-1;x<=P.x+1;x++)mark(x,y);
  const n=blind||r>=0?1:Math.min(6,3+(sealed?0:Math.max(0,Math.floor(G.sum(P,"corridor_vision")))));
  for(const [dx,dy] of DIRS){
   let x=P.x,y=P.y;
   for(let i=0;i<n;i++){
    const nx=x+dx,ny=y+dy;if(!inside(m,nx,ny))break;
    if(dx&&dy&&(!cell(m,x+dx,y)||!cell(m,x,y+dy))){if(!cell(m,nx,ny))mark(nx,ny);break}
    mark(nx,ny);if(!cell(m,nx,ny))break;
    // Illuminate side walls along an observed corridor, never open tiles around the bend.
    if(r<0&&!blind)for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(inside(m,nx+a,ny+b)&&Math.max(Math.abs(nx+a-P.x),Math.abs(ny+b-P.y))<=n&&m.tiles[idx(m,nx+a,ny+b)]===0)mark(nx+a,ny+b);
    x=nx;y=ny
   }
  }
  for(let i=0;i<v.length;i++)if(v[i])m.seen[i]=true;
  return v;
 }
 function isVisible(s,e,v=null){if(e.invisible===true||get(e.id)?.invisible===true)return false;return (!S.has(s.player,"seal")&&!S.has(s.player,"blind")&&G.has(s.player,"reveal_enemies"))||(v||visibility(s))[idx(s.map,e.x,e.y)]}
 function emptyCells(s,excludeRoom=false){
  const m=s.map;return m.tiles.flatMap((v,i)=>{let x=i%m.width,y=Math.floor(i/m.width);return v===1&&!ctx.R.safe(s,{x,y})&&m.roomIds[i]>=0&&(!excludeRoom||m.roomIds[i]!==0)&&!(s.player.x===x&&s.player.y===y)&&!(m.stairs.x===x&&m.stairs.y===y)&&!s.enemies.some(e=>e.x===x&&e.y===y)&&!s.items.some(e=>e.x===x&&e.y===y)&&!ctx.Shop.at(s,x,y)?[{x,y}]:[]});
 }
 function spawn(s,spot){
  if(s.enemies.length>=mc.enemy_limit||ctx.R.safe(s,spot))return;
  const d=ctx.definition(s),rank=ctx.rank(s),q=c.imp03;
  const crowPresent=s.enemies.filter(e=>get(e.id)?.family===q.crow_family).length>=q.crow_limit;
  const pool=master.monsters.filter(x=>ctx.enemyAllowed(s,x)&&x.rank===rank&&(!crowPresent||x.family!==q.crow_family));
  if(!pool.length)return;
  const m=pool[weighted(s,pool.map(x=>(d.enemy_families.includes(x.family)?q.normal_preferred_weight:1)*(x.family===q.crow_family?q.crow_weight:1)*(s.dungeon==="D01"&&s.floor===1&&(x.family>=25||["summon","explode","warp","sleep","seal","fear"].includes(x.ai))?q.d01_early_danger_weight:1)))];
  const e={...spot,uid:uid(s)};ctx.K.stats(s,e,m);S.initActor(e);e.alertUntil=0;ctx.K.initEnemy(e);s.enemies.push(e);return e;
 }
 function spawnLimit(s){return Math.min(mc.enemy_limit,Math.max(12,Math.floor(s.map.tiles.filter(v=>v===1).length/c.imp03.spawn_tiles_per_enemy)))}
 function initialEnemies(s,spots){
  const q=c.imp03,rooms=s.map.rooms,groups=rooms.map((r,i)=>({i,spots:spots.filter(z=>s.map.roomIds[idx(s.map,z.x,z.y)]===i),max:Math.min(q.room_max,Math.max(2,Math.round(r.w*r.h/q.room_area_per_enemy))),count:0})).filter(g=>g.i!==0&&g.spots.length);
  if(!groups.length)return;
  const original=Math.max(1,Math.round(int(s,...mc.enemies)*diff(s).enemy_count*(s.dungeon==="D05"?c.balance05.d05[s.difficulty].enemy_count:1)*(ctx.earlyNoCarry(s)?c.balance.no_carry_early.count:1)*(ctx.noCarry(ctx.definition(s))&&s.floor<=c.balance05.supply.no_carry_intro.floors?c.balance05.supply.no_carry_intro.enemy_count:1)));
  let target=Math.min(spawnLimit(s),Math.max(groups.length*2,Math.round(original*q.initial_multiplier)));
  // Round-robin across rooms avoids putting the entire floor's budget in one room.
  while(target>0){const available=shuffle(s,groups.filter(g=>g.count<g.max&&g.spots.length));if(!available.length)break;for(const g of available){if(target<=0)break;const e=spawn(s,g.spots.pop());if(e){g.count++;target--}}}
 }
 function generate(s){
  s.stairsRevealed=false;s.map=mapGen(s,mc);ctx.Z.decorate(s);s.player.x=s.map.start.x;s.player.y=s.map.start.y;s.floorTurn=0;s.repopTurn=0;s.enemies=[];s.items=[];s.traps=[];s.sanctuary=[];ctx.F.clear(s);ctx.Shop.generate(s);
  // No enemy in the starting room, and never on stairs/player at generation.
  let spots=shuffle(s,emptyCells(s,true));
  if(s.phase==="playing"&&s.dungeon!=="D00")initialEnemies(s,spots);
  spots=shuffle(s,emptyCells(s));
  let n=Math.round(int(s,...mc.items)*diff(s).other_items);
  if(ctx.noCarry(ctx.definition(s))&&s.floor===1){for(const id of ["W01","S02"]){const k=spots.findIndex(z=>s.map.roomIds[idx(s.map,z.x,z.y)]===0);if(k<0||n<=0)break;const spot=spots.splice(k,1)[0];const item=ctx.I.unknown(s,G.newItem(s,id));item.cursed=false;item.blessed=false;ctx.I.reveal(s,item,false);s.items.push({...item,...spot});n--}}
  if(s.dungeon!=="D00"&&s.phase==="playing")supply(s,spots);
  else for(;n>0&&spots.length;n--)s.items.push({...drop(s),...spots.pop()});
  if(s.phase==="playing"&&s.dungeon!=="D00"){const goldCells=shuffle(s,emptyCells(s));for(let k=0;k<2&&goldCells.length;k++)s.items.push({...G.newItem(s,"GOLD",Math.round(int(s,100,300)*({"D01":1,"D02":1.5,"D03":2,"D04":3,"D05":4}[s.dungeon]||1))),...goldCells.pop()})}
  T.generate(s);ctx.Shop.issue(s);visibility(s);if(s.phase==="playing")s.dungeonRecords[s.dungeon].maxFloor=Math.max(s.floor,s.dungeonRecords[s.dungeon].maxFloor);say(s,ctx.definition(s).name+" "+s.floor+"F");
 }
 function weighted(s,weights){let r=random(s)*weights.reduce((a,b)=>a+b,0);for(let i=0;i<weights.length;i++){r-=weights[i];if(r<0)return i}return weights.length-1}
 function gearDrop(s,t,weights,lo,hi,military=false){const rar=Object.keys(c.rarities),pool=master[t==="weapon"?"weapons":"shields"];let j=weighted(s,weights.map((w,k)=>k>=2?w*diff(s).rare_rate:w)),options=[];while(j>=0&&!options.length){options=pool.filter(x=>x.rarity===rar[j]);j--}const id=pick(s,options.length?options:pool).id;let i=G.newItem(s,id);i.plus=int(s,lo,hi);if(military)i.militaryLoot=true;else {i=ctx.I.unknown(s,i);if(!ctx.unidentified(s,id)||c.balance05.supply.known_gear.includes(s.dungeon)||ctx.noCarry(ctx.definition(s))&&s.floor<=c.balance05.supply.no_carry_intro.floors)ctx.I.reveal(s,i,false);i=ctx.Records.recovery(s,i)}return i}
 const itemWeight=id=>["PO14","PO15"].includes(id)?.42:["SC05","PO04"].includes(id)?1.2:["SC06","PO05"].includes(id)?.7:["SC01","PO02"].includes(id)?2:["SC02","PO01"].includes(id)?1.3:1;
 function ordinary(s,cat,exclude=[]){let pool=cat==="accessory"?master.accessories:master.items.filter(i=>i.category===cat&&!exclude.includes(i.id));if(cat==="scroll")pool=pool.filter(i=>ctx.R.canUse(i.id));if(cat==="pot")pool=pool.filter(i=>ctx.R.canUse(i.id)||i.id==="PO12");if(cat==="food"||cat==="medicine")pool=pool.filter(i=>basicItems.some(x=>x.id===i.id));if(!pool.length)return null;const weights=pool.map(x=>itemWeight(x.id));let i=ctx.I.unknown(s,G.newItem(s,pool[weighted(s,weights)].id,cat==="staff"?int(s,1,3):1));if(!ctx.unidentified(s,i.id))ctx.I.reveal(s,i,false);return i}
 function supply(s,spots){const q=c.balance04.floor_supply,mi=c.balance04.military,co=c.balance04.commerce,id=s.dungeon;const put=i=>{if(i&&spots.length)s.items.push({...i,...spots.pop()})};let band=id==="D06"||id==="D11"?["D01","D02","D03","D04","D05"][Math.min(4,Math.floor(ctx.depth(s)*5))]:id==="D10"?"D05":id==="D07"?"D02":id;
  if(id==="D08"){if(s.floor===1&&c.balance05.supply.military_first_room)spots.sort((a,b)=>Number(s.map.roomIds[a.y*s.map.width+a.x]===0)-Number(s.map.roomIds[b.y*s.map.width+b.x]===0));let b=mi.rarity_bands.find(x=>s.floor>=x[0]&&s.floor<=x[1]),weights=b[2];for(const [t,n] of [["weapon",1],["shield",1],["weapon",mi.gear_bundles.W_bundles-1],["shield",mi.gear_bundles.S_bundles-1]])for(let k=0;k<n&&spots.length;k++){const group=Array.from({length:mi.gear_bundles.draws_per_bundle},()=>gearDrop(s,t,weights,1,1,true));const first=group.shift();first.bundle=group;put(first)}
   if(s.floor===1||random(s)<mi.food_roll)put(G.newItem(s,pick(s,["FO04","FO05","FO07"])));if(s.floor===1||random(s)<mi.healing_roll)put(G.newItem(s,"ME02"));for(let j=0;j<2;j++)if(random(s)<mi.stone_roll_two_independent)put(G.newItem(s,pick(s,master.items.filter(i=>i.effects?.some(e=>e.op==="attribute"))).id));return}
  let idx=["D01","D02","D03","D04","D05"].indexOf(band),weights=band==="D01"?c.imp03.d01_gear_weights:q.rank_weights[band],range=q.initial_plus[band],counts=q.gear_counts[band];
  if(id==="D09"){idx=2;weights=q.rank_weights.D03;range=q.initial_plus.D03;counts={W:2,S:1}}
  if(!counts){for(let k=0;k<6&&spots.length;k++)put(drop(s));return}
  if(id==="D05"&&s.floor<=40){counts={W:s.floor<=30?0:2,S:s.floor<=30?0:2};range=[0,1];weights=mi.rarity_bands[0][2]}
  for(const [t,n] of [["weapon",counts.W],["shield",counts.S]])for(let k=0;k<Math.round(n*diff(s).other_items)&&spots.length;k++){
   // One existing roll of either kind is accessible before leaving the first safe room.
   if(id==="D01"&&s.floor===1&&k===0){const i=spots.findIndex(z=>s.map.roomIds[z.y*s.map.width+z.x]===0);if(i>=0)spots.push(...spots.splice(i,1))}
   put(gearDrop(s,t,weights,...range));
  }
  const tact=c.balance05.d05[s.difficulty],foodRate=id==="D05"?tact.food:id==="D07"?.55:q.food_roll[idx];if(ctx.noCarry(ctx.definition(s))&&s.floor<=5||random(s)<foodRate)put(G.newItem(s,pick(s,c.balance05.supply.food_ids)));if(ctx.noCarry(ctx.definition(s))&&s.floor<=5||random(s)<(id==="D05"?tact.heal:q.medicine_healing_roll[idx]))put(G.newItem(s,id==="D05"?pick(s,["ME03","ME03","ME04"]):id==="D04"||ctx.noCarry(ctx.definition(s))&&s.floor>=15?pick(s,["ME02","ME03"]):pick(s,["ME01","ME02"])));if((id==="D05"&&random(s)<tact.cure)||(id==="D04"&&random(s)<c.balance05.supply.D04_pressure.cure_roll))put(G.newItem(s,pick(s,c.balance05.supply.status_ids)));if(id==="D05"&&s.floor%10===0)put(G.newItem(s,"ME19"));if(ctx.noCarry(ctx.definition(s))){if(s.floor%5===0)put(G.newItem(s,"SC02"));if(s.floor%7===0)put(G.newItem(s,"SC03"));}
  for(let j=0;j<2;j++){if(random(s)<q.stone_roll_two_independent[idx]){const pool=master.items.filter(i=>i.effects?.some(e=>e.op==="attribute"&&c.attributes[e.value].min_floor<=s.floor));if(pool.length)put(G.newItem(s,pick(s,pool).id))}if(random(s)<q.scroll_roll_two_independent[idx])put(G.newItem(s,"SC08"))}
  const cats=["food","medicine","scroll","staff","throw","pot","material"];if(random(s)<.6)put(ordinary(s,"accessory"));for(let k=0;k<3;k++){const t=cats[weighted(s,[25,20,20,10,10,5,10])];put(ordinary(s,t,["SC08","PO03","MT01","MT02","MT03","MT04","MT05","MT06","MT07"]))}
 }
 function fullShopDrop(s){if(random(s)<.5){const r=Object.keys(c.rarities)[weighted(s,[40,28,16,9,5,2])],pool=[...master.weapons,...master.shields,...master.accessories,...master.evolutions].filter(i=>i.rarity===r);return G.newItem(s,pick(s,pool).id)}return G.newItem(s,pick(s,G.shopIds.filter(id=>!G.gear(id))))}
 function commercialDrop(s){const co=c.balance04.commerce,keys=Object.keys(co.offer_weights),kind=keys[weighted(s,Object.values(co.offer_weights))];let i;switch(kind){case "stone_common":i=G.newItem(s,pick(s,["MT01","MT02","MT03","MT04","MT05"]));break;case "stone_rare":i=G.newItem(s,pick(s,["MT06","MT07"]));break;case "merge_scroll":i=G.newItem(s,"SC08");break;case "merge_pot":i=G.newItem(s,"PO03");break;case "rare_ring":i=G.newItem(s,pick(s,master.accessories.filter(x=>["E","L","M"].includes(x.rarity))).id);break;case "other_scroll":i=ordinary(s,"scroll",["SC08"]);break;case "food_med":i=ordinary(s,random(s)<.5?"food":"medicine");break;default:i=gearDrop(s,random(s)<.5?"weapon":"shield",c.balance04.floor_supply.rank_weights.D03,0,15)}
  i.commercePrice=co.price_bands[kind];i.identified=true;i.alias=null;i.cursed=false;i.blessed=false;return i
 }
 function drop(s,allowRecovery=true){
  if(s.dungeon==="D08")return ordinary(s,random(s)<.5?"food":"medicine");let r=random(s)*100,i=0,weights=ctx.dropWeights(s);for(;i<weights.length-1;i++){r-=weights[i];if(r<0)break}
  let category=master.drop_tables.categories[i];if(s.dungeon==="D05"&&s.floor<=30&&["weapon","shield"].includes(category))category="medicine";let pool;
  if(["weapon","shield","accessory"].includes(category)){
   pool=master[category==="accessory"?"accessories":category+"s"];
   const rarity=Object.keys(c.rarities),depth=ctx.depth(s)<.4?0:ctx.depth(s)<.8?1:2;const weights=c.rarity_weights[depth].map((w,i)=>i>=2?w*diff(s).rare_rate:w);let roll=random(s)*weights.reduce((a,b)=>a+b,0),j=0;for(;j<5;j++){roll-=weights[j];if(roll<0)break}
   let found=[];while(j>=0&&!found.length){found=pool.filter(x=>x.rarity===rarity[j]);j--}pool=found.length?found:pool
  }else if(category==="material")pool=master.items.filter(x=>x.category==="material"&&(!x.effects.some(e=>e.op==="attribute")||c.attributes[x.effects[0].value].min_floor<=s.floor));
  else if(category==="scroll")pool=ctx.R.supported.filter(i=>i.category==="scroll");else if(category==="pot")pool=master.items.filter(i=>i.category==="pot");else if(category==="staff"||category==="throw")pool=master.items.filter(x=>x.category===category);else pool=basicItems.filter(x=>x.category===category);
  if(!pool.length)pool=basicItems;const id=pool[weighted(s,pool.map(x=>itemWeight(x.id)))].id;const item=ctx.I.unknown(s,G.newItem(s,id,G.type(id)==="staff"?int(s,1,3):["MT08","MT09","MT10"].includes(id)?p.material_quantity_multiplier:1));if(!ctx.unidentified(s,id))ctx.I.reveal(s,item,false);return allowRecovery?ctx.Records.recovery(s,item):item
 }
 function path(s,x,y){
  if(!cell(s.map,x,y)||!s.map.seen[idx(s.map,x,y)])return [];
  const blocked=new Set([...s.enemies,...s.traps.filter(t=>t.revealed)].map(e=>idx(s.map,e.x,e.y))),start=idx(s.map,s.player.x,s.player.y),target=idx(s.map,x,y),prev=reachable(s.map,s.player,blocked,s.map.seen);
  if(!prev.has(target))return [];let path=[],i=target;while(i!==start){const j=prev.get(i);path.unshift(DIRS.findIndex(([dx,dy])=>dx===i%s.map.width-j%s.map.width&&dy===Math.floor(i/s.map.width)-Math.floor(j/s.map.width)));i=j}return path;
 }

return {visibility,isVisible,emptyCells,spawn,spawnLimit,generate,drop,path,gearDrop,commercialDrop,fullShopDrop};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyDungeon=init;
})(globalThis);
