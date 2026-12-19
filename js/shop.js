/* P2c: room-local stock, immutable checkout ledger, expedition theft state. */
(function(root){
"use strict";
function init(ctx){
 const {G,c,get,say,mc,S}=ctx,{idx,dist,shuffle,cell}=ctx.grid;
 const room=(s,x=s.player.x,y=s.player.y)=>s.map.roomIds[idx(s.map,x,y)];
 const current=s=>s.shops.find(z=>z.room===room(s));
 const stock=s=>s.shops.flatMap(z=>z.stock);
 const at=(s,x=s.player.x,y=s.player.y)=>stock(s).find(i=>i.x===x&&i.y===y);
 const unpaid=(s,i)=>s.shopDebt.some(d=>d.uid===i.uid);
 const total=s=>s.shopDebt.reduce((n,d)=>n+d.price,0);
 const price=i=>(i.commercePrice??i.legacyUnitPrice??G.price(i))*i.qty;
 const sellPrice=i=>Math.floor(Math.min(G.price(i),i.commercePrice??Infinity,i.legacyUnitPrice??Infinity)*c.economy.sell_fraction)*i.qty;
 const guard=id=>ctx.master.guards.some(g=>g.id===id);
 function reset(s){s.shops=[];s.shopDebt=[];s.shopWanted=false;s.guardIssued=[]}
 function clear(s){reset(s);s.map.specials=s.map.specials.filter(z=>z.kind!=="shop")}
 function generate(s){
  s.shops=[];s.shopDebt=[];s.guardIssued=[];
  for(const z of s.map.specials.filter(z=>z.kind==="shop")){
   const spots=shuffle(s,ctx.emptyCells(s).filter(p=>room(s,p.x,p.y)===z.room));const shop={room:z.room,stock:[]};
   for(const p of spots.slice(0,6)){const i=ctx.fullShopDrop(s);i.commercePrice=Math.max(1,Math.ceil(G.price(i)*.02));i.identified=true;i.alias=null;i.cursed=false;i.blessed=false;shop.stock.push({...i,...p,price:price(i)})}
   s.shops.push(shop);
  }
 }
 function pickup(s){const i=at(s),z=current(s);if(!i||!z||!G.room(s.player,i))return false;
  const {x,y,price,...item}=i;item.shopUnpaid=true;s.player.bag.push(item);z.stock=z.stock.filter(v=>v!==i);s.shopDebt.push({uid:item.uid,room:z.room,price});say(s,G.name(item)+"：未精算 "+price+" G");return true
 }
 function action(s,a){
  const z=current(s),P=s.player;if(!z)return false;
  if(a.type==="shopPay"){const n=total(s);if(!s.shopDebt.length||s.gold<n)return false;const paidIds=new Set(P.bag.filter(i=>i.shopUnpaid).map(i=>i.uid));s.gold-=n;ctx.Records.add(s,"gold_spent",n);for(const i of P.bag){if(i.shopUnpaid){delete i.shopUnpaid;ctx.Records.obtain(s,i);ctx.fxItem(s,i)}}s.shopDebt=[];
  if(!ctx.Tutorial.active(s))for(const i of P.bag.slice()){
   if(i.commercePrice==null&&i.legacyUnitPrice==null)continue;
   // Only newly paid items are considered (see paidIds snapshot).
   if(!paidIds.has(i.uid)||!P.bag.includes(i))continue;
   const base=G.autoMerge(P,i,true);if(base){G.take(P,i.uid);ctx.Records.add(s,"merges");ctx.Records.max(s,"enhance_max",base.plus);say(s,G.name(i)+"を自動合成 → "+G.name(base))}
  }say(s,n+" Gを支払い、購入した。");return true}
  if(a.type==="shopSellBatch"){const prev=s.gold;if(!G.saleBatch(s,a.items,true))return false;ctx.Records.add(s,"gold_earned",s.gold-prev);say(s,(s.gold-prev)+" Gで一括売却した。");return true}
  const i=P.bag.find(i=>i.uid===a.uid);if(!i)return false;
  if(a.type==="shopReturn"){
   const d=s.shopDebt.find(d=>d.uid===i.uid&&d.room===z.room);if(!d)return false;
   const pos=[{x:P.x,y:P.y},...ctx.emptyCells(s)].find(p=>room(s,p.x,p.y)===z.room&&!at(s,p.x,p.y)&&!ctx.T.at(s,p.x,p.y)&&!s.items.some(v=>v.x===p.x&&v.y===p.y));if(!pos)return false;
   P.bag=P.bag.filter(v=>v!==i);delete i.shopUnpaid;z.stock.push({...i,...pos,price:d.price});s.shopDebt=s.shopDebt.filter(v=>v!==d);say(s,G.name(i)+"を棚に戻した。");return true
  }
  if(a.type==="shopSell"){if(unpaid(s,i)||i.locked||i.militaryLoot||i.militaryLoan||i.identified===false||G.type(i.id)==="pot"&&(i.contents.length||i.captured.length))return false;const n=sellPrice(i);if(!Number.isSafeInteger(n)||n<=0||s.gold+n>c.economy.bank_max)return false;G.take(P,i.uid,i.qty);s.gold+=n;ctx.Records.add(s,"gold_earned",n);say(s,G.name(i)+"を"+n+" Gで売却した。");return true}
  return false
 }
 function theft(s){if(!s.shopDebt.length)return;const n=total(s);s.shopDebt=[];for(const i of s.player.bag)if(i.shopUnpaid){delete i.shopUnpaid;i.stolenGoods=true;}s.shopWanted=true;ctx.Records.add(s,"thefts");say(s,"盗難！ 未精算 "+n+" G。警備員が追跡し、緊急帰還は使えない。")}
 function after(s){if(s.shopDebt.some(d=>d.room!==room(s)))theft(s)}
 function wouldExit(s,dir){const v=ctx.grid.DIRS[dir],P=s.player;if(!v||!s.shopDebt.length||S.has(P,"confusion"))return false;const [dx,dy]=v;return ctx.Z.move(s,dx,dy)&&!s.enemies.some(e=>e.x===P.x+dx&&e.y===P.y+dy)&&s.shopDebt.some(d=>d.room!==room(s,P.x+dx,P.y+dy))}
 function issue(s){if(!s.shopWanted||s.phase!=="playing")return;for(const g of ctx.master.guards){
  if(s.guardIssued.includes(g.id)||s.enemies.length>=mc.enemy_limit)continue;
  const p=ctx.emptyCells(s).filter(p=>dist(p,s.player)>=3&&!ctx.T.at(s,p.x,p.y)).sort((a,b)=>dist(a,s.player)-dist(b,s.player))[0];if(!p)continue;
  const e={...p,uid:ctx.uid(s),id:g.id,hp:g.hp,maxHP:g.hp,attack:g.attack,defense:g.defense,speed:g.speed,alertUntil:s.turn+10};S.initActor(e);ctx.K.initEnemy(e);e.noReward=true;s.enemies.push(e);s.guardIssued.push(g.id);say(s,g.name+"が出動した。")
 }}
 function valid(s){
  if(!Array.isArray(s.shops)||!Array.isArray(s.shopDebt)||typeof s.shopWanted!=="boolean"||!Array.isArray(s.guardIssued)||new Set(s.guardIssued).size!==s.guardIssued.length||!s.guardIssued.every(guard)||!s.shopWanted&&s.guardIssued.length)return false;
  const rooms=s.map.specials.filter(z=>z.kind==="shop").map(z=>z.room);
  if(s.shops.length!==rooms.length||new Set(s.shops.map(z=>z.room)).size!==rooms.length)return false;
  for(const z of s.shops){if(!rooms.includes(z.room)||!Array.isArray(z.stock)||z.stock.length>6||new Set(z.stock.map(i=>idx(s.map,i.x,i.y))).size!==z.stock.length)return false;for(const i of z.stock)if(!cell(s.map,i.x,i.y)||room(s,i.x,i.y)!==z.room||!G.itemValid(i)||i.shopUnpaid||i.price!==price(i)||!Number.isSafeInteger(i.price)||i.price<0)return false}
  if(new Set(s.shopDebt.map(d=>d.uid)).size!==s.shopDebt.length||s.shopDebt.some(d=>{const i=s.player.bag.find(i=>i.uid===d.uid);return !i||!i.shopUnpaid||d.room!==room(s)||!rooms.includes(d.room)||d.price!==price(i)||!Number.isSafeInteger(d.price)||d.price<0})||s.shopDebt.length&&s.phase!=="playing")return false;
  return new Set(s.enemies.filter(e=>guard(e.id)).map(e=>e.id)).size===s.enemies.filter(e=>guard(e.id)).length&&G.records([...G.all(s.player),...s.warehouse,...s.items,...s.enemies.flatMap(e=>e.stolen)]).every(i=>!i.shopUnpaid||s.player.bag.includes(i)&&unpaid(s,i))&&s.enemies.every(e=>!guard(e.id)||s.shopWanted&&s.guardIssued.includes(e.id)&&e.noReward)
 }
 return {reset,clear,generate,stock,current,at,unpaid,total,price,sellPrice,pickup,action,theft,after,wouldExit,issue,guard,valid};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyShop=init;
})(globalThis);
