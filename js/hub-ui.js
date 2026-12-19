/* Hub presentation and facility dialogs; state is read via getters. */
(function(root){
"use strict";
function init(ctx){
const {bulkSale,actionFeedback,animateFeedback,detailUI,addIcon,E,G,$,body,el,button,open,openChild,close,persist,render,showTitle,download,itemRow,getState,getSlot,getSaveError,showIntro,confirmAction}=ctx;
const hubSrc=key=>root.CAPY_HUB_INLINE?.[key]||"assets/hub/"+key+".webp";
function facilityArt(id,{collapsed=false,shopToggle=null}={}){
 const npc=E.master.npcs.find(n=>n.id===id);if(!npc)return;
 const stage=el("section",undefined,"npc-stage");stage.style.backgroundImage="linear-gradient(90deg,#0c141a22,#0c141a99),url("+hubSrc("backgrounds/"+id)+")";
 const portrait=el("button",undefined,"npc-portrait"),img=el("img");img.alt=CapyI18n.t(npc.name);portrait.setAttribute("aria-label",CapyI18n.t(npc.name));img.src=hubSrc("portraits/"+id);portrait.append(img);
 const speech=el("div",undefined,"npc-speech"),dots=el("div","......","npc-dots");
 speech.append(el("strong",npc.name),el("small",npc.description),dots);
 const help={N01:"装備は各20枠。その他は分類ごと15枠、同種99個まで。倉庫の拡張購入は不要です。",N02:"預金と倉庫は死亡しても安全です。持って出た財産については責任を負いません。",N03:"最高級品まで販売します。現地商店は拠点価格の2％。立地条件を考慮しました。",N04:"普通の合成は無料。進化・印と強化値の継承は500G。同じ装備は自動合成できます。",N05:"図鑑はすべて公開。装備や金属片は捕食すると永続強化されます。満腹にはなりません。",N06:"クリアごとに次を解放。最上階転移は到着するだけです。死亡する可能性は出発の妨げになりません。"};const lines=[help[id],"業務上、特に問題は確認されていません。"];portrait.onclick=()=>{const choices=lines.filter(x=>x!==dots.textContent);dots.textContent=choices[Math.floor(Math.random()*choices.length)]};
 const rules={
  N01:["倉庫の使い方","持ち物の未装備品を「預ける」で保管。「引き出す」で持ち物に戻します。装備は外してから預けてください。","倉庫は最大10000枠。死亡しても保管品は失われません。持ち物の分類別容量を超える品は引き出せません。"],
  N02:["銀行の使い方","金額を入力して「入金」または「出金」を押します。入金は所持金から、出金は預金から移します。","預金は死亡しても失われません。残高や上限を超える操作はできません。"],
  N03:["商店の使い方","「購入」を選び、カテゴリを押すと商品が切り替わります。価格ボタンを押すと購入。数量指定がある道具は個数を選べます。","「売却」で持ち物を売れます。ロック品・軍事戦利品・中身のある壺などは売却できません。","拠点では通常装備、属性品、固有進化品、各種道具を販売。在庫は無制限です。資金と持ち物の空きが必要です。","ダンジョン内の商店は別の精算方式で、拠点価格の2%が目安です。未精算のまま退出すると盗難になります。"],
  N04:["鍛冶の使い方","「合成」ではベースと素材を選択します。通常合成は無料。複数の素材を選び、強化値を確認して一括合成できます。","「属性・進化」では対応する属性石を使用します。固有進化の条件は図鑑で確認できます。救済登録は失った装備の再入手機会を作ります。"],
  N05:["研究所の使い方","「記録」で討伐・攻略・永続成長などを確認。「図鑑」は全項目を閲覧でき、入手・遭遇済みかも表示します。「実績」で達成条件と解除状況を確認します。","装備や金属片の捕食は永続成長です。満腹度は回復しません。"],
  N06:["冒険管理局・出発の使い方","ダンジョン一覧から挑戦先を選びます。未解放のものは解放条件を確認してください。持込制限のあるダンジョンでは持ち物等を保管します。","死亡時のロストは難易度・死亡ルールに従います。倉庫と預金は保護されます。管理局からセーブをJSONで書き出せます。","最終階へ転移しても到着しただけではクリアになりません。最終階の階段を利用してください。"]
 };
 stage.append(portrait,speech);
 const rule=button("ルール説明",()=>{const back=openChild(rules[id][0]);for(const line of rules[id].slice(1))body.append(el("p",line));body.append(button("戻る",back))});
 if(shopToggle){const wrap=el("div",undefined,"shop-intro");if(!collapsed)wrap.append(stage);const controls=el("div",undefined,"shop-intro-controls");controls.append(button(collapsed?"商店主を表示":"商店主を折り畳む",shopToggle),rule);wrap.append(controls);body.append(wrap)}else body.append(stage,rule);

}
const visibleDungeon=(s,d)=>d?.rule==="tutorial"||E.unlocked(s,d)&&(d.id!=="D01"||s.tutorialStatus!=="new");
function renderHub(){const s=getState();$("hub").style.backgroundImage="linear-gradient(180deg,#16231e55 0%,#16231e22 29%,#14231dba 63%,#14231df2 100%),url("+hubSrc("home")+")";$("dungeonProgress").textContent=CapyI18n.t(E.master.dungeons.filter(d=>s.tutorialStatus==="cleared"&&E.playable(d)&&visibleDungeon(s,d)).length+" ダンジョン解放済み");$("hubSummary").textContent=CapyI18n.t("所持金 "+s.gold.toLocaleString()+" G ・ 攻略 "+s.clears+"回");$("difficulty").value=s.difficulty;$("deathRule").value=s.deathRule;$("deathRule").disabled=s.difficulty!=="EASY";for(const o of $("deathRule").options||[])o.disabled=s.difficulty==="EASY"?o.value==="CLASSIC":o.value!=="CLASSIC";difficultyInfo(s);$("hubBagCount").textContent=CapyI18n.t(G.count(s.player)+"/"+(G.categories.reduce((n,t)=>n+G.slots(t),0))+"枠");$("warehouseCount").textContent=CapyI18n.t(s.warehouse.length+"枠");$("bankCount").textContent=CapyI18n.t(s.bank.toLocaleString()+" G");$("hubStatus").textContent=CapyI18n.t(getSaveError()?"保存失敗：管理局からJSONを書き出してください。":"自動セーブ済み");}
function difficultyInfo(s){
 const labels={enemy_attack:"敵攻撃力",enemy_hp:"敵HP",enemy_count:"初期敵数",enemy_spawn:"敵追加出現頻度",xp:"経験値",regen:"自然回復量",hunger_rate:"満腹度の減り",food_value:"食料の回復量",other_items:"床の道具数",rare_rate:"レア以上の抽選重み",trap_count:"罠数",trap_damage:"罠ダメージ",bad_status_duration:"悪い状態異常の持続",gold:"獲得G",shop:"商店価格",floor_turn_limit:"階の滞在制限"};
 const d=E.c.difficulty[s.difficulty],normal=E.c.difficulty.NORMAL;
 const format=v=>Math.round(v*10000)/100+"%";
 const changed=Object.entries(d).filter(([k,v])=>typeof v==="number"&&typeof normal[k]==="number"&&v!==normal[k]);
 const info=$("difficultyInfo"),grid=el("div",undefined,"difficulty-grid");
 for(const [k,v] of changed){const row=el("div",undefined,"difficulty-value");row.append(el("span",labels[k]||k),el("strong",format(v/normal[k])));grid.append(row)}
 info.replaceChildren(el("strong",s.difficulty+" · NORMAL比"),el("small","100%が標準。変更項目のみ表示（設定値、端数処理あり）。"),changed.length?grid:el("p","全項目が標準設定"),el("strong","死亡時："+s.deathRule),el("small",s.deathRule==="NO_LOSS"?"取得済みの持ち物と所持金は保持。階層・レベルはリセット。":s.deathRule==="CASUAL"?"装備中の道具は保持。袋の道具と所持金を失う。倉庫・預金は保護。":"装備・袋の道具・所持金をすべて失う。倉庫・預金は保護。"),el("small","練習中は難易度・死亡ルールの影響なし（固定設定）。"))
}
function hubAction(a,refresh){if(!getState()||getState().phase!=="hub")return false;const outcome=actionFeedback(getState(),a);if(!outcome.done){renderHub();if(refresh)refresh();modalMessage("操作できません。資金・容量・対象を確認してください。");return false}persist();renderHub();if(refresh)refresh();animateFeedback(outcome.events,getState());return true}
function modalMessage(t){let n=body.querySelector(".modal-msg");if(!n){n=el("div",undefined,"modal-msg");body.prepend(n)}n.textContent=CapyI18n.t(t)}
$("hubBack").onclick=showTitle;
$("difficulty").onchange=e=>hubAction({type:"difficulty",value:e.target.value});
$("deathRule").onchange=e=>hubAction({type:"deathRule",value:e.target.value});
function dungeonMenu(){
 const s=getState();open("ダンジョン選択");facilityArt("N06");const list=el("div",undefined,"modal-list");
 for(const d of E.master.dungeons){const card=el("div",undefined,"dungeon-entry"),r=s.dungeonRecords[d.id];
 card.append(el("strong",d.name),el("small",d.floors===null?"無限階":d.floors+"階"),el("p",d.description));
 if(r)card.append(el("small",E.infinite(d)?"最深 "+r.maxFloor+"F・攻略報酬なし":"攻略 "+r.clears+"回 ・ 最深 "+r.maxFloor+"F ・ 報酬 "+d.reward_gold.toLocaleString()+" G"));
 if(d.rule==="tutorial"){card.append(el("small",s.tutorialStatus==="cleared"?"修了済み・再挑戦可能":"本編出発前に修了必須・死亡ペナルティなし"),button(d.name+"へ出発",()=>{if(E.act(s,{type:"enter",dungeon:"D00"})){close();persist();$("hub").hidden=true;$("game").hidden=false;render();showIntro?.()}},"primary"));}

 else {const plan=E.entryPlan(s,d.id);if(E.noCarry(d))card.append(el("small","全装備・道具・所持金を倉庫／銀行に預けます。"));if(d.rule==="no_food")card.append(el("small","食料・肉・それらを含む壺は倉庫へ。"));if(d.rule==="commerce")card.append(el("small","商店が多く出現します。"));if(!plan.ok)card.append(el("small","未解放・"+plan.reason+(d.unlock?" / 条件："+(E.get(d.unlock)?.name||d.unlock)+" 攻略":"")));const b=button(d.name+"へ出発",()=>{const p=E.entryPlan(s,d.id);if(!p.ok){dungeonMenu();return}const depart=()=>{if(!E.act(s,{type:"enter",dungeon:d.id})){dungeonMenu();return}close();persist();$("hub").hidden=true;$("game").hidden=false;render()};if(p.items.length||p.gold)confirmAction(p.items.length+"枠と "+p.gold+" Gを拠点に預けて出発しますか？",depart,dungeonMenu);else depart()},"primary");b.disabled=!plan.ok;card.append(b);}
 list.append(card);}
 body.append(list);
}
$("enterDungeon").onclick=dungeonMenu;
function selectField(label,options){const field=el("label",label,"modal-field"),select=el("select");for(const [v,t] of options){const o=el("option",t);o.value=v;select.append(o)}field.append(select);body.append(field);return select}
function warehouse(){open("倉庫 "+getState().warehouse.length+"枠");facilityArt("N01");let list=el("div",undefined,"modal-list");list.append(el("strong","預ける（未装備）"));for(const i of getState().player.bag)list.append(itemRow(i,[button("預ける",()=>hubAction({type:"deposit",uid:i.uid},warehouse))],warehouse));list.append(el("strong","引き出す"));for(const i of getState().warehouse)list.append(itemRow(i,[button("引き出す",()=>hubAction({type:"withdraw",uid:i.uid},warehouse))],warehouse));body.append(list)}
$("warehouse").onclick=warehouse;
function bank(){open("銀行");facilityArt("N02");body.append(el("p","預金 "+getState().bank.toLocaleString()+" G / 所持金 "+getState().gold.toLocaleString()+" G"));const input=el("input");input.type="number";input.min=1;input.step=1;input.placeholder=CapyI18n.t("金額（G）");body.append(input);let buttons=el("div",undefined,"modal-buttons");buttons.append(button("入金",()=>hubAction({type:"bankDeposit",amount:Number(input.value)},bank)),button("出金",()=>hubAction({type:"bankWithdraw",amount:Number(input.value)},bank)));body.append(buttons)}
$("bank").onclick=bank;
function shop(mode="buy",category="weapon",collapsed=false,scroll=0){
 open("商店 · 所持金 "+getState().gold+" G");$("modal").classList.add("shop-open");
 facilityArt("N03",{collapsed,shopToggle:()=>shop(mode,category,!collapsed)});
 const switches=el("div",undefined,"shop-switches");
 for(const [k,label] of [["buy","購入"],["sell","売却"]]){const b=button(label,()=>shop(k,category,true),mode===k?"selected":"");b.setAttribute("aria-pressed",String(mode===k));switches.append(b)}body.append(switches);
 const list=el("div",undefined,"modal-list");
 if(mode==="buy"){
  const tabs=el("div",undefined,"shop-tabs");
  for(const [k,label] of [["weapon","武器"],["shield","盾"],["accessory","足輪"],["food","食料"],["medicine","薬"],["scroll","巻物"],["staff","杖"],["throw","投げ物"],["material","素材"],["pot","壺"],["meat","肉"]]){const b=button(label,()=>shop("buy",k,true),k===category?"selected":"");b.setAttribute("aria-pressed",String(k===category));tabs.append(b)}body.append(tabs);
  for(const id of G.shopIds.filter(id=>G.type(id)===category)){
   const i=G.newItem({nextId:1,rng:1,dungeon:"D01"},id);
   const act=[button(G.price(i)+" G",()=>{const pos=body.scrollTop||0;hubAction({type:"buy",id},()=>shop(mode,category,collapsed,pos))})];
   if(!G.gear(id)&&(E.get(id).stack_max||1)>1)act.push(button("数量指定",()=>quantity(i,"buy")));
   if(["weapon","shield"].includes(G.type(id))&&!E.get(id).source)act.push(button("属性品",()=>{
    const pos=body.scrollTop||0,back=openChild(G.name(i)+"：属性品");
    for(const k of Object.keys(E.c.attributes)){if(E.master.evolutions.some(r=>r.source===id&&r.attribute===k))continue;const a={...i,attribute:k};body.append(itemRow(a,[button(G.price(a)+" G",()=>hubAction({type:"buy",id,attribute:k},()=>shop(mode,category,collapsed,pos)))]))}body.append(button("戻る",back));
   }));
   list.append(itemRow(i,act));
  }
 }else for(const i of getState().player.bag)list.append(itemRow(i,i.locked||i.militaryLoot||i.militaryLoan?[el("small","ロック品・戦利品は売却不可")]:i.identified===false?[el("small","未識別・売却不可")]:E.J.isPot(i)&&(i.contents.length||i.captured.length)?[el("small","中身あり・売却不可")]:[button(G.saleValue(i)+" Gで売却",()=>{const pos=body.scrollTop||0;hubAction({type:"sell",uid:i.uid},()=>shop(mode,category,collapsed,pos))}),...(i.qty>1?[button("数量指定",()=>quantity(i,"sell"))]:[])]));
 if(mode==="sell"&&getState().player.bag.some(G.sellable))body.append(button("一括売却",()=>bulkSale(getState().player.bag.filter(G.sellable),a=>hubAction(a,()=>shop(mode,category,collapsed)),false)));
 if(!list.children.length)list.append(el("p","該当する商品がありません。"));
 body.append(list);body.scrollTop=scroll;
 function quantity(i,kind){const pos=body.scrollTop||0,back=openChild(G.name(i));const q=el("input");q.type="number";q.min=1;q.max=kind==="buy"?E.get(i.id).stack_max:i.qty;q.value=1;body.append(q,button(kind==="buy"?"購入":"売却",()=>hubAction({type:kind,...(kind==="buy"?{id:i.id}:{uid:i.uid}),qty:Number(q.value)},()=>shop(mode,category,collapsed,pos))),button("戻る",back))}
}
$("shop").onclick=()=>shop();
function forge(mode="merge"){open("鍛冶 · 所持金 "+getState().gold+" G");facilityArt("N04");const switches=el("div",undefined,"item-actions");switches.append(button("合成",()=>forge("merge")),button("属性・進化",()=>forge("attribute")),button("救済登録",registration));body.append(switches);
 const all=G.all(getState().player).filter(i=>i.identified!==false&&!i.cursed&&!i.militaryLoan&&["weapon","shield"].includes(G.type(i.id))&&(mode==="attribute"?!i.attribute&&!E.get(i.id).source:i.plus<G.cap(i))),bag=getState().player.bag;
 if(!all.length){body.append(el("p","対象装備がありません。"));return}
 if(mode==="merge"){for(const i of all)body.append(itemRow(i,[button("ベースにする",()=>batchForge(i))]));return}
 for(const i of all)body.append(itemRow(i,[button("ベースにする",()=>attributeMaterials(i))]));
 function attributeMaterials(i,restore=null){
  const back=restore||openChild("属性・進化");if(restore)open("属性・進化",restore);body.append(itemRow(i,[]));
  const choices=bag.filter(j=>j.identified!==false&&!j.locked&&!j.cursed&&!j.militaryLoan&&!j.shopUnpaid&&E.get(j.id).effects?.some(e=>e.op==="attribute"));
  if(!choices.length)body.append(el("p","使用可能な素材がありません。"));
  for(const j of choices){
   const attr=E.get(j.id).effects.find(e=>e.op==="attribute").value,r=E.master.evolutions.find(r=>r.source===i.id&&r.attribute===attr),next={...i,id:r?.id||i.id,attribute:attr},cost=r?E.c.economy.unique_evolution_gold:E.c.economy.generic_attribute_gold;
   body.append(itemRow(j,[el("small",G.name(next)+" / "+CapyI18n.t("性能 "+Math.round(G.power(i))+" → "+Math.round(G.power(next)))+" / "+cost+" G"),button("実行",()=>{
    const action={type:"attribute",uid:i.uid,material:j.uid},cap=G.capacity(next);
    const run=()=>hubAction(action,()=>forge(mode));
    if(i.marks.length>cap){const prev=openChild("残す印を選択（最大"+cap+"個）"),checks=i.marks.map(m=>{const label=el("label",undefined,"modal-field"),input=el("input");input.type="checkbox";label.append(input,document.createTextNode(" "+m));body.append(label);return [m,input]});body.append(button("確定",()=>{action.marks=checks.filter(x=>x[1].checked).map(x=>x[0]);if(action.marks.length<=cap)confirmAction("素材を消費して実行しますか？",run,()=>attributeMaterials(i,back))}),button("戻る",prev));return}
    confirmAction("素材を消費して実行しますか？",run,()=>attributeMaterials(i,back))
   })]));
  }body.append(button("戻る",back))
 }
}
function batchForge(base){openChild("鍛冶：一括合成");body.append(itemRow(base,[]));const mats=getState().player.bag.filter(i=>G.mergeEligible(base,i)),checks=[];const preview=el("p");function update(){let plus=base.plus,n=0;for(const [i,b] of checks)if(b.checked){if(plus>=G.cap(base)){b.checked=false;continue}plus=G.mergedPlus({...base,plus},i);n++}const result=G.mergePreview(base,checks.filter(x=>x[1].checked).map(x=>x[0]));preview.textContent=CapyI18n.t("素材 "+n+"個 / +"+base.plus+" → +"+plus+" / 無料")+" / "+CapyI18n.t("性能 "+Math.round(G.power(base))+" → "+result.power)+" / "+CapyI18n.t("上限超過 "+result.wasted)+" / "+CapyI18n.t("印は変化しません。")}for(const i of mats){const b=el("input");b.type="checkbox";b.onchange=update;checks.push([i,b]);body.append(itemRow(i,[b]))}update();body.append(button("素材を一括選択",()=>{for(const [,b] of checks)b.checked=true;update()}),preview,button("一括合成",()=>{const materials=checks.filter(x=>x[1].checked).map(x=>x[0].uid);if(materials.length)confirmAction(preview.textContent,()=>hubAction({type:"mergeBatch",uid:base.uid,materials},()=>forge("merge")),()=>batchForge(base))}),button("戻る",()=>forge("merge")))}
function registration(){const s=getState();open("装備の救済登録",()=>forge());facilityArt("N04");body.append(el("p","登録した装備を死亡で失うと、該当する装備のドロップ時に1%で再出現します。回収すると登録解除。最大20件。"));for(const r of s.history.registrations)body.append(el("p",E.get(r.id).name+"："+(r.lost?"回収待ち":"登録中")),button("登録解除 "+E.get(r.id).name,()=>{confirmAction("救済登録を解除しますか？",()=>hubAction({type:"unregister",uid:r.uid},registration),registration)}));for(const i of G.all(s.player).filter(i=>G.gear(i.id)&&i.identified!==false&&!s.history.registrations.some(r=>r.uid===i.uid)))body.append(itemRow(i,[button("登録",()=>hubAction({type:"register",uid:i.uid},registration))]));body.append(button("鍛冶へ戻る",()=>forge()))}
$("forge").onclick=()=>forge();
const dexGroups=[["敵",E.master.monsters,"seen"],["武器",E.master.weapons,"owned"],["盾",E.master.shields,"owned"],["足輪",E.master.accessories,"owned"],["固有進化",E.master.evolutions,"owned"],["道具",E.master.items,"owned"],["罠",E.master.traps,"traps"]];
const dexSave=s=>s&&E.Tutorial.active(s)?s.lesson?.backup:s;
const canViewDex=s=>["cleared","skipped"].includes(dexSave(s)?.tutorialStatus);
function research(mode="stats",group=0,page=0,s=getState()){
 s=dexSave(s);if(!s)return;if(mode==="dex"&&!canViewDex(s)){if(!getState())return;mode="stats";group=page=0}
 const h=s.history,m=E.Records.metrics(s);open("研究所",mode!=="stats"?()=>research("stats",0,0,s):null);if(getState()?.phase==="hub")facilityArt("N05");
 const tabs=el("div",undefined,"item-actions");for(const [id,label] of [["stats","記録"],["dex","図鑑"],["achievements","実績"]])if(id!=="dex"||canViewDex(s))tabs.append(button(label,()=>research(id,0,0,s)));body.append(tabs);
 if(mode==="stats"){const g=s.player.growth||{attack:0,defense:0,hp:0};body.append(el("p","永続成長：攻撃 "+g.attack/100+" / 防御 "+g.defense/100+" / 最大HP "+g.hp/100));
  const npc=E.master.npcs.find(n=>n.service==="dex");if(getState()?.phase!=="hub")body.append(el("p",npc.name+"："+npc.description));
  for(const [label,value] of [["攻略回数",s.clears],["出発回数（P2d以降）",m.runs],["討伐数",m.kills],["死亡回数",m.deaths],["獲得G",m.gold_earned],["消費G",m.gold_spent],["合成数",m.merges],["探索ターン",m.turns],["操作時間（概算・秒）",m.activeSeconds],["実績",h.achieved.length+"/50"]])body.append(el("p",label+"："+value));
  for(const d of E.master.dungeons.filter(d=>E.playable(d)&&visibleDungeon(s,d))){const r=s.dungeonRecords[d.id];body.append(el("p",d.name+"："+(E.infinite(d)?"最深 "+r.maxFloor+"F":"攻略 "+r.clears+"回 / 最深 "+r.maxFloor+"F")))}
  body.append(el("h3","死亡理由"));for(const [reason,n] of Object.entries(h.deathReasons))body.append(el("p",reason+"："+n+"回"));return
 }
 if(mode==="dex"){const groups=el("div",undefined,"item-actions");for(let j=0;j<dexGroups.length;j++){const [label,list,k]=dexGroups[j];groups.append(button(label+" "+list.filter(x=>h.book[k].includes(x.id)).length+"/"+list.length,()=>research("dex",j,0,s)))}body.append(groups);const [label,list,k]=dexGroups[group];body.append(el("h3",label+"図鑑"));const rows=el("div",undefined,"modal-list");for(const x of list.slice(page*20,page*20+20)){const known=h.book[k].includes(x.id),row=el("div",undefined,"item-row");const info=el("div");info.append(el("strong",x.name+" ["+x.id+"]"));{addIcon(info,x.asset_key);const text=k==="seen"?(h.book.defeated.includes(x.id)?"遭遇・討伐済み":"遭遇済み"):k==="traps"?(h.book.triggered.includes(x.id)?"発見・作動済み":"発見済み"):"入手済み";info.append(el("small",known?text:"未入手・未確認"));if(x.rarity)info.append(el("small",E.c.rarities[x.rarity].name+" / 基礎値 "+(x.base??"—")));for(const r of E.master.evolutions.filter(r=>r.source===x.id)){const stone=E.master.items.find(j=>j.effects?.some(e=>e.op==="attribute"&&e.value===r.attribute));info.append(el("small","固有進化可能："+r.name+" / "+(stone?.name||r.attribute)))}if(x.description)info.append(el("small",x.description))}row.append(info);if(group===4){const b=detailUI.dexButton(s,x.id,()=>research("dex",group,page,s));if(b)row.append(b)}rows.append(row)}body.append(rows);const nav=el("div",undefined,"item-actions");if(page>0)nav.append(button("前へ",()=>research("dex",group,page-1,s)));nav.append(el("small",(page+1)+"/"+Math.ceil(list.length/20)));if((page+1)*20<list.length)nav.append(button("次へ",()=>research("dex",group,page+1,s)));body.append(nav);return}
 body.append(el("p","解除 "+h.achieved.length+" / 50"));const rows=el("div",undefined,"modal-list");const names={clears:"攻略",weapon_W01_kills:"デカい石で討伐",normal_runs:"NORMAL出発",kills:"討伐",same_trap_deaths:"同一罠で死亡",gold_spent:"消費G",thefts:"盗難",lost_gold_one_run:"一度の喪失G",starvation_deaths:"空腹死亡",no_carry_clear:"持込不可攻略",mythic_found:"ミシック入手",registered_recovered:"登録品回収",runs:"出発",deaths:"死亡",no_damage_clear:"無傷攻略",tutorial_clear:"練習修了",gold_saved:"預金最高額",warehouse_count:"倉庫最大数",enhances:"強化",enhance_max:"最大強化値",merges:"合成",attributes:"属性付与",evolutions:"固有進化",distinct_evolutions:"固有進化種類",weapon_dex:"武器図鑑",shield_dex:"盾図鑑",accessory_dex:"足輪図鑑",monster_dex:"敵図鑑",item_dex:"道具図鑑",infinite_floor:"無限最深階",level_max:"最高Lv"};
 const available=E.master.achievements.filter(a=>(a.metric!=="infinite_floor"||E.master.dungeons.some(d=>E.infinite(d)&&visibleDungeon(s,d)))&&(a.metric!=="no_carry_clear"||E.master.dungeons.some(d=>d.rule==="no_carry"&&visibleDungeon(s,d)))&&(!/^D\d+_clear$/.test(a.metric)||visibleDungeon(s,E.definitions.get(a.metric.split("_")[0]))));
 for(const a of available.slice(page*15,page*15+15)){const ok=h.achieved.includes(a.id),title=names[a.metric]||E.definitions.get(a.metric.split("_")[0])?.name+" 攻略",row=el("div",undefined,"item-row"),info=el("div");info.append(el("strong",(ok?"解除済み：":"未解除：")+a.name),el("small",title+" "+(m[a.metric]||0)+" / "+a.threshold));row.append(info);rows.append(row)}body.append(rows);const nav=el("div",undefined,"item-actions");if(page>0)nav.append(button("前へ",()=>research("achievements",0,page-1,s)));if((page+1)*15<available.length)nav.append(button("次へ",()=>research("achievements",0,page+1,s)));body.append(nav)
}
$("research").onclick=()=>research();
$("management").onclick=()=>{open("冒険管理局");facilityArt("N06");body.append(el("p","死亡時は難易度に応じて所持品を失います。EASYではロストなしも選択できます。倉庫・預金は保護されます。"),button("JSONを書き出す",()=>download(getState(),getSlot())),button("タイトルへ",showTitle))};

return {renderHub,hubAction,research,canViewDex};
}
root.CapyHubUI=init;
})(globalThis);
