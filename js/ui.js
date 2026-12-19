(function(){
"use strict";
const E=CapyEngine.init(CAPY_MASTER),D=CapyEngine, $=id=>document.getElementById(id),canvas=$("map"),ctx=canvas.getContext("2d");
let store;try{store=CapySave(localStorage,E)}catch{store=CapySave({getItem:()=>null,setItem:()=>{throw Error("storage")},removeItem:()=>{}},E)}
const G=E.G;
let lastActionEvents=[];
let state=null,slot=1,busy=false,importSlot=1,saveError=false,autoToken=0;
const names=["上","右上","右","右下","下","左下","左","左上"];
const modal=$("modal"),body=$("modalBody");
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=CapyI18n.t(txt);if(cls)n.className=cls;return n};
let modalBack=null;
const button=(txt,fn,cls)=>{const b=el("button",txt,cls);b.type="button";b.addEventListener("click",fn);if(["戻る","持ち物へ戻る","元の一覧へ戻る","鍛冶へ戻る","銀行へ戻る"].includes(txt)&&!modalBack&&modal.open)setModalBack(fn);return b};
// All display keys are resolved centrally; unknown/practice items never request a unique sprite.
function icon(key,group="dots",cls="asset-icon"){
 const src=CapyArt.source(key,group);if(!src)return null;
 const img=el("img",undefined,cls);img.alt=CapyI18n.t("");img.decoding="async";img.loading="lazy";
 img.onerror=()=>{img.hidden=true;img.onerror=null};img.src=src;return img;
}
function addIcon(node,key){const img=icon(key);if(img)node.prepend(img);return node}
function setupArt(){
 const title=icon("title/background","title","title-image");if(title){title.loading="eager";title.hidden=true;title.onload=()=>{title.hidden=false;$("titleArt").classList.toggle("has-title-art",true)};$("titleArt").append(title);if(title.complete&&title.naturalWidth)title.onload()}
 const serviceNodes={warehouse:"warehouse",bank:"bank",shop:"shop",forge:"forge",dex:"research",dungeons:"enterDungeon"};
 for(const npc of E.master.npcs){const id=serviceNodes[npc.service];if(id)addIcon($(id),npc.asset_key)}
 addIcon($("hubBag"),"items/FO04");
 addIcon($("management"),E.master.npcs.find(n=>n.service==="dungeons")?.asset_key);
 addIcon($("floorShop"),"common/shop");addIcon($("goldLabel"),"common/gold");
}
let detailUI;
let fxStorage;try{fxStorage=localStorage}catch{}
const feedback=CapyEffects.create({storage:fxStorage});
let visual=null,frameRequest=null,fxLabels=[];
const reduced=()=>feedback.get().reduced||globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches===true;
function clearEffects(){
 visual=null;fxLabels=[];if(frameRequest!==null){globalThis.cancelAnimationFrame?.(frameRequest);frameRequest=null}
 $("fxLayer").replaceChildren();$("fxNotice").replaceChildren();
}
function settings(){
 open("効果音・演出設定");const p=feedback.get();
 const check=(label,key,disabled=false)=>{const row=el("label",undefined,"fx-field"),input=el("input");input.type="checkbox";input.checked=p[key];input.disabled=disabled;input.onchange=()=>{feedback.set({[key]:input.checked});if(key==="reduced"&&input.checked){stopCameraMotion();clearEffects();draw()}if(key==="sound"&&input.checked){feedback.unlock();feedback.sound("pickup")}if(key==="vibration"&&input.checked)feedback.vibrate("pickup")};row.append(input,el("span",label));body.append(row)};
 check("効果音", "sound",!feedback.supportsAudio);
 const row=el("label",undefined,"fx-field"),range=el("input"),value=el("span",p.volume+"%");range.type="range";range.min="0";range.max="100";range.step="5";range.value=String(p.volume);range.disabled=!feedback.supportsAudio;
 range.oninput=()=>{const n=feedback.set({volume:Number(range.value)}).volume;value.textContent=CapyI18n.t(n+"%")};row.append(el("span","音量"),range,value);body.append(row);
 body.append(button("音を試す",()=>{feedback.unlock();feedback.sound("pickup")}));
 check("バイブレーション","vibration",!feedback.supportsVibration);check("演出を控えめにする","reduced");
 if(!feedback.supportsVibration)body.append(el("small","この端末は振動に対応していません。"));
 if(!feedback.supportsAudio)body.append(el("small","この環境では効果音を再生できません。"));
 body.append(el("small","音・振動の設定は端末に保存されます。ゲームのターンには影響しません。"),button("閉じる",close,"primary"));
}
for(const id of ["titleFx","hubFx","gameFx"])$(id).onclick=settings;
function revealEnemies(s){return !E.S.has(s.player,"seal")&&!E.S.has(s.player,"blind")&&E.G.has(s.player,"reveal_enemies")}
function actionFeedback(s,a){
 feedback.unlock();return E.actWithEffects(s,a);
}
function animateFeedback(events,s,before){
 clearEffects();const map=s.map;
 const filtered=CapyEffects.select(events,{map,beforeMap:before?.map,beforeVisible:before?.visible,afterVisible:visible,beforeReveal:before?.reveal,afterReveal:revealEnemies(s),idx:D.idx,view});
 feedback.cue(filtered);
 const text=CapyEffects.message(filtered);
 if(text){const n=el("div",text,"fx-toast"+(reduced()?" fx-reduced":""));if(modal.open)body.prepend(n);else $("fxNotice").append(n)}
 if($("game").hidden||!view||cameraState!==s)return;
 const still=reduced();
 for(const d of CapyEffects.damageLabels(filtered)){
  const n=el("span",(d.critical?"会心 ":"")+String(d.amount),"fx-number "+(d.player?"fx-player":"fx-enemy")+(still?" fx-reduced":""));
  fxLabels.push({node:n,x:d.x,y:d.y});placeLabel(n,d.x,d.y);$("fxLayer").append(n);
 }
 const attack=filtered.find(e=>e.type==="attack"&&e.x===s.player.x&&e.y===s.player.y),hits=filtered.filter(e=>e.type==="damage");
 if(!still&&(attack||hits.length)&&typeof globalThis.requestAnimationFrame==="function"){
  visual={state:s,map,attack,hits,start:globalThis.performance?.now?.()??Date.now(),elapsed:0};let last=-100;
  const tick=now=>{frameRequest=null;if(!visual||visual.state!==state||visual.map!==state.map||$("game").hidden){visual=null;return}
   visual.elapsed=now-visual.start;if(visual.elapsed>=150){visual=null;draw();return}
   if(visual.elapsed-last>=30){last=visual.elapsed;draw()}frameRequest=globalThis.requestAnimationFrame(tick)};
  draw();frameRequest=globalThis.requestAnimationFrame(tick);
 }
}
function frameEffect(){
 if(!visual||visual.state!==state||visual.map!==state.map)return null;
 const dt=Math.max(0,visual.elapsed),a=visual.attack,offset=a?D.DIRS[a.dir].map(v=>v*4*Math.sin(Math.PI*Math.min(1,dt/135))):[0,0];
 return {offset,swing:a?{dir:a.dir,elapsed:dt}:null,playerFlash:dt<95&&visual.hits.some(h=>h.player),enemyFlash:new Set(dt<95?visual.hits.filter(h=>!h.player).map(h=>h.uid):[])};
}
let introOpen=false;
function setModalBack(fn){modalBack=fn||null;const b=$("closeModal");b.textContent=modalBack?"← "+CapyI18n.t("戻る"):"×";b.setAttribute("aria-label",CapyI18n.t(modalBack?"戻る":"閉じる"));b.classList?.toggle("modal-back",!!modalBack)}
function open(title,back=null){setModalBack(back);modal.classList.remove?.("shop-open");modal.classList.remove?.("inventory-open");stopCameraMotion();draw();holdInput?.interrupt();introOpen=false;$("closeModal").hidden=false;detailUI?.dispose();autoToken++;$("modalTitle").textContent=CapyI18n.t(title);body.replaceChildren();body.scrollTop=0;if(!modal.open)modal.showModal()}
function openChild(title){
 if(!modal.open){open(title);return close}
 const prior={title:$("modalTitle").textContent,nodes:Array.from(body.children),scroll:body.scrollTop||0,back:modalBack,shop:modal.classList.contains?.("shop-open"),inventory:modal.classList.contains?.("inventory-open")};
 const restore=()=>{open(prior.title,prior.back);$("modalTitle").textContent=prior.title;body.replaceChildren(...prior.nodes);modal.classList.toggle("shop-open",!!prior.shop);modal.classList.toggle("inventory-open",!!prior.inventory);body.scrollTop=prior.scroll};
 open(title,restore);return restore;
}
function close(){setModalBack(null);introOpen=false;$("closeModal").hidden=false;detailUI?.dispose();if(modal.open)modal.close();flushCameraResize()}
modal.addEventListener("cancel",e=>{if(introOpen||modalBack){e.preventDefault();if(!introOpen)modalBack();return}detailUI?.dispose()});modal.addEventListener("close",()=>{if(!modal.open){detailUI?.dispose();flushCameraResize()}});
$("closeModal").onclick=()=>{if(!introOpen){if(modalBack)modalBack();else close()}};
function confirmAction(message,yes,no){open("確認",no||null);body.append(el("p",message),button("確定する",()=>{close();yes()},"primary"),button("キャンセル",()=>{close();no?.()}))}
function showIntro(){if(!state||!E.Tutorial.active(state)||state.lesson.introSeen||state.phase!=="playing")return;open("かぴばらといっしょ");introOpen=true;$("closeModal").hidden=true;body.append(el("p","温泉が大好きな、かぴばら。"),el("p","どこか遠くに、とても気持ちのいい秘湯があるそうです。"),el("p","道具を集め、装備を強くしながら、かぴばらと一緒に冒険へ出かけましょう。"),el("p","まずは、おさんぽ広場で冒険の練習から。"),button("おさんぽを始める",()=>{E.act(state,{type:"tutorialIntro"});close();persist();render()},"primary"))}
function status(t){$("saveStatus").textContent=CapyI18n.t(t);$("saveStatus").classList.toggle("danger",saveError)}
function persist(){try{store.write(slot,state);saveError=false;status("自動セーブ済み")}catch{saveError=true;status("保存不可・JSON書出を推奨")}}
function showTitle(){stopCameraMotion();cameraTarget=null;enemyFacings=new Map();$("logHistory").hidden=true;$("logToggle").textContent="▼";$("logToggle").setAttribute("aria-expanded","false");clearEffects();holdInput?.interrupt();autoToken++;state=null;cameraState=null;cameraMap=null;visible=null;view=null;lastPosition=null;itemMemory.clear();close();$("game").hidden=true;$("hub").hidden=true;$("titleScreen").hidden=false;renderSlots()}
function renderSlots(){
 $("slots").replaceChildren();for(let i=1;i<=E.c.save.slots;i++){
  const r=store.load(i),s=r.state,row=el("div",undefined,"slot"),info=el("div"),acts=el("div",undefined,"slot-actions");
  info.append(el("strong","スロット "+i),el("small",s?(s.phase==="hub"?"拠点 · "+s.gold+" G":s.phase==="playing"? E.definition(s).name+" "+s.floor+"F · Lv."+s.player.level+" · "+s.turn+"ターン":s.phase==="cleared"?"攻略完了":"探索終了")+(r.recovered?"（予備復元）":"")+(r.migrated?"（旧版から引継ぎ）":""):r.damaged?"破損データあり":r.unavailable?"保存領域利用不可":"記録なし"));
  if(s)acts.append(button("図鑑",()=>hubUI.research("dex",0,0,E.Tutorial.active(s)?s.lesson.backup:s)),button(s.phase==="playing"||s.phase==="hub"?"続き":"結果",()=>start(i,s), "primary"));
  else if(!r.damaged)acts.append(button("図鑑",()=>hubUI.research("dex",0,0,E.create(1))),button("開始",()=>start(i,E.createNewGame()),"primary"));
  acts.append(button("管理",()=>manage(i,r)));
  row.append(info,acts);$("slots").append(row);
 }
}
function manage(i,r){
 open("スロット "+i);const wrap=el("div",undefined,"modal-buttons");
 if(r.state)wrap.append(button("JSONを書き出す",()=>download(r.state,i)));
 wrap.append(button("JSONから読み込む",()=>{importSlot=i;$("importInput").click()}));
 if(r.state||r.damaged)wrap.append(button("新しく始める",()=>{confirmAction("このスロットの既存データを削除します。よろしいですか？",()=>{try{store.clear(i);start(i,E.createNewGame())}catch{open("保存領域を操作できません。")}},()=>manage(i,r))}));
 body.append(wrap);
}
function download(s,i){const blob=new Blob([JSON.stringify(s)],{type:"application/json"}),url=URL.createObjectURL(blob),a=el("a");a.href=url;a.download="capybara_p3a1_slot"+i+".json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)}
$("importInput").onchange=async e=>{const f=e.target.files[0],targetSlot=importSlot;e.target.value="";if(!f)return;try{if(f.size>store.maxImportBytes)throw Error("ファイルが大きすぎます");const s=store.decode(await f.text());confirmAction("スロット "+targetSlot+" に上書きしますか？",()=>{try{store.write(targetSlot,s);close();renderSlots()}catch(err){open("保存領域を操作できません。");body.append(el("p",err.message))}},()=>manage(targetSlot,store.load(targetSlot)))}catch(err){open("確認");body.append(el("p",err.message),button("戻る",()=>manage(targetSlot,store.load(targetSlot))))}};
function start(i,s){clearEffects();slot=i;state=s;$("titleScreen").hidden=true;close();persist();if(s.phase==="hub"){showHub();return}$("hub").hidden=true;$("game").hidden=false;render();if(s.phase!=="playing")result();else showIntro()}
const art=CapyArt(()=>{if(state&&!$("game").hidden)draw()});
detailUI=CapyDetailUI({E,G,el,button,open,body,modal,getState:()=>state,activeOps:()=>activeOps});
const hubUI=CapyHubUI({bulkSale,actionFeedback,animateFeedback,detailUI,addIcon,E,G,$,body,el,button,open,openChild,close,persist,render,showTitle,download,itemRow,getState:()=>state,getSlot:()=>slot,getSaveError:()=>saveError,showIntro,confirmAction});
const renderHub=(...args)=>hubUI.renderHub(...args),hubAction=(...args)=>hubUI.hubAction(...args);
function showHub(){stopCameraMotion();cameraTarget=null;enemyFacings=new Map();$("logHistory").hidden=true;$("logToggle").textContent="▼";$("logToggle").setAttribute("aria-expanded","false");clearEffects();holdInput?.interrupt();$("titleScreen").hidden=true;$("game").hidden=true;$("hub").hidden=false;close();renderHub()}
const activeOps={break_objects:"正面の障害物・罠を破壊",ice_resist:"氷結耐性",lightning_resist:"雷鳴耐性",magic_resist:"魔力耐性",wall_walk:"壁通過（直交）",water_walk:"水面歩行（直交）",arc3:"正面3方向",pierce:"2マス貫通",all8:"周囲攻撃",crit_add:"会心率増加",sure_hit:"必中",extra_attack:"追加攻撃",drain:"吸収",heal_on_hit:"命中回復",xp_mult:"経験値倍率",gold_mult:"G倍率",ignore_def:"防御無視",drop_mult:"ドロップ倍率",hunger_mult:"満腹消費倍率",physical_resist:"物理耐性",all_resist:"被ダメージ軽減",evade_add:"回避率増加",regen_mult:"自然回復倍率",regen_add:"自然回復増加",revive_once:"身代わり",status_resist:"状態異常耐性",status_resist_poison:"毒耐性",status_resist_sleep:"睡眠耐性",status_resist_paralyze:"麻痺耐性",status_resist_confusion:"混乱耐性",status_resist_slow:"鈍足耐性",immune:"無効化（一部効果は次工程）",fire_resist:"火傷軽減",reveal_traps:"罠発見",trap_immune:"罠無効",warp_immune:"転移無効",explosion_resist:"爆発耐性",ranged_resist:"遠隔攻撃・矢の罠耐性",reflect:"反射",dig:"掘削",knockback_chance:"吹き飛ばし",knockback_immune:"吹き飛ばし無効",reveal_enemies:"敵位置表示",reveal_items:"道具位置表示",reveal_stairs:"階段位置表示",corridor_vision:"通路視界拡張",enemy_detection_mult:"敵の索敵低下",speed:"追加行動",extra_turn_chance:"追加行動確率",throw_pierce:"投擲貫通",identify:"自動識別",...Object.fromEntries(Object.entries(E.S.labels).map(([id,label])=>[id,label+"付与"]))};
const itemDetail=i=>{if(i.identified===false)return G.practice(i)?"正体が分からない練習用の薬。識別練習の巻物で調べよう。":"未識別：効果・強化値・呪い・祝福は不明";const d=E.get(i.id);return [G.gear(i.id)?E.c.rarities[d.rarity].name+" · 性能 "+Math.round(G.power(i)*10)/10+(i.marks.length?" · 印 "+i.marks.join(""):""):d.effects?.map(e=>e.op==="heal"?"HP +"+e.value:e.op==="hunger"?"満腹度 +"+e.value:e.op==="devour"?"永続成長素材":e.op==="attribute"?"属性石":e.op==="return"?"緊急帰還":e.op==="status"?E.S.labels[e.value[0]]+" "+e.value[1]+"T":e.op==="poison"?"毒 "+e.value+"T":e.op==="cure"?"状態回復":e.op==="max_hp"?"最大HP +"+e.value:e.op==="strength"?"ちから +"+e.value:e.op==="heal_full"?"HP全回復":e.op==="hunger_full"?"満腹度全回復":e.op==="restore_strength"?"ちから回復":e.op==="reveal_traps"?"罠発見":e.op==="uncurse"?"解呪":e.op==="attack_mult"?"攻撃力 ×"+e.value:e.op==="defense_mult"?"防御力 ×"+e.value:e.op==="duration"?e.value+"T":E.J.isPot(i)&&!E.R.canUse(i.id)?({store:"収納",merge:"割ると合成",enhance:"階移動で強化",weaken:"階移動で弱化",change:"投入時に変化",curse:"投入時に呪い",uncurse:"投入時に解呪",warehouse:"倉庫転送",absorb_monster_skill:"敵能力を吸収",summon:"魔物召喚",curse_protect:"収納品保護",capacity:"容量 "+e.value,identify:"識別",bless:"祝福"})[e.op]||"効果あり":E.Q.staffHandlers[e.op]||E.Q.throwHandlers[e.op]?({damage:"攻撃力 ×"+e.value,knockback:"吹き飛ばし "+e.value+"マス",swap:"場所替え",pull:"引き寄せ",warp:"階段へ転移",decoy:"身代わり "+e.value+"T",transform:"敵変化",monster_rank:"敵ランク "+e.value,area:"周囲 "+e.value+"マス",pierce:"貫通"})[e.op]||"効果あり":E.R.handlers[e.op]?({identify:"識別",bless:"祝福",enhance_weapon:"武器強化",enhance_shield:"盾強化",mark:"印付与",merge:"装備合成",remove_mark:"印消去",reveal_floor:"地形と罠を発見",remove_traps:"罠消去",spawn_traps:"罠生成",gather_items:"道具集結",room_status:"部屋内 "+E.S.labels[e.value?.[0]],room_damage:"部屋内 攻撃力 ×"+e.value,safe_tile:"聖域",summon:"魔物召喚",warp:"転移",stairs_reveal:"階段探索",stairs_warp:"階段転移",floor_jump:e.value==="last"?"最終階転移":e.value+"階跳躍",curse_item:"呪い付与",change_item:"道具変化",send_warehouse:"倉庫転送",heal_player:"HP全回復"})[e.op]||"効果あり":"未接続効果").join(" / ")||"",(G.practice(i)?.description||d.description)].filter(Boolean).join(" / ")};
function itemRow(i,buttons,back){if(back){const b=detailUI.itemButton(i,back);if(b)buttons=[...buttons,b]}const row=el("div",undefined,"item-row"),info=el("div"),name=el("div",G.name(i),"equipment-name");if(i.identified!==false&&G.gear(i.id))name.style.color=E.c.rarities[E.get(i.id).rarity].color;addIcon(name,CapyArt.itemKey(i,E));info.append(name,el("small",itemDetail(i)));if(i.locked)info.append(el("small","ロック中"));if(E.master.evolutions.some(r=>r.source===i.id)&&i.identified!==false)info.append(el("small","固有進化可能"));if(i.identified!==false&&G.gear(i.id)){const eff=G.effects(i);const implemented=eff.filter(e=>Object.hasOwn(activeOps,e.op)),pending=eff.filter(e=>!Object.hasOwn(activeOps,e.op));if(implemented.length)info.append(el("small",implemented.map(e=>activeOps[e.op]).join("、")));if(pending.length)info.append(el("small","未接続効果："+pending.map(e=>e.op).join("、"),"pending"))}if(state&&G.occupied(state.player).includes(i))row.classList.add("equipped");const actions=el("div",undefined,"item-actions");for(const b of buttons)actions.append(b);row.append(info,actions);return row}
function potMenu(pot,execute){
 openChild(G.name(pot));const contents=el("div",undefined,"modal-list"),op=E.J.op(pot),hub=state.phase==="hub";
 if(pot.contents.length)for(const i of pot.contents)contents.append(itemRow(i,E.J.preserving(pot)?[button("取り出す",()=>execute({type:"potWithdraw",uid:pot.uid,target:i.uid}))]:[]));
 else contents.append(el("p","中身はありません。"));
 if(pot.captured.length)for(const [index,id] of pot.captured.entries()){const row=el("div",undefined,"item-row");row.append(el("div",E.get(id).name+"："+E.F.label(id)));if(!hub)row.append(button("発動",()=>skillDirection(id,dir=>execute({type:"potRelease",uid:pot.uid,index,dir}))));contents.append(row)}
 body.append(contents);
 if(E.J.deferred.has(op))body.append(el("p","この効果は識別・祝福工程で実装予定です。"));
 if(E.J.free(pot)>0&&E.J.insertOps.has(op)){
  const candidates=state.player.bag.filter(i=>E.J.canInsert(state,pot,i));
  if(candidates.length)body.append(button("入れる",()=>{openChild(G.name(pot)+"：入れる道具");for(const i of candidates)body.append(itemRow(i,[button("入れる",()=>{const apply=()=>execute({type:"potInsert",uid:pot.uid,target:i.uid});if(op==="change")confirmAction(G.name(i)+"を別の道具1個に変化させますか？",apply,()=>potMenu(pot,execute));else apply()})]));body.append(button("戻る",()=>potMenu(pot,execute)))}));
  else body.append(el("small","入れられる道具がありません。"));
 }
 if(!hub&&E.J.free(pot)>0&&["heal_full","summon","absorb_monster_skill"].includes(op))body.append(button(op==="absorb_monster_skill"?"吸収する":"使う",()=>{if(op==="absorb_monster_skill")directionTarget(pot,"potUse",execute);else execute({type:"potUse",uid:pot.uid})}));
 if(pot.id==="PO12")body.append(button("持ち物へ戻る",showBag));else body.append(button("壺を割る",()=>{confirmAction("壺を割りますか？ 中身は"+(hub?"持ち物":"床")+"に出ます。"+(op==="merge"?"合成素材は消費されます。"+(pot.contents.length>1&&!E.Tutorial.active(state)?" 料金500 G。":""):op==="absorb_monster_skill"?"吸収能力は失われます。":""),()=>execute({type:"potBreak",uid:pot.uid}),()=>potMenu(pot,execute))}),button("持ち物へ戻る",showBag));
}
function directionPad(execute){const pad=el("div",undefined,"direction-pad");for(const dir of [7,0,1,6,null,2,5,4,3]){if(dir===null){pad.append(el("span","·"));continue}const b=button(names[dir],()=>execute(dir));b.dataset.arrow=["↑","↗","→","↘","↓","↙","←","↖"][dir];pad.append(b)}return pad}
function skillDirection(id,execute){
 if(!E.F.needsDir(id)){execute(undefined);return}
 openChild(E.F.label(id)+"：方向選択");const pad=directionPad(dir=>execute(dir));
 body.append(pad,button("キャンセル",close))
}
function directionTarget(i,type,execute){
 openChild(G.name(i)+"：方向選択");const pad=directionPad(dir=>execute({type,uid:i.uid,dir}));
 body.append(pad,button("持ち物へ戻る",showBag))
}
function scrollTarget(i,op,execute){
 openChild(G.name(i)+"：対象選択");const list=el("div",undefined,"modal-list"),targets=E.R.candidates(state,op).filter(t=>t.uid!==i.uid);
 function finish(target,extra={}){execute({type:"use",uid:i.uid,target:target.uid,...extra})}
 for(const t of targets)list.append(itemRow(t,[button("選択",()=>{
  if(op==="merge"){const chooseMaterial=()=>{openChild("合成する素材を選択");const choices=el("div",undefined,"modal-list");for(const m of E.R.materials(state,t))choices.append(itemRow(m,[button("合成（素材消費）",()=>{confirmAction(G.name(t)+"に"+G.name(m)+"を合成します。素材はなくなります。"+(E.Tutorial.active(state)?"":" 料金500 G。"),()=>finish(t,{material:m.uid}),chooseMaterial)})]));body.append(choices,button("戻る",()=>scrollTarget(i,op,execute)))};chooseMaterial()}
  else if(op==="remove_mark"){openChild("消去する印を選択");for(const mark of t.marks)body.append(button("印「"+mark+"」を消去",()=>{confirmAction("印「"+mark+"」を消去しますか？",()=>finish(t,{mark}),()=>scrollTarget(i,op,execute))}));body.append(button("戻る",()=>scrollTarget(i,op,execute)))}
  else finish(t)
 })]));
 if(!targets.length)list.append(el("p","使用できる対象がありません。"));
 body.append(list,button("持ち物へ戻る",showBag))
}
const bagNames={weapon:"武器",shield:"盾",accessory:"足輪",food:"食べ物・薬",ranged:"遠距離",special:"特殊",medicine:"薬",scroll:"巻物",staff:"杖",pot:"壺",throw:"投擲物",material:"素材",meat:"肉"};
let bagTab="weapon";
function showBag(){const P=state.player,hub=state.phase==="hub";if(!G.categories.includes(bagTab))bagTab="weapon";open("持ち物 "+G.count(P)+"/"+(G.categories.reduce((n,t)=>n+G.slots(t),0)));modal.classList.add?.("inventory-open");const tabs=el("div",undefined,"inventory-tabs");for(const t of G.categories){const b=button(bagNames[t]+" "+G.count(P,t)+"/"+G.slots(t),()=>{bagTab=t;showBag()},t===bagTab?"selected":"");b.setAttribute("aria-pressed",String(t===bagTab));tabs.append(b)}body.append(tabs,button("自動合成："+(P.autoMerge===false?"OFF":"ON"),()=>{E.act(state,{type:"autoMergeToggle"});persist();showBag()}));if(state.militaryStock?.length||state.dungeon==="D08"&&!hub||hub&&(state.militaryStone?.weapon||state.militaryStone?.shield))body.append(button("戦利品 "+(state.militaryStock?.length||0),stockMenu,"primary"));const list=el("div",undefined,"modal-list");const execute=a=>{if(hub)hubAction(a,showBag);else{close();if(!manual(a)){showBag();body.prepend(el("div","実行できません。対象や未精算品を確認してください。","modal-msg"))}}};
 for(const [k,i] of Object.entries(P.equipment)){if(!i||G.type(i.id)!==bagTab)continue;if(i.cursed){list.append(itemRow(i,[el("small","呪いで外せない","pending")],showBag));continue}list.append(itemRow(i,[...(!E.Tutorial.active(state)&&["weapon","shield"].includes(G.type(i.id))&&!i.militaryLoan?[button("合成",()=>mergeMenu(i,execute))]:[]),...(!E.Tutorial.active(state)&&!i.militaryLoan?[button(i.locked?"ロック解除":"ロック",()=>{E.act(state,{type:"lockGear",uid:i.uid});persist();showBag()})]:[]),button((k==="weapon"?"武器":k==="shield"?"盾":k==="ring1"?"足輪1":"足輪2")+"を外す",()=>execute({type:"unequip",slot:k}))],showBag));}
 for(const i of P.bag){const t=G.type(i.id),actions=[];if(G.group(i.id)!==bagTab)continue;if(i.shopUnpaid){list.append(itemRow(i,[el("small","未精算・商店で支払または返却","pending")]));continue}if(G.gear(i.id)){if(!E.Tutorial.active(state)&&["weapon","shield"].includes(t)&&i.identified&&!i.cursed&&!i.militaryLoan)actions.push(button("合成",()=>mergeMenu(i,execute)));if(!hub&&state.dungeon==="D08"&&i.militaryLoot)actions.push(button("戦利品へ戻す",()=>execute({type:"stockReturn",uid:i.uid})));for(const slot of t==="accessory"?["ring1","ring2"]:[t])actions.push(button(slot==="ring1"?"足輪1":slot==="ring2"?"足輪2":"装備",()=>execute({type:"equip",uid:i.uid,slot})))}else if((!hub||["SC03","PO09","SC08","PO03","SC04","PO07"].includes(i.id))&&E.itemsApi.canUse(i.id)&&!(i.cursed&&i.identified!==false))actions.push(button("使う",()=>{const op=i.identified===false?null:E.R.targetOp(i.id);if(op)scrollTarget(i,op,execute);else execute({type:"use",uid:i.uid})}));if(i.id==="PO12"){if(i.identified===false)actions.push(button("試す（空き1枠消費）",()=>execute({type:"potProbe",uid:i.uid})));else if(!i.cursed)actions.push(button("壺を開く",()=>potMenu(i,execute)));else actions.push(button("壺を割る",()=>{confirmAction("呪われた壺を割りますか？",()=>execute({type:"potBreak",uid:i.uid}),showBag)}))}if(!hub&&E.Q.canCast(i.id)&&(i.identified===false||i.charges>0&&!i.cursed))actions.push(button("振る",()=>directionTarget(i,"cast",execute)));if(!hub&&E.Q.canThrow(i.id)&&!(i.identified!==false&&i.cursed))actions.push(button("投げる",()=>directionTarget(i,"throw",execute)));if(!E.Tutorial.active(state)){if(G.gear(i.id))actions.push(button(i.locked?"ロック解除":"ロック",()=>{E.act(state,{type:"lockGear",uid:i.uid});persist();showBag()}));if(G.edible(i))actions.push(button("食べる",()=>confirmAction(G.name(i)+"を全部食べて永久強化しますか？",()=>execute({type:"devour",items:[{uid:i.uid,qty:i.qty}]}),showBag)));if(!hub&&!i.locked&&!i.militaryLoot&&!i.militaryLoan)actions.push(button("床に置く",()=>{if(i.qty===1){confirmAction(G.name(i)+"を床に置きますか？",()=>execute({type:"dropItem",uid:i.uid}),showBag);return}const back=openChild("床に置く"),q=el("input");q.type="number";q.min=1;q.max=i.qty;q.value=1;body.append(itemRow(i,[q]),button("確定",()=>{const qty=Number(q.value);if(Number.isInteger(qty)&&qty>=1&&qty<=i.qty)confirmAction(G.name({...i,qty})+"を床に置きますか？",()=>execute({type:"dropItem",uid:i.uid,qty}),showBag)}),button("戻る",back))}))}list.append(itemRow(i,actions,showBag))}
 if(!E.Tutorial.active(state)&&P.bag.some(i=>G.group(i.id)===bagTab&&G.edible(i)))body.append(button("まとめて食べる",()=>devourMenu(P.bag.filter(i=>G.group(i.id)===bagTab&&G.edible(i)),execute)));if(!G.count(P,bagTab))list.append(el("p","持ち物はありません。"));body.append(list)}
function bulkSale(items,execute,field,restore=null){
 const back=restore||openChild("一括売却");if(restore)open("一括売却",restore);const rows=[],preview=el("p");
 function selected(){return rows.map(([i,q])=>({uid:i.uid,qty:Math.min(i.qty,Math.max(0,Math.floor(Number(q.value)||0)))})).filter(x=>x.qty>0)}
 function update(){const entries=selected(),total=entries.reduce((n,x)=>n+G.saleValue({...items.find(i=>i.uid===x.uid),qty:x.qty}),0);preview.textContent=CapyI18n.t("売却合計 "+total+" G")}
 for(const i of items){const q=el("input");q.type="number";q.min=0;q.max=i.qty;q.value=0;q.oninput=update;rows.push([i,q]);body.append(itemRow(i,[q]))}
 update();body.append(button("全選択",()=>{for(const [i,q] of rows)q.value=i.qty;update()}),preview,button("売却",()=>{const chosen=selected();if(chosen.length)confirmAction(preview.textContent,()=>execute({type:field?"shopSellBatch":"sellBatch",items:chosen}),()=>bulkSale(items,execute,field,back))}),button("戻る",back))
}
function devourMenu(items,execute){openChild("まとめて食べる");const checks=[];for(const i of items){const q=el("input");q.type="number";q.min=0;q.max=i.qty;q.value=i.qty;checks.push([i,q]);body.append(itemRow(i,[q]))}body.append(el("p","数量を指定。捕食の成長は死亡しても残ります。満腹度は回復しません。"),button("食べる",()=>{const selected=checks.map(([i,q])=>({uid:i.uid,qty:Math.min(i.qty,Math.max(0,Math.floor(Number(q.value)||0)))})).filter(x=>x.qty>0);if(selected.length)confirmAction(selected.reduce((n,i)=>n+i.qty,0)+"個を捕食しますか？",()=>execute({type:"devour",items:selected}),()=>devourMenu(items,execute))}),button("戻る",showBag))}
function mergeMenu(base,execute){openChild("一括合成");body.append(itemRow(base,[]),el("p","素材の装備を消費します。印は引き継ぎません。"));const choices=state.player.bag.filter(i=>G.mergeEligible(base,i)),checks=[],preview=el("p");function update(){let plus=base.plus,n=0;for(const [i,b] of checks)if(b.checked){if(plus>=G.cap(base)){b.checked=false;continue}plus=G.mergedPlus({...base,plus},i);n++}const result=G.mergePreview(base,checks.filter(x=>x[1].checked).map(x=>x[0]));preview.textContent=CapyI18n.t("素材 "+n+"個 / +"+base.plus+" → +"+plus+" / 無料")+" / "+CapyI18n.t("性能 "+Math.round(G.power(base))+" → "+result.power)+" / "+CapyI18n.t("上限超過 "+result.wasted)+" / "+CapyI18n.t("印は変化しません。")}for(const i of choices){const b=el("input");b.type="checkbox";b.onchange=update;checks.push([i,b]);body.append(itemRow(i,[b]))}update();if(!choices.length)body.append(el("p","使用可能な素材がありません。"));body.append(button("素材を一括選択",()=>{for(const [,b] of checks)b.checked=true;update()}),preview,button("一括合成",()=>{const materials=checks.filter(x=>x[1].checked).map(x=>x[0].uid);if(materials.length)confirmAction(preview.textContent,()=>execute({type:"mergeBatch",uid:base.uid,materials}),()=>mergeMenu(base,execute))}),button("持ち物へ戻る",showBag))}
let stockType="weapon",stockPage=0;
function stockMenu(){const hub=state.phase==="hub",stock=state.militaryStock||[];open(hub?"戦利品の清算":"戦利品");modal.classList.add?.("inventory-open");const run=a=>{if(hub)hubAction(a,stockMenu);else{close();if(manual(a)&&state.phase==="playing")stockMenu()}};body.append(el("p","武器 "+stock.filter(i=>G.type(i.id)==="weapon").length+" / 盾 "+stock.filter(i=>G.type(i.id)==="shield").length));
 const tabs=el("div",undefined,"inventory-tabs");for(const t of ["weapon","shield"])tabs.append(button(bagNames[t],()=>{stockType=t;stockPage=0;stockMenu()},t===stockType?"selected":""));body.append(tabs);
 if(hub&&state.militaryStone?.[stockType]){const a=el("select");for(const [k,v] of Object.entries(E.c.attributes)){const opt=el("option",v.name);opt.value=k;a.append(opt)}body.append(el("p","攻略報酬：対応する進化石を1個選択"),a,button("受け取る",()=>run({type:"stockStone",category:stockType,attribute:a.value})))}
 const items=stock.filter(i=>G.type(i.id)===stockType),groups=new Map();for(const i of items){const key=[i.id,i.plus,i.attribute,i.marks.join(","),i.cursed,i.identified,i.blessed].join("|");if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i)}const ordered=[...groups.values()].sort((a,b)=>G.power(b[0])-G.power(a[0]));
 const selected=new Map(),inputs=new Map(),targets=G.all(state.player).filter(i=>G.type(i.id)===stockType&&i.identified&&!i.cursed&&!i.locked&&!i.militaryLoan&&i.plus<G.cap(i)),target=el("select");if(hub){for(const i of targets){const o=el("option",G.name(i)+" / "+(G.cap(i)-i.plus));o.value=i.uid;target.append(o)}body.append(el("p","選んだ個数を倉庫へ送るか、強化素材にします。"),target)}
 const list=el("div",undefined,"modal-list"),count=el("p"),summary=()=>count.textContent=CapyI18n.t("選択")+" "+[...selected.values()].reduce((n,a)=>n+a.length,0);body.append(count);
 // grouped rows, selection kept within the current screen; one confirmation per atomic batch
 for(const group of ordered){const i=group[0],qty=el("input");qty.type="number";qty.min=0;qty.max=group.length;qty.value=0;qty.inputMode="numeric";qty.setAttribute("aria-label",CapyI18n.t("選択数"));inputs.set(i.uid,qty);qty.onchange=()=>{const n=Math.max(0,Math.min(group.length,Math.floor(Number(qty.value)||0)));qty.value=n;selected.set(i.uid,group.slice(0,n));summary()};const row=itemRow(i,[button("取り出す",()=>run({type:"stockWithdraw",uid:i.uid}))]);row.firstChild.append(el("small","×"+group.length));if(hub)row.append(qty);list.append(row)}
 if(!items.length)list.append(el("p","戦利品はありません。"));body.append(list);
 const uids=()=>[...selected.values()].flat().map(i=>i.uid);
 if(hub){const quick=button("低レア素材を自動選択",()=>{const base=targets.find(i=>i.uid===Number(target.value));if(!base)return;let remaining=G.cap(base)-base.plus;selected.clear();for(const inp of inputs.values())inp.value=0;for(const group of ordered.slice().reverse()){const i=group[0];if(!["C","U","R","E"].includes(E.get(i.id).rarity))continue;const n=Math.min(remaining,group.length);if(n){selected.set(i.uid,group.slice(0,n));inputs.get(i.uid).value=n;remaining-=n}if(!remaining)break}summary()});body.append(quick);const actionBar=el("div",undefined,"stock-actions");const go=(type)=>{const a=uids();if(!a.length)return;const uid=Number(target.value),base=targets.find(i=>i.uid===uid);if(type==="stockMerge"&&(!base||a.length>G.cap(base)-base.plus)){count.textContent=CapyI18n.t("強化上限を超えます。素材数を減らしてください。");return}confirmAction((type==="stockMerge"?"強化":type==="stockWarehouse"?"倉庫へ":"破棄")+" "+a.length+"個。実行しますか？",()=>run({type,uids:a,uid}),stockMenu)};actionBar.append(button("倉庫へ",()=>go("stockWarehouse")),button("一括強化",()=>go("stockMerge")),button("破棄",()=>go("stockDiscard")));body.append(actionBar)}
 body.append(button("持ち物へ戻る",showBag));summary()
}
$("hubBag").onclick=showBag;
let zoom=1,view=null,cameraTarget=null,cameraMap=null,cameraState=null,visible=null,lastPosition=null,itemMemory=new Map(),enemyFacings=new Map();
let cameraMotion=null,cameraRequest=null,needsCameraResize=false;
const zoomNames=["近距離","標準","遠距離"],arrows=["↑","↗","→","↘","↓","↙","←","↖"];
const VIEW_KEY="capybara_view_v1";let miniShown=true;try{miniShown=JSON.parse(localStorage.getItem(VIEW_KEY)||"null")?.miniShown!==false}catch{}
function applyMini(){
 $("miniButton").hidden=!miniShown;$("mapToggle").textContent=CapyI18n.t(miniShown?"地図 ON":"地図 OFF");
 $("mapToggle").setAttribute?.("aria-pressed",String(miniShown))
}
$("mapToggle").onclick=()=>{if(!state||modal.open||$("game").hidden)return;holdInput.interrupt();miniShown=!miniShown;try{localStorage.setItem(VIEW_KEY,JSON.stringify({miniShown}))}catch{}applyMini();if(miniShown)drawMini()};
function drawMini(){if(!miniShown||!state||!visible)return;const mini=$("miniMap");CapyView.mini(state,E,D,mini,mini.getContext("2d"),visible,itemMemory,true)}
function placeLabel(n,x,y){if(!view)return;n.style.left=100*(x+.5-view.x)/view.cols+"%";n.style.top=100*(y+.2-view.y)/view.rows+"%"}
function motionOffset(){if(!cameraMotion)return [0,0];const p=Math.max(0,Math.min(1,cameraMotion.progress)),k=(1-p)**2;return cameraMotion.offset.map(n=>n*k)}
function stopCameraMotion(snap=true){
 if(cameraRequest!==null){globalThis.cancelAnimationFrame?.(cameraRequest);cameraRequest=null}
 cameraMotion=null;if(snap&&cameraTarget)view=cameraTarget;
}
function draw(){
 if(!state||$("game").hidden||!view||cameraState!==state)return;
 ctx.imageSmoothingEnabled=true;const effect=frameEffect()||{},motion=motionOffset(),offset=effect.offset||[0,0];
 CapyRender(state,E,D,canvas,ctx,CAPY_MASTER,art,view,visible,{...effect,offset:[offset[0]+motion[0],offset[1]+motion[1]]},enemyFacings);
 for(const d of fxLabels)placeLabel(d.node,d.x,d.y)
}
function updateCamera(snap=false){
 const s=state,sameFloor=cameraMap===s.map&&cameraState===s,prior=lastPosition,teleport=prior&&Math.max(Math.abs(s.player.x-prior.x),Math.abs(s.player.y-prior.y))>1;
 const from=view,base=cameraTarget||view,carry=motionOffset();stopCameraMotion(false);
 if(!sameFloor){itemMemory=new Map();enemyFacings=new Map()}
 if(!snap||!sameFloor||!visible)visible=E.visibility(s);
 enemyFacings=CapyView.trackFacings(s,E,D,visible,enemyFacings);
 cameraMap=s.map;cameraState=s;lastPosition={x:s.player.x,y:s.player.y};
 const rect=canvas.getBoundingClientRect(),cols=[9,11,15][zoom],rows=rect.width&&rect.height?Math.max(1,Math.round(cols*rect.height/rect.width*CapyView.tilePixels)/CapyView.tilePixels):cols;
 const target=CapyView.follow(s,zoom,snap||!sameFloor||teleport?null:base,rows);cameraTarget=target;
 if(canvas.width!==target.cols*CapyView.tilePixels)canvas.width=target.cols*CapyView.tilePixels;if(canvas.height!==target.rows*CapyView.tilePixels)canvas.height=target.rows*CapyView.tilePixels;
 CapyView.rememberItems(s,D,visible,itemMemory);applyMini();drawMini();
 const moved=prior&&(prior.x!==s.player.x||prior.y!==s.player.y);
 if(!snap&&sameFloor&&!teleport&&moved&&from?.cols===target.cols&&from?.rows===target.rows&&!reduced()&&typeof globalThis.requestAnimationFrame==="function"){
  const offset=[(prior.x-s.player.x)*16+carry[0],(prior.y-s.player.y)*16+carry[1]];
  // One hundred milliseconds of presentation only; authoritative grid positions are already committed.
  const motion={state:s,map:s.map,from,target,offset,progress:0,start:null};cameraMotion=motion;view=from;draw();
  const tick=now=>{cameraRequest=null;if(cameraMotion!==motion||state!==s||s.map!==motion.map||$("game").hidden)return;
   if(motion.start===null)motion.start=now;motion.progress=Math.min(1,(now-motion.start)/100);view=CapyView.interpolate(motion.from,motion.target,motion.progress);
   if(motion.progress>=1){cameraMotion=null;view=motion.target;draw();return}draw();cameraRequest=globalThis.requestAnimationFrame(tick)
  };cameraRequest=globalThis.requestAnimationFrame(tick)
 }else{view=target;draw()}
}
function flushCameraResize(){if(!needsCameraResize||modal.open)return;needsCameraResize=false;if(state&&!$("game").hidden)updateCamera(true)}
window.addEventListener("resize",()=>{if(state&&!$("game").hidden){needsCameraResize=true;flushCameraResize()}});
$("zoom").onclick=()=>{if(!state||modal.open||$("game").hidden)return;holdInput.interrupt();zoom=(zoom+1)%3;$("zoom").textContent=CapyI18n.t("表示："+zoomNames[zoom]);updateCamera(true)};
$("miniButton").onclick=()=>{if(!state||modal.open||$("game").hidden)return;open("探索済みマップ");const c=el("canvas",undefined,"full-map");c.onclick=close;CapyView.mini(state,E,D,c,c.getContext("2d"),visible,itemMemory);const legend=el("div",undefined,"mini-legend");for(const [color,label] of [["#ffffff","現在地"],["#ed6262","敵"],["#f2d359","道具"],["#80dcd0","階段"],["#c18be5","罠"],["#b78749","商店"]]){const row=el("span"),dot=el("i");dot.style.background=color;row.append(dot,el("span",label));legend.append(row)}body.append(c,legend,el("small","道具は最後に確認した位置を表示。未探索の地形は非表示。"),button("階段へ自動移動",()=>{close();startStairWalk()}),button("閉じる",close))};
function logText(t){return CapyI18n.t(t).replace(/(?<![\w.,])\d{4,}(?![\w.,])/g,n=>Number(n).toLocaleString(CapyI18n.instance.active))}
function renderLog(){if(!state)return;$("log").replaceChildren(...state.log.slice(-3).map(t=>el("div",logText(t),/被害|ダメージを受け|倒れ|死亡/.test(t)?"log-danger":/進化|Lv\./.test(t)?"log-level":/合成|強化|捕食/.test(t)?"log-merge":/拾った|獲得/.test(t)?"log-loot":/回復/.test(t)?"log-reward":/状態異常|呪い|毒|麻痺/.test(t)?"log-status":/空腹|警告/.test(t)?"log-warning":"")));if(!$("logHistory").hidden)$("logHistory").replaceChildren(...state.log.slice().reverse().map(t=>el("div",logText(t))));}
$("logToggle").onclick=()=>{const panel=$("logHistory");panel.hidden=!panel.hidden;$("logToggle").textContent=panel.hidden?"▼":"▲";$("logToggle").setAttribute("aria-expanded",String(!panel.hidden));renderLog()};
function render(){
 const s=state,P=s.player;const lesson=$("lessonBar");lesson.hidden=!E.Tutorial.active(s);if(!lesson.hidden){lesson.replaceChildren(el("strong","おさんぽ "+s.floor+"/3"),el("p",E.Tutorial.hint(s),"lesson-hint"),...E.Tutorial.goals[s.floor-1].map(k=>el("small",(s.lesson.done.includes(k)?"✓ ":"□ ")+E.Tutorial.labels[k],s.lesson.done.includes(k)?"":"lesson-todo")),button("この階をやり直す",()=>confirmAction("この階の練習を最初からやり直し、必要な道具を補充します。",()=>{E.act(s,{type:"tutorialFloorRetry"});persist();render()})))}const badges=[...E.S.describe(P),...E.B.describe(s)];if(s.shopDebt.length)badges.push({text:"未精算 "+E.Shop.total(s)+" G"});if(s.shopWanted)badges.push({text:"盗難・警備員追跡中／帰還不可"});$("floorShop").hidden=!E.Shop.current(s);const form=E.F.active(s);if(form)badges.push({text:form.name+" "+(P.form.until-s.turn)+"T"});$("formSkill").hidden=!form;$("statusBar").replaceChildren(...badges.map(b=>el("span",b.text,"status-badge")),...(s.fastPending?[el("span","追加行動","status-badge ready")]:[]));$("statusBar").hidden=!badges.length&&!s.fastPending;$("dungeonName").textContent=CapyI18n.t(E.definition(s).name);$("floor").textContent=CapyI18n.t(s.floor+"F");$("floorTurns").textContent=CapyI18n.t(s.floorTurn+"ターン");$("level").textContent=CapyI18n.t("Lv."+P.level);$("hp").textContent=CapyI18n.t(P.hp+" / "+P.maxHP);$("hpBar").style.width=100*P.hp/P.maxHP+"%";$("hpBar").style.background=P.hp/P.maxHP<=.25?"#b84b42":"#62915c";$("hunger").textContent=CapyI18n.t(P.hunger);$("gold").textContent=CapyI18n.t(s.gold.toLocaleString()+" G");
 $("direction").textContent=CapyI18n.t("向き："+names[s.direction]);$("facingLabel").textContent=CapyI18n.t("向き："+arrows[s.direction]+" "+names[s.direction]);document.querySelectorAll("[data-dir]").forEach(b=>b.classList.toggle("facing",+b.dataset.dir===s.direction));
 const stair=P.x===s.map.stairs.x&&P.y===s.map.stairs.y,item=s.items.some(i=>i.x===P.x&&i.y===P.y)||!!E.Shop.at(s);
 $("interact").textContent=CapyI18n.t(stair?(s.floor===E.definition(s).floors?"脱出":"階段"):"拾う");$("interact").classList.toggle("ready",stair||item);$("interact").disabled=!(stair||item)||s.phase!=="playing";
 const task=E.Tutorial.active(s)?E.Tutorial.goals[s.floor-1].find(k=>!s.lesson.done.includes(k)):null,training=E.Tutorial.active(s);const useId={food:"FO04",heal:"ME01",equip:"W02",identify:"SC01",merge:"SC08"}[task];const bagReady=!!useId&&P.bag.some(i=>i.id===useId)&&!s.shopDebt.length;const shopReady=training&&!!E.Shop.current(s)&&((task==="pay"&&s.shopDebt.length>0)||task==="sell");$("attack").classList.toggle("lesson-focus",training&&["attack","trap"].includes(task));$("bag").classList.toggle("lesson-focus",training&&bagReady);$("floorShop").classList.toggle("lesson-focus",shopReady);$("interact").classList.toggle("lesson-focus",training&&(item||stair&&!task));
 renderLog();$("controls").querySelectorAll("button:not(#interact)").forEach(b=>b.disabled=s.phase!=="playing");updateCamera();
}
function perform(action){
 if(!state||busy||modal.open||state.phase!=="playing")return false;
 busy=true;let changed=false;try{const direction=state.direction,before={map:state.map,visible,reveal:revealEnemies(state)};clearEffects();const outcome=actionFeedback(state,action);lastActionEvents=outcome.events;changed=outcome.done;if(changed||direction!==state.direction)persist();render();if(state.phase!=="playing")result();animateFeedback(outcome.events,state,before)}finally{busy=false}return changed;
}
function manual(a,fromHold=false){if(!state||modal.open||$("game").hidden||state.phase!=="playing")return false;if(!fromHold)holdInput?.interrupt();autoToken++;if(a.type==="move"&&E.Shop.wouldExit(state,a.dir)){confirmAction("未精算 "+E.Shop.total(state)+" G。退店すると盗難となり、警備員が追跡し、緊急帰還が使用できなくなります。退店しますか？",()=>perform({...a,confirmTheft:true}));return false}return perform(a)}
function showFloorShop(){
 const z=E.Shop.current(state);if(!z)return;open("ダンジョン商店");
 const run=a=>{close();if(!manual(a))hint("商店で処理できません。所持金や対象を確認してください。")};
 body.append(el("p","所持金 "+state.gold+" G／未精算 "+E.Shop.total(state)+" G"),el("p","品物の上で拾い、退店前に精算してください。盗難時は警備員が出動し、緊急帰還できません。"));
 if(state.shopDebt.length){const pay=button("一括精算 "+E.Shop.total(state)+" G",()=>{confirmAction("未精算品を "+E.Shop.total(state)+" Gで購入します。",()=>run({type:"shopPay"}),showFloorShop)},"primary");pay.disabled=state.gold<E.Shop.total(state);body.append(pay)}
 for(const i of state.player.bag){if(i.shopUnpaid)body.append(itemRow(i,[button("返却",()=>run({type:"shopReturn",uid:i.uid}))]));else if(!i.locked&&!i.militaryLoot&&!i.militaryLoan&&i.identified!==false&&!(G.type(i.id)==="pot"&&(i.contents.length||i.captured.length))&&E.Shop.sellPrice(i)>0)body.append(itemRow(i,[button("売却 "+E.Shop.sellPrice(i)+" G",()=>{confirmAction(G.name(i)+"を "+E.Shop.sellPrice(i)+" Gで売却します。",()=>run({type:"shopSell",uid:i.uid}),showFloorShop)})]))}
 const forSale=state.player.bag.filter(i=>G.sellable(i)&&E.Shop.sellPrice(i)>0);if(forSale.length)body.append(button("一括売却",()=>bulkSale(forSale,run,true)));
 if(z.stock.length){body.append(el("h3","店内の商品"));for(const i of z.stock)body.append(el("p",G.name(i)+" ／ "+i.price+" G"))}
 body.append(button("閉じる",close))
}
$("floorShop").onclick=showFloorShop;
const canInput=()=>!!state&&!busy&&!modal.open&&!$("game").hidden&&state.phase==="playing";
const visibleEnemy=(s)=>s.enemies.some(e=>E.isVisible(s,e,visible));
const hurtSinceAction=()=>lastActionEvents.some(e=>e.type==="damage"&&e.player);
function unsafeHold(s){const P=s.player;return E.S.has(P,"confusion")||E.S.disabled(P)||E.S.has(P,"slow")||P.hunger<=0}
function startStairWalk(){
 holdInput?.interrupt();const token=++autoToken,s=state,m=s.map;
 const step=()=>{if(token!==autoToken||!canInput()||state!==s||s.map!==m)return;const P=s.player;
  if(unsafeHold(s)||visibleEnemy(s)||s.shopDebt.length||Object.keys(P.statuses).length){hint("自動移動を中止しました。");return}
  const dir=E.knownStairDirection(s);if(dir===null){hint("安全な既知経路がありません。");return}if(dir===-1)return;
  const [dx,dy]=D.DIRS[dir],hp=P.hp,x=P.x+dx,y=P.y+dy,prior=JSON.stringify(P.statuses);
  if(!E.Z.move(s,dx,dy)||!perform({type:"move",dir,dash:true})||!canInput()||s.map!==m||P.x!==x||P.y!==y||P.hp<hp||hurtSinceAction()||JSON.stringify(P.statuses)!==prior||E.T.at(s,x,y)?.revealed||visibleEnemy(s)||unsafeHold(s)){hint("自動移動を中止しました。");return}
  if(P.x!==m.stairs.x||P.y!==m.stairs.y)setTimeout(step,150);
 };step()
}
function repeatMove(dir){
 if(!canInput())return false;
 const s=state,P=s.player,m=s.map,[dx,dy]=D.DIRS[dir],x=P.x+dx,y=P.y+dy;
 if(unsafeHold(s)||visibleEnemy(s)||!D.inside(m,x,y)||!E.Z.move(s,dx,dy)||E.Shop.wouldExit(s,dir)||E.T.at(s,x,y)?.revealed||E.Shop.at(s,x,y))return false;
 if(P.x===m.stairs.x&&P.y===m.stairs.y)return false;
 const hp=P.hp,prior=Object.keys(P.statuses).join(","),px=P.x,py=P.y,room=m.roomIds[D.idx(m,px,py)];
 if(!manual({type:"move",dir,dash:true},true))return false;
 if(!canInput()||state.map!==m||P.x!==x||P.y!==y||P.hp<hp||hurtSinceAction()||Object.keys(P.statuses).join(",")!==prior||P.hunger<=0)return false;
 if(P.x===m.stairs.x&&P.y===m.stairs.y||E.Shop.at(s)||visibleEnemy(s))return false;
 const now=m.roomIds[D.idx(m,P.x,P.y)];if(now!==room)return false;
 if(now<0){
  // A corridor is safe for repeat only while it is straight and unbranched.
  if(!E.Z.move(s,dx,dy))return false;
  const cardinal=D.DIRS.filter(([a,b])=>(a===0||b===0)&&D.cell(m,P.x+a,P.y+b));
  if(cardinal.length>2||dx&&dy||cardinal.some(([a,b])=>a*dy!==b*dx))return false
 }
 return true
}
function repeatAttack(h){
 if(!canInput())return false;const s=state,P=s.player;
 if(unsafeHold(s)||E.S.has(P,"fear"))return false;
 if(h.targetUid===undefined){const aim=E.aim(s,visible);if(!aim)return false;h.targetUid=aim.uid}
 const target=s.enemies.find(e=>e.uid===h.targetUid&&E.isVisible(s,e,visible));if(!target)return false;
 const dirs=[s.direction,...D.DIRS.map((_,i)=>i).filter(i=>i!==s.direction)];
 const dir=dirs.find(i=>E.visibleTargets(s,i,visible).some(e=>e.uid===target.uid));if(dir===undefined)return false;
 if(!manual({type:"attack",targetUid:target.uid,dir},true))return false;
 return canInput()&&!unsafeHold(s)&&!E.S.has(P,"fear")&&s.enemies.includes(target)&&E.isVisible(s,target,visible)&&dirs.some(i=>E.visibleTargets(s,i,visible).some(e=>e.uid===target.uid));
}
function repeatWait(h){
 if(!canInput())return false;const s=state,P=s.player;
 if(unsafeHold(s)||visibleEnemy(s))return false;
 if(h.startedDepleted===undefined)h.startedDepleted=P.hp<P.maxHP;
 if(h.startedDepleted&&P.hp>=P.maxHP)return false;
 const hp=P.hp,prior=Object.keys(P.statuses).join(","),m=s.map;
 if(!manual({type:"wait"},true))return false;
 return canInput()&&s.map===m&&P.hp>=hp&&!hurtSinceAction()&&!visibleEnemy(s)&&!unsafeHold(s)&&Object.keys(P.statuses).join(",")===prior&&(!h.startedDepleted||P.hp<P.maxHP)
}
const holdInput=CapyHold({repeat:(kind,h)=>kind==="attack"?repeatAttack(h):kind==="wait"?repeatWait(h):repeatMove(kind),allowed:canInput});
function bindHold(b,kind,once){
 b.onclick=e=>holdInput.click(b,e,once);b.addEventListener("pointerdown",e=>holdInput.down(b,kind,e));b.addEventListener("pointermove",e=>{const r=b.getBoundingClientRect();if(e.clientX<r.left||e.clientY<r.top||e.clientX>=r.right||e.clientY>=r.bottom)holdInput.cancelPointer(e)});b.addEventListener("pointerup",holdInput.up);b.addEventListener("pointercancel",holdInput.cancelPointer);b.addEventListener("lostpointercapture",holdInput.cancelPointer);b.addEventListener("contextmenu",e=>e.preventDefault())
}
document.querySelectorAll("[data-dir]").forEach(b=>bindHold(b,+b.dataset.dir,()=>manual({type:"move",dir:+b.dataset.dir})));
bindHold($("attack"),"attack",()=>manual({type:"attack"}));bindHold($("wait"),"wait",()=>manual({type:"wait"}));
window.addEventListener("blur",()=>{autoToken++;holdInput.interrupt();stopCameraMotion();clearEffects();if(state&&!$("game").hidden)draw()});document.addEventListener?.("visibilitychange",()=>{if(document.hidden){autoToken++;holdInput.interrupt();stopCameraMotion();clearEffects();if(state&&!$("game").hidden)draw()}});
$("face").onclick=()=>manual({type:"face",dir:(state.direction+1)%8});
$("interact").onclick=()=>{if(!state)return;const P=state.player,st=state.map.stairs;if(P.x===st.x&&P.y===st.y){open(state.floor===E.definition(state).floors?"探索を完了しますか？":"次の階へ進みますか？");body.append(el("p","今の階には戻れません。"),button("進む",()=>{close();manual({type:"stairs"})},"primary"),...(state.dungeon==="D08"&&state.floor<E.definition(state).floors?[button("途中帰還",()=>{close();manual({type:"militaryExit"})})]:[]),button("キャンセル",close))}else {const it=state.items.find(i=>i.x===P.x&&i.y===P.y);if(it&&!E.Tutorial.active(state)&&!state.shopDebt.length&&!G.room(P,it)&&it.id!=="GOLD"&&!it.bundle&&!E.Shop.at(state)){
 const candidates=P.bag.filter(i=>G.group(i.id)===G.group(it.id)&&!i.locked&&!i.militaryLoan&&!i.militaryLoot&&!i.shopUnpaid&&!i.recoveryId);
 if(manual({type:"pickup"}))return;if(!candidates.length)return;open("床の道具と交換");body.append(itemRow(it,[]));for(const i of candidates)body.append(itemRow(i,[button("交換",()=>confirmAction(G.name(i)+" ↔ "+G.name(it),()=>{close();manual({type:"swapFloor",uid:i.uid,ground:it.uid})},()=>$("interact").onclick()))]));body.append(button("キャンセル",close));return
 }manual({type:"pickup"})}};
$("bag").onclick=()=>{if(E.Tutorial.active(state)){const k=E.Tutorial.goals[state.floor-1].find(x=>!state.lesson.done.includes(x));bagTab=({food:"food",heal:"food",equip:"weapon",identify:"scroll",merge:"scroll"})[k]||bagTab}showBag()};
$("formSkill").onclick=()=>{const f=E.F.active(state);if(f)skillDirection(f.id,dir=>{close();manual({type:"formSkill",dir})})};
$("back").onclick=()=>{open("タイトルに戻りますか？");body.append(el("p",saveError?"保存に失敗しています。先にJSONを書き出してください。":"最後の行動まで自動で保存されています。"));let buttons=el("div",undefined,"modal-buttons");buttons.append(button("JSONを書き出す",()=>download(state,slot)),button("タイトルに戻る",showTitle,"primary"),button("キャンセル",close));body.append(buttons)};
function result(){if(E.Tutorial.active(state)){open(state.phase==="cleared"?"おさんぽ修了！":"練習終了");introOpen=true;$("closeModal").hidden=true;
 if(state.phase==="cleared"){body.append(el("p","これから楽しい冒険が始まるよ！"),el("p","よくできました！ 次は本編に出発できます。"),button("拠点へ戻る",()=>{E.act(state,{type:"returnHub"});persist();showHub()},"primary"))}
 else{body.append(el("p","練習なので装備・所持金は失いません。"),button("もう一度練習",()=>{E.act(state,{type:"tutorialRetry"});close();persist();render();showIntro()},"primary"),button("拠点へ戻る",()=>{E.act(state,{type:"returnHub"});persist();showHub()}))}return}open(state.phase==="cleared"?"ダンジョン攻略完了":state.phase==="returned"?"緊急帰還":"探索終了");body.append(el("div",state.phase==="cleared"?"CLEAR":state.phase==="returned"?"帰還成功":"探索失敗","result-big"));const stats=el("div",undefined,"result-stats");for(const t of [E.definition(state).name+" "+state.floor+"F","Lv."+state.player.level+"　討伐 "+state.kills+"体","行動回数 "+state.turn,"所持金 "+state.gold.toLocaleString()+" G",state.reason||state.floor+"階を突破しました。"])stats.append(el("div",t));if(state.phase==="dead"&&state.loss)stats.append(el("div","失った持ち物 "+state.loss.items+"枠 / "+state.loss.gold.toLocaleString()+" G"));body.append(stats);let buttons=el("div",undefined,"modal-buttons");buttons.append(button("結果を保存（JSON）",()=>download(state,slot)),button("拠点へ戻る",()=>{if(E.act(state,{type:"returnHub"})){persist();showHub();if(state.militaryStock?.length||state.militaryStone?.weapon||state.militaryStone?.shield)stockMenu()}},"primary"));body.append(buttons)}
function hint(t){$("mapMessage").textContent=CapyI18n.t(t);$("mapMessage").hidden=false;setTimeout(()=>$("mapMessage").hidden=true,1800)}
canvas.onclick=e=>{
 if(!state||modal.open||state.phase!=="playing")return;
 const tile=CapyView.tileAt(view,canvas.getBoundingClientRect(),e.clientX,e.clientY,state.map);if(!tile)return;const {x,y}=tile,enemy=state.enemies.find(z=>z.x===x&&z.y===y);
 if(enemy&&E.isVisible(state,enemy)){if(E.S.has(state.player,"hallucination")){open("正体不明");body.append(el("p","幻覚で正体を確認できない。"));return}const m=E.get(enemy.id);open(m.name);body.append(addIcon(el("div",m.name,"entity-picture"),m.asset_key),el("p",m.description||"盗難品の回収を目的とする警備員。"),...(E.Z.elements[m.id]?[el("p","属性攻撃："+E.Z.label[E.Z.elements[m.id]])]:[]),...(state.dungeon==="D05"&&E.c.balance04.tactical_enabled&&E.c.balance04.combat.D05_tactical.weakness_by_family[m.family]?[el("p","弱点："+[...E.c.balance04.combat.D05_tactical.weakness_by_family[m.family]].map(k=>E.c.attributes[k].name).join(" / ")),el("p","耐性："+Object.keys(E.c.attributes).filter(k=>!E.c.balance04.combat.D05_tactical.weakness_by_family[m.family].includes(k)).map(k=>E.c.attributes[k].name).join(" / "))]:[]),el("p","HP "+enemy.hp+" / "+enemy.maxHP),el("p",[...E.S.describe(enemy),...E.B.describe(state,enemy),...(E.Q.decoy(state,enemy)?[{text:"身代わり"}]:[])].map(x=>x.text).join("・")));return}
 // P0 map tap moves just one safe adjacent tile; long-distance auto-walk deferred.
 let dx=x-state.player.x,dy=y-state.player.y,dir=D.DIRS.findIndex(a=>a[0]===dx&&a[1]===dy);
 const t=E.T.at(state,x,y);if(t?.revealed&&state.map.seen[D.idx(state.map,x,y)]){open(E.get(t.id).name);body.append(addIcon(el("div",E.get(t.id).name,"entity-picture"),E.get(t.id).asset_key),el("p","発見済みの罠。踏むと再発動する場合があります。"));if(dir>=0)body.append(button("踏む",()=>{close();manual({type:"move",dir})}));return}
 if(dir>=0&&state.map.seen[D.idx(state.map,x,y)])manual({type:"move",dir});else hint("方向パッドで移動");
};
const keys={ArrowUp:0,ArrowRight:2,ArrowDown:4,ArrowLeft:6,w:0,d:2,s:4,a:6,q:7,e:1,z:5,c:3};
window.addEventListener("keydown",e=>{if(!canInput()||e.repeat||["INPUT","SELECT","TEXTAREA"].includes(e.target?.tagName)||(e.target?.tagName==="BUTTON"&&[" ","Enter"].includes(e.key)))return;if(Object.hasOwn(keys,e.key)){e.preventDefault();manual({type:"move",dir:keys[e.key]})}else if(e.key===" "){e.preventDefault();manual({type:"attack"})}else if(e.key==="."||e.key==="Enter"){e.preventDefault();e.key==="."?manual({type:"wait"}):$("interact").click()}});
// Language is changed on the title screen only, without touching the current save.
const locale=CapyI18n.instance,selector=$("languageSelect"),languageNotice=$("languageNotice");
const staticText=[],staticAttrs=[];
if(document.createTreeWalker&&document.documentElement){
 const walker=document.createTreeWalker(document.documentElement,4);
 for(let n=walker.nextNode();n;n=walker.nextNode()){
  if(n.parentElement?.closest("script,style,[translate=no]")||!n.nodeValue.trim())continue;
  staticText.push([n,n.nodeValue]);
 }
 for(const n of document.querySelectorAll("[aria-label],[title],[placeholder]"))
  for(const attr of ["aria-label","title","placeholder"])if(n.hasAttribute(attr)&&!n.closest("[translate=no]"))staticAttrs.push([n,attr,n.getAttribute(attr)]);
}
function refreshLanguage(){
 if(document.documentElement){document.documentElement.lang=locale.active}
 for(const [n,original] of staticText){const trimmed=original.trim();n.nodeValue=original.replace(trimmed,()=>CapyI18n.t(trimmed))}
 for(const [n,attr,original] of staticAttrs)n.setAttribute(attr,CapyI18n.t(original));
 $("zoom").textContent=CapyI18n.t("表示："+zoomNames[zoom]);
 renderSlots();
}
async function chooseLanguage(code){
 if(state)return;selector.disabled=true;$("titleFx").disabled=true;$("slots").hidden=true;
 languageNotice.textContent="Loading…";
 const result=await locale.select(code);
 if(result.stale)return;
 selector.value=result.requested;refreshLanguage();
 languageNotice.textContent=result.available?"":"翻訳データ未導入 / Translation not installed";
 $("slots").hidden=false;selector.disabled=false;$("titleFx").disabled=false;
}
selector.onchange=()=>chooseLanguage(selector.value);
setupArt();
selector.value=locale.read();
if(selector.value==="ja")renderSlots();else chooseLanguage(selector.value);
})();
