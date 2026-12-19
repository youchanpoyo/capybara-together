/* Data-driven P1 equipment and hub economy. */
(function(root){
"use strict";
function init(master,get,grid){
 const c=master.config,E=c.economy;
 const type=id=>{let x=get(id);if(!x)return null;let base=x.source||id;return /^W\d/.test(base)?"weapon":/^S\d/.test(base)?"shield":/^A\d/.test(base)?"accessory":x.category||null};
 const gear=id=>["weapon","shield","accessory"].includes(type(id));
 const marks=id=>get(id)?.marks?.slice()||[];
 const potInit=(s,id,legacy=false)=>({potCapacity:get(id).effects.find(e=>e.op==="capacity")?.value||(legacy?get(id).capacity[0]:grid.int(s,...get(id).capacity)),potSpent:0,contents:[],captured:[]});
 const records=list=>list.flatMap(i=>[i,...(type(i.id)==="pot"?i.contents:[]),...(Array.isArray(i.bundle)?i.bundle:[])]);
 const training={
 W01:{name:"木のぼう",description:"おさんぽ用の武器。攻撃ボタンで近くの練習相手を攻撃する。"},
 W02:{name:"丈夫な木のぼう",description:"木のぼうより強い練習用武器。装備して攻撃しよう。"},
 S02:{name:"木の盾",description:"おさんぽ用の盾。敵の攻撃から身を守る。"},
 FO04:{name:"おさんぽおにぎり",description:"満腹度が50回復する。持ち物から食べよう。"},
 ME01:{name:"げんきの薬草",description:"HPが25回復する。持ち物から使おう。"},
 SC01:{name:"識別練習の巻物",description:"未識別の道具を1つ選び、正体を明らかにする。"},
 SC08:{name:"合成練習の巻物",description:"同じ種類の装備を2つ選び、素材の強化値や印をベースに引き継ぐ。素材はなくなる。"}
 };
 const practice=i=>i&&i.trainingId==="TU-"+i.id?training[i.id]:null;
 const tag=i=>{if(training[i.id])i.trainingId="TU-"+i.id;return i};
 const newItem=(s,id,qty=1)=>({uid:s.nextId++,id,...(s.dungeon==="D00"&&training[id]?{trainingId:"TU-"+id}:{}),qty,plus:0,marks:marks(id),attribute:get(id).source?get(id).attribute:null,cursed:false,blessed:false,identified:true,alias:null,...(type(id)==="staff"?{charges:grid.int(s,...get(id).charges)}:type(id)==="pot"?potInit(s,id):{})});
 const categories=["weapon","shield","accessory","food","ranged","scroll","special"];
 const group=id=>{const t=type(id);return ["food","medicine","meat"].includes(t)||["MT08","MT09","MT10"].includes(id)?"food":["staff","throw"].includes(t)?"ranged":["pot","material"].includes(t)?"special":t};
 const slots=t=>["weapon","shield","accessory"].includes(t)?20:15;
 const count=(P,t)=>[...P.bag,...Object.values(P.equipment).filter(Boolean)].filter(i=>!t||(categories.includes(t)?group(i.id):type(i.id))===t).length;
 const room=(P,i)=>count(P,group(i.id))<slots(group(i.id));
 const bagValid=P=>categories.every(t=>count(P,t)<=slots(t));

 const stage=i=>get(i?.id)?.source?2:i?.attribute?1:0;
 const cap=i=>type(i?.id)==="accessory"?0:[99,198,297][stage(i)];
 const gain=(base,material,scroll=false)=>scroll||stage(base)===0?Math.max(1,material.plus):1;
 const mergedPlus=(base,material,scroll=false)=>Math.min(cap(base),base.plus+gain(base,material,scroll));
 const deathRule=s=>s.dungeon==="D00"?"CASUAL":s.difficulty==="EASY"?(["NO_LOSS","CASUAL"].includes(s.deathRule)?s.deathRule:c.balance04.no_loss_easy?"NO_LOSS":"CASUAL"):"CLASSIC";
 const occupied=P=>Object.values(P.equipment).filter(Boolean);
 const name=i=>i.id==="GOLD"?i.qty+" G":i.bundle?(type(i.id)==="weapon"?"武器":"盾")+"の戦利品（"+(i.bundle.length+1)+"個）":i.identified===false?i.alias+(i.qty>1?" ×"+i.qty:""):(practice(i)?.name||get(i.id).name)+(i.attribute&&!get(i.id).source?"（"+c.attributes[i.attribute].name+"）":"")+(i.plus?" +"+i.plus:"")+(i.qty>1?" ×"+i.qty:"")+(i.id==="PO12"&&i.captured.length?" ［吸収済］":"")+(i.cursed?" ［呪］":i.blessed?" ［祝］":"");
 const price=i=>{const d=get(i.id);if(!gear(i.id))return d.price;const attr=i.attribute||d.attribute,stone=attr&&master.items.find(j=>j.effects?.some(e=>e.op==="attribute"&&e.value===attr));return c.rarities[get(d.source||i.id).rarity].price+(stone?stone.price:0)};
 const sortBag=P=>P.bag.sort((a,b)=>categories.indexOf(group(a.id))-categories.indexOf(group(b.id))||(["weapon","shield"].includes(type(a.id))&&type(a.id)===type(b.id)?power(b)-power(a):0)||a.id.localeCompare(b.id)||b.plus-a.plus||a.uid-b.uid);
 const mergeEligible=(base,mat)=>!!(base&&mat&&base.uid!==mat.uid&&base.identified&&mat.identified&&!base.cursed&&!mat.cursed&&!base.militaryLoan&&!mat.militaryLoan&&!base.shopUnpaid&&!mat.shopUnpaid&&!base.locked&&!mat.locked&&["weapon","shield"].includes(type(base.id))&&type(base.id)===type(mat.id)&&base.plus<cap(base));
 function autoMerge(P,i,paid=false){if(P.autoMerge===false||!["weapon","shield"].includes(type(i.id))||i.trainingId||i.recoveryId||i.militaryLoot||i.stolenGoods||(!paid&&(i.commercePrice!=null||i.legacyUnitPrice!=null)))return null;const base=all(P).filter(b=>mergeEligible(b,i)&&!b.trainingId&&!b.recoveryId&&!b.militaryLoot&&!b.stolenGoods&&b.commercePrice===i.commercePrice&&b.legacyUnitPrice===i.legacyUnitPrice&&b.id===i.id&&b.attribute===i.attribute&&b.blessed===i.blessed&&JSON.stringify(b.marks.slice().sort())===JSON.stringify(i.marks.slice().sort())&&b.plus+gain(b,i)<=cap(b)).sort((a,b)=>Number(occupied(P).includes(b))-Number(occupied(P).includes(a))||b.plus-a.plus||a.uid-b.uid)[0];if(!base)return null;base.plus=mergedPlus(base,i);return base}

 const saleValue=i=>Math.floor(Math.min(price(i),i.commercePrice??Infinity,i.legacyUnitPrice??Infinity)*E.sell_fraction)*i.qty;
 const capacity=i=>gear(i.id)?c.rarities[get(i.id).rarity].slots:0;
 const power=i=>{if(!i)return 0;const d=get(i.id),k=type(i.id);if(!d)return 0;if(practice(i))return d.base+(i.plus||0);if(!["weapon","shield"].includes(k))return d.base||0;const source=get(d.source||i.id),q=c.balance04.growth.weapon_q[source.rarity]*(k==="shield"?.8:1),a=stage(i);return source.base+q*([0,45,90][a]+[3,1.6,1][a]*(i.plus||0))};
 const effects=i=>{
  if(!i)return [];let def=get(i.id),t=type(i.id),prefix=t==="weapon"?"W":t==="shield"?"S":null;
  return [...(def.effects||[]),...i.marks.flatMap(m=>get(prefix+":"+m)?.effects||[]),...(i.attribute&&!def.source?(c.attributes[i.attribute][t]||[]):[])];
 };
 const active=P=>occupied(P).flatMap(effects);
 const mult=(P,op)=>active(P).filter(e=>e.op===op&&typeof e.value==="number").reduce((n,e)=>n*e.value,1);
 const sum=(P,op)=>active(P).filter(e=>e.op===op&&typeof e.value==="number").reduce((n,e)=>n+e.value,0);
 const has=(P,op)=>active(P).some(e=>e.op===op&&e.value);
 function add(P,i){ // No partial pickup, preserving stable item identifiers.
  if(i.bundle||i.id==="GOLD")return false;let cap=get(i.id).stack_max||1;
  const stack=P.bag.find(j=>!j.shopUnpaid&&!i.shopUnpaid&&j.id===i.id&&j.trainingId===i.trainingId&&j.identified===i.identified&&j.alias===i.alias&&j.cursed===i.cursed&&j.blessed===i.blessed&&j.militaryLoot===i.militaryLoot&&j.stolenGoods===i.stolenGoods&&j.commercePrice===i.commercePrice&&j.legacyUnitPrice===i.legacyUnitPrice&&!j.locked&&!i.locked&&j.recoveryId===undefined&&i.recoveryId===undefined&&cap>1&&j.qty+i.qty<=cap&&!gear(j.id));
  if(stack){stack.qty+=i.qty;return true}
  if(!room(P,i))return false;P.bag.push(i);return true
 }
 function equip(P,uid,slot){
  const at=P.bag.findIndex(i=>i.uid===uid);if(at<0)return false;const i=P.bag[at],t=type(i.id);
  const compatible=t==="accessory"?["ring1","ring2"]:[t];
  if(!compatible.includes(slot)||!Object.hasOwn(P.equipment,slot)||P.equipment[slot]?.cursed)return false;
  P.bag.splice(at,1);if(P.equipment[slot])P.bag.push(P.equipment[slot]);P.equipment[slot]=i;i.identified=true;i.alias=null;return true
 }
 function unequip(P,slot){if(!Object.hasOwn(P.equipment,slot)||!P.equipment[slot]||P.equipment[slot].cursed)return false;P.bag.push(P.equipment[slot]);P.equipment[slot]=null;return true}
 const all=P=>[...P.bag,...occupied(P)];
 function take(P,uid,n=1){let i=P.bag.findIndex(x=>x.uid===uid);if(i<0||P.bag[i].qty<n)return false;P.bag[i].qty-=n;if(!P.bag[i].qty)P.bag.splice(i,1);return true}
 function merge(P,a){const base=all(P).find(i=>i.uid===a.uid),mat=P.bag.find(i=>i.uid===a.material);if(!mergeEligible(base,mat))return false;base.plus=mergedPlus(base,mat);if(mat.stolenGoods)base.stolenGoods=true;return take(P,mat.uid)}
 function military(s,a){const P=s.player,stock=s.militaryStock;if(!Array.isArray(stock))return false;const hub=s.phase==="hub",field=s.phase==="playing"&&s.dungeon==="D08";if(!hub&&!field||s.shopDebt.length)return false;
  if(a.type==="stockReturn"){if(!field)return false;const i=P.bag.find(i=>i.uid===a.uid&&i.militaryLoot&&!i.militaryLoan&&["weapon","shield"].includes(type(i.id)));if(!i||stock.length>=4000)return false;P.bag=P.bag.filter(x=>x!==i);stock.push(i);return true}
  if(a.type==="stockWithdraw"){const i=stock.find(i=>i.uid===a.uid);if(!i||!add(P,i))return false;s.militaryStock=stock.filter(x=>x!==i);return true}
  if(!hub)return false;
  if(a.type==="stockStone"){const t=a.category,k=a.attribute;if(!["weapon","shield"].includes(t)||!s.militaryStone?.[t]||!Object.hasOwn(c.attributes,k))return false;const id=master.items.find(i=>i.effects?.some(e=>e.op==="attribute"&&e.value===k))?.id;if(!id)return false;const i=newItem(s,id);i.militaryLoot=true;if(!add(P,i)){s.nextId--;return false}s.militaryStone[t]=false;return true}
  if(!Array.isArray(a.uids)||!a.uids.length||a.uids.length>4000||new Set(a.uids).size!==a.uids.length)return false;
  const selected=a.uids.map(uid=>stock.find(i=>i.uid===uid));if(selected.some(i=>!i))return false;
  if(a.type==="stockWarehouse"){if(s.warehouse.length+selected.length>s.warehouseCap)return false;s.warehouse.push(...selected)}
  else if(a.type==="stockMerge"){const base=all(P).find(i=>i.uid===a.uid);if(!base||base.locked||base.cursed||!base.identified||base.militaryLoan||!["weapon","shield"].includes(type(base.id))||selected.some(i=>type(i.id)!==type(base.id)||i.locked||i.cursed||!i.identified)||selected.length>cap(base)-base.plus)return false;base.plus+=selected.length}
  else if(a.type!=="stockDiscard")return false;
  const ids=new Set(a.uids);s.militaryStock=stock.filter(i=>!ids.has(i.uid));return true
 }
 const edible=i=>!!i&&!i.locked&&!i.cursed&&!i.trainingId&&!i.shopUnpaid&&!i.militaryLoan&&!i.militaryLoot&&!i.stolenGoods&&!i.recoveryId&&(gear(i.id)||["MT08","MT09","MT10"].includes(i.id));
 function devour(s,a){if(s.dungeon==="D00"||s.shopDebt.length||!Array.isArray(a.items)||!a.items.length||new Set(a.items.map(x=>x.uid)).size!==a.items.length)return false;
 const P=s.player,g={...(P.growth||{attack:0,defense:0,hp:0})},diff={attack:0,defense:0,hp:0},chosen=[];
 for(const x of a.items){const i=P.bag.find(j=>j.uid===x.uid),n=x.qty;if(!edible(i)||s.history?.registrations.some(r=>r.uid===i.uid)||!Number.isInteger(n)||n<1||n>i.qty)return false;const t=type(i.id),k=i.id==="MT08"||t==="weapon"?"attack":i.id==="MT09"||t==="shield"?"defense":"hp",unit=gear(i.id)?Math.round(10*({C:1,U:2,R:3,E:4,L:6,M:10}[get(i.id).rarity])*[1,1.5,2][stage(i)]+i.plus)*(k==="hp"?5:1):k==="hp"?100:10;diff[k]+=unit*n;chosen.push([i,n,k,unit*n])}
 if(Object.keys(diff).some(k=>g[k]+diff[k]>999999900))return false;for(const k of Object.keys(diff))g[k]+=diff[k];for(const [i,n,k,value] of chosen){const label={attack:"攻撃",defense:"防御",hp:"最大HP"}[k],flavor=i.id==="W48"?"王位継承問題は消化された。":i.id==="MT08"?"鉄分を補給した。":i.id==="MT09"?"装甲を内側に配置した。":i.id==="MT10"?"成分表示は省略された。":type(i.id)==="weapon"?"攻撃手段を内面化した。":type(i.id)==="shield"?"防御機構を内面化した。":"装飾品の新しい用途を発見した。";s.log.push(name({...i,qty:n})+"：捕食 "+label+" +"+value/100+"。"+flavor);take(P,i.uid,n)}P.growth=g;s.log.push("捕食：攻撃 +"+diff.attack/100+" / 防御 +"+diff.defense/100+" / 最大HP +"+diff.hp/100+"。消化器官への照会は見送った。");if(s.log.length>100)s.log.splice(0,s.log.length-100);return true}
 const sellable=i=>!!i&&!i.locked&&!i.militaryLoot&&!i.militaryLoan&&!i.shopUnpaid&&i.identified!==false&&!(type(i.id)==="pot"&&(i.contents.length||i.captured.length));
 function saleBatch(s,items,field=false){
  if(!Array.isArray(items)||!items.length||items.some(x=>!x||typeof x!=="object")||new Set(items.map(x=>x.uid)).size!==items.length)return false;
  const P=s.player,rows=items.map(x=>({i:P.bag.find(j=>j.uid===x.uid),qty:x.qty}));
  if(rows.some(({i,qty})=>!sellable(i)||!Number.isInteger(qty)||qty<1||qty>i.qty||(field&&saleValue({...i,qty})<=0)))return false;
  const value=rows.reduce((n,{i,qty})=>n+saleValue({...i,qty}),0);
  if(!Number.isSafeInteger(value)||s.gold+value>E.bank_max)return false;
  for(const {i,qty} of rows)take(P,i.uid,qty);s.gold+=value;return true
 }
 function mergePreview(base,materials){let plus=base.plus,wasted=0,count=0;for(const i of materials){if(plus>=cap(base))break;const n=plus+gain(base,i);wasted+=Math.max(0,n-cap(base));plus=Math.min(cap(base),n);count++}return {plus,wasted,count,power:Math.round(power({...base,plus}))}}
 function hub(s,a){
  if(s.phase!=="hub")return false;if(a.type.startsWith("stock"))return military(s,a);const P=s.player,find=uid=>all(P).find(i=>i.uid===uid);
  if(a.type==="difficulty"){if(!Object.hasOwn(c.difficulty,a.value))return false;s.difficulty=a.value;s.deathRule=deathRule(s);return true}
  if(a.type==="deathRule"){if(s.difficulty!=="EASY"||!["CASUAL","NO_LOSS"].includes(a.value))return false;s.deathRule=a.value;return true}
  if(a.type==="equip")return equip(P,a.uid,a.slot);
  if(a.type==="unequip")return unequip(P,a.slot);
  if(a.type==="deposit"){let i=P.bag.find(i=>i.uid===a.uid);if(!i||i.militaryLoan||s.warehouse.length>=s.warehouseCap)return false;s.warehouse.push(i);P.bag=P.bag.filter(x=>x.uid!==i.uid);return true}
  if(a.type==="withdraw"){let i=s.warehouse.find(i=>i.uid===a.uid);if(!i||!add(P,i))return false;s.warehouse=s.warehouse.filter(x=>x.uid!==i.uid);return true}
  if(a.type==="bankDeposit"||a.type==="bankWithdraw"){let n=a.amount;if(!Number.isSafeInteger(n)||n<=0)return false;if(a.type==="bankDeposit"){if(n>s.gold||s.bank+n>E.bank_max)return false;s.gold-=n;s.bank+=n}else{if(n>s.bank||s.gold+n>E.bank_max)return false;s.bank-=n;s.gold+=n}return true}
  if(a.type==="expand"||a.type==="enhance")return false;
  if(a.type==="expand"){if(s.warehouseCap>=E.warehouse_max||s.gold<E.warehouse_expansion_cost)return false;s.gold-=E.warehouse_expansion_cost;s.warehouseCap+=E.warehouse_expansion_slots;return true}
  if(a.type==="buy"){if(!shopIds.includes(a.id))return false;const qty=a.qty??1;if(!Number.isInteger(qty)||qty<1||qty>(get(a.id).stack_max||1))return false;const i=newItem(s,a.id,qty);if(a.attribute){if(!["weapon","shield"].includes(type(i.id))||get(i.id).source||!Object.hasOwn(c.attributes,a.attribute)||master.evolutions.some(r=>r.source===i.id&&r.attribute===a.attribute)){s.nextId--;return false}i.attribute=a.attribute}const cost=price(i)*qty;if(s.gold<cost){s.nextId--;return false}const merged=autoMerge(P,i);if(!merged&&!add(P,i)){s.nextId--;return false}s.gold-=cost;return true}
  if(a.type==="sellBatch")return saleBatch(s,a.items);
  if(a.type==="sell"){const i=P.bag.find(x=>x.uid===a.uid);const qty=a.qty??i?.qty;if(!Number.isInteger(qty)||qty<1||qty>i?.qty)return false;if(!i||i.locked||i.militaryLoot||i.militaryLoan||i.identified===false||type(i.id)==="pot"&&(i.contents.length||i.captured.length)||s.gold+saleValue({...i,qty})>E.bank_max)return false;s.gold+=saleValue({...i,qty});return take(P,i.uid,qty)}
  if(a.type==="enhance"){const i=find(a.uid),j=P.bag.find(x=>x.uid===a.material),t=i&&type(i.id);if(!i||!j||i.identified===false||i.militaryLoan||j.cursed||!["weapon","shield"].includes(t)||i.plus>=cap(i)||s.gold<E.enhance_gold_per_plus||!["MT10",t==="weapon"?"MT08":"MT09"].includes(j.id))return false;take(P,j.uid);i.plus++;s.gold-=E.enhance_gold_per_plus;return true}
  if(a.type==="merge")return merge(P,a);
  if(a.type==="attribute"){const i=find(a.uid),j=P.bag.find(x=>x.uid===a.material);if(!i||!j||j.locked||j.shopUnpaid||i.shopUnpaid||i.identified===false||j.cursed||i.cursed||i.militaryLoan||get(i.id).source||i.attribute||!["weapon","shield"].includes(type(i.id)))return false;const attr=get(j.id).effects?.find(e=>e.op==="attribute")?.value;if(!attr)return false;const recipe=master.evolutions.find(r=>r.source===i.id&&r.attribute===attr),t=type(i.id);if(!recipe&&!["weapon","shield"].includes(t))return false;const cost=recipe?E.unique_evolution_gold:E.generic_attribute_gold;if(s.gold<cost)return false;
   if(recipe&&i.marks.length>c.rarities[recipe.rarity].slots){if(!Array.isArray(a.marks)||a.marks.length>c.rarities[recipe.rarity].slots||new Set(a.marks).size!==a.marks.length||a.marks.some(x=>!i.marks.includes(x)))return false;i.marks=a.marks.slice()}
   if(recipe)i.id=recipe.id;i.attribute=attr;take(P,j.uid);s.gold-=cost;return true}
  return false
 }
 const shopIds=[...master.weapons,...master.shields,...master.accessories,...master.evolutions,...master.items].map(i=>i.id).concat(master.monsters.filter(m=>m.meat_chance>0).map(m=>"MEAT:"+m.id));
 function potValid(i,d,t){
  const fields=["potCapacity","potSpent","contents","captured"];
  if(t!=="pot")return fields.every(k=>!Object.hasOwn(i,k));
  const op=d.effects[0].op,forced=d.effects.find(e=>e.op==="capacity")?.value;
  if(!Number.isInteger(i.potCapacity)||i.potCapacity<d.capacity[0]||i.potCapacity>d.capacity[1]||forced&&i.potCapacity!==forced||!Number.isInteger(i.potSpent)||i.potSpent<0||!Array.isArray(i.contents)||!Array.isArray(i.captured)||i.potSpent+i.contents.length+i.captured.length>i.potCapacity)return false;
  if(i.captured.length&&(op!=="absorb_monster_skill"||!i.captured.every(id=>master.monsters.some(m=>m.id===id))))return false;
  if(i.contents.length&&!["store","merge","enhance","weaken","change","curse","uncurse","identify","bless"].includes(op))return false;
  if(!i.contents.every(j=>j&&type(j.id)!=="pot"&&itemValid(j)))return false;
  if(["enhance","weaken"].includes(op)&&!i.contents.every(j=>["weapon","shield","staff"].includes(type(j.id))))return false;

  if(op==="merge"&&i.contents.length){const [base,...rest]=i.contents;if(!["weapon","shield"].includes(type(base.id))||rest.some(j=>type(j.id)!==type(base.id)||j.cursed)||new Set(i.contents.flatMap(j=>j.marks)).size>capacity(base))return false}
  return true
 }
 function itemValid(i){if(!i)return false;const d=get(i.id),t=type(i.id);if(["militaryLoot","militaryLoan","stolenGoods"].some(k=>Object.hasOwn(i,k)&&i[k]!==true)||["commercePrice","legacyUnitPrice"].some(k=>Object.hasOwn(i,k)&&(!Number.isSafeInteger(i[k])||i[k]<0||i[k]>999999999)))return false;if(!i||!d||!t||!potValid(i,d,t)||(t==="staff"?(!Number.isSafeInteger(i.charges)||i.charges<0||i.charges>d.charges[1]):Object.hasOwn(i,"charges"))||typeof i.cursed!=="boolean"||typeof i.blessed!=="boolean"||i.cursed&&i.blessed||typeof i.identified!=="boolean"||(i.identified?i.alias!==null:typeof i.alias!=="string"||!i.alias.startsWith("未識別の")||i.alias.length>60)||!Number.isSafeInteger(i.qty)||i.qty<1||i.qty>(d.stack_max||1)||!Number.isSafeInteger(i.plus)||i.plus<0||i.plus>cap(i)||!Array.isArray(i.marks)||new Set(i.marks).size!==i.marks.length)return false;if(gear(i.id)){const prefix=t==="weapon"?"W":t==="shield"?"S":null;return (t!=="accessory"||i.plus===0)&&i.marks.length<=capacity(i)&&i.marks.every(m=>prefix&&get(prefix+":"+m))&&(!i.attribute||Object.hasOwn(c.attributes,i.attribute))&&(!d.source||i.attribute===d.attribute)}return i.plus===0&&i.marks.length===0&&i.attribute===null}
 return {sellable,saleBatch,mergePreview,edible,devour,group,slots,autoMerge,mergeEligible,sortBag,categories,room,bagValid,saleValue,stage,cap,gain,mergedPlus,deathRule,merge,military,type,gear,practice,tag,newItem,potInit,records,count,occupied,name,price,capacity,power,effects,active,mult,sum,has,add,equip,unequip,all,take,hub,shopIds,itemValid};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyGear=init;
})(globalThis)
