/* Fixed three-floor practice, isolated from the real expedition and economy. */
(function(root){
"use strict";
function init(ctx){
 const {G,S,mc,say,get}=ctx,{idx}=ctx.grid;
 const active=s=>s.dungeon==="D00";
 const goals=[["move"],["equip","attack"],["food","heal"]];
 const labels={move:"方向ボタンで移動",attack:"敵を攻撃して倒す",food:"おにぎりを食べる",heal:"薬草で回復",equip:"武器を装備",trap:"罠を発見または作動",identify:"識別の巻物を使用",pay:"店の商品を拾い精算",sell:"商店で道具を売却",merge:"合成の巻物で武器を合成"};
 const hints={move:"方向ボタンを押して一歩歩こう。",attack:"相手に隣接して攻撃ボタンを押そう。",food:"近くのおにぎりの上で「拾う」。持ち物を開いて「使う」。",heal:"薬草を拾い、持ち物から「使う」でHPを回復しよう。",equip:"近くの丈夫な木のぼうを拾い、「装備」を押そう。",trap:"次の部屋で攻撃を空振りするか、罠を踏んで発見しよう。",identify:"巻物と未識別の薬を拾い、識別練習の巻物を使って薬を選ぼう。",pay:"真ん中の部屋のおにぎりを拾い、「商店」から一括精算を確定しよう。",sell:"商店で購入済みのおにぎり（または他の道具）を売却しよう。",merge:"合成練習の巻物と丈夫な木のぼうを拾い、巻物を使う → 木のぼうを選択 → 素材を選択 → 確定。"};
 function hint(s){const k=goals[s.floor-1].find(k=>!s.lesson.done.includes(k));return k?hints[k]:"練習完了！ 右端の部屋の階段へ進もう。"}
 function map(){const m={width:mc.width,height:mc.height,tiles:Array(mc.width*mc.height).fill(0),roomIds:Array(mc.width*mc.height).fill(-1),seen:Array(mc.width*mc.height).fill(false),rooms:[],specials:[],secrets:[]};for(const [x,y,w,h] of [[2,7,7,7],[12,7,6,7],[21,7,7,7]]){const r=m.rooms.length;m.rooms.push({x,y,w,h,cx:x+Math.floor(w/2),cy:y+Math.floor(h/2)});for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){const k=idx(m,xx,yy);m.tiles[k]=1;m.roomIds[k]=r}}
  for(let x=9;x<=20;x++)m.tiles[idx(m,x,10)]=1;m.start={x:4,y:10};m.stairs={x:25,y:10};return m}
 function item(s,id,x,y,unknown=false){const i=G.newItem(s,id);if(unknown){i.identified=false;i.alias=s.identification.aliases[id]}s.items.push({...i,x,y});return i}
 function generate(s){s.map=map();Object.assign(s.player,s.map.start);s.floorTurn=0;s.repopTurn=0;s.enemies=[];s.items=[];s.traps=[];s.sanctuary=[];ctx.Shop.reset(s);ctx.F.clear(s);s.lesson.done=[];
  const P=s.player;ctx.resetPlayer(P);P.hunger=ctx.p.max_hunger;P.bag=[];P.equipment={weapon:G.newItem(s,"W01"),shield:G.newItem(s,"S02"),ring1:null,ring2:null};s.gold=0;s.fastPending=false;s.direction=2;s.reason=null;s.loss=null;s.completed=false;s.phase="playing";
  if(s.floor===1)say(s,"ようこそ！ 方向ボタンで歩いて階段へ進もう。");
  if(s.floor===2){item(s,"W02",5,10);const e={uid:ctx.uid(s),x:13,y:10};ctx.K.stats(s,e,get("M01-1"));e.hp=e.maxHP=3;e.attack=1;e.defense=0;S.initActor(e);ctx.K.initEnemy(e);e.alertUntil=0;e.noReward=true;s.enemies.push(e);say(s,"丈夫な木のぼうを装備して、攻撃してみよう。")}
  if(s.floor===3){P.hunger=50;P.hp=Math.max(1,P.maxHP-8);item(s,"FO04",5,10);item(s,"ME01",7,10);say(s,"おなかとHPを回復して、階段へ進もう。")}
  ctx.visibility(s)
 }
 function enter(s){if(s.phase!=="hub"||s.lesson)return false;const backup=JSON.parse(JSON.stringify(s));s.lesson={backup,done:[],introSeen:false};s.dungeon="D00";s.phase="playing";s.floor=1;s.turn=0;s.kills=0;s.gold=0;s.direction=2;s.fastPending=false;s.log=[];s.reason=null;s.loss=null;s.completed=false;s.warehouse=[];s.bank=0;s.player={x:0,y:0,equipment:{weapon:G.newItem(s,"W01"),shield:G.newItem(s,"S02"),ring1:null,ring2:null},bag:[]};ctx.resetPlayer(s.player);s.difficulty="NORMAL";s.deathRule="CASUAL";ctx.I.start(s);generate(s);return true}
 function mark(s,k){if(active(s)&&goals[s.floor-1].includes(k)&&!s.lesson.done.includes(k)){s.lesson.done.push(k);say(s,"できたね！ "+labels[k])}}
 function observe(s,a,b,done){if(!done||!active(s)||s.phase!=="playing")return;if(a.type==="move"&&(s.player.x!==b.x||s.player.y!==b.y))mark(s,"move");if(s.floor===2&&a.type==="attack"&&!s.enemies.length)mark(s,"attack");if(a.type==="equip"&&s.player.equipment.weapon?.id==="W02")mark(s,"equip");if(a.type==="use"&&b.id==="FO04"&&!G.all(s.player).some(i=>i.uid===a.uid))mark(s,"food");if(a.type==="use"&&b.id==="ME01"&&!G.all(s.player).some(i=>i.uid===a.uid))mark(s,"heal");if(s.traps.some(t=>t.revealed))mark(s,"trap");if(a.type==="use"&&b.id==="SC01"&&b.targetUnknown&&G.all(s.player).find(i=>i.uid===a.target)?.identified)mark(s,"identify");if(a.type==="shopPay"&&b.debt>0&&!s.shopDebt.length)mark(s,"pay");if(a.type==="shopSell"&&b.id&&!G.all(s.player).some(i=>i.uid===a.uid))mark(s,"sell");if(a.type==="use"&&b.id==="SC08"&&b.materialExists&&!G.all(s.player).some(i=>i.uid===a.material))mark(s,"merge")}
 function ready(s){return goals[s.floor-1].every(k=>s.lesson.done.includes(k))}
 function stairs(s){if(!ready(s)){say(s,"練習がまだ残っているよ。案内を確認してね。");return false}s.turn++;s.fastPending=false;if(s.floor===3){s.phase="cleared";s.completed=true;s.reason="おさんぽ修了！";say(s,"おめでとう！ これでおさんぽはおしまい。");return true}s.floor++;generate(s);return true}
 function restore(s,how){if(!active(s)||!s.lesson)return false;const old=s.lesson.backup;for(const k of Object.keys(s))delete s[k];Object.assign(s,old);if(how==="clear")s.tutorialStatus="cleared";ctx.Records.sync(s);return true}
 function skip(s){return false} // Legacy action is rejected; the saved skipped status remains readable.
 function retry(s){if(!active(s))return false;restore(s,"retry");return enter(s)}
 function intro(s){if(!active(s)||s.phase!=="playing")return false;s.lesson.introSeen=true;return true}
 function floorRetry(s){if(!active(s)||s.phase!=="playing")return false;generate(s);say(s,"練習道具を補充して、この階の最初に戻ったよ。");return true}
 function upgrade(s){if(!active(s))return;s.lesson.introSeen=true;for(const i of G.records([...G.all(s.player),...s.items,...s.warehouse,...ctx.Shop.stock(s),...s.enemies.flatMap(e=>e.stolen)]))G.tag(i)}
 function valid(s){if(!active(s))return s.lesson===null;const l=s.lesson;return !!l&&typeof l.introSeen==="boolean"&&l.backup?.dungeon!=="D00"&&l.backup?.phase==="hub"&&l.backup?.lesson===null&&ctx.valid(l.backup)&&Array.isArray(l.done)&&new Set(l.done).size===l.done.length&&l.done.every(x=>goals[s.floor-1]?.includes(x))}
 return {active,goals,labels,hint,intro,floorRetry,upgrade,enter,generate,mark,observe,ready,stairs,restore,skip,retry,valid};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyTutorial=init;
})(globalThis);
