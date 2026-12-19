/* Read-only detail modal. No game action, save, image preloading or image data in state. */
(function(root){
"use strict";
function init({E,G,el,button,open,body,modal,getState,activeOps}){
 const paths=root.CAPY_ART.details;let generation=0,active=null,activeKey=null;
 const allowed=id=>typeof id==="string"&&Object.hasOwn(paths,id)&&E.get(id)?.source&&G.type(E.get(id).source)==="weapon";
 const resolve=uid=>{const s=getState();return s?[...G.all(s.player),...s.warehouse].find(i=>i.uid===uid):null};
 const eligible=i=>!!i&&i.identified===true&&!i.shopUnpaid&&!G.practice(i)&&allowed(i.id);
 function dispose(){generation++;activeKey=null;modal.classList?.toggle("detail-open",false);if(active){const img=active;active=null;img.onload=img.onerror=null;img.removeAttribute("src");img.remove()}}
 function show(id,item,back){
  const key=id+":"+(item?.uid??"dex");if(active&&activeKey===key&&modal.open)return;const savedScroll=body.scrollTop||0,d=E.get(id);open("武器詳細",()=>{back();body.scrollTop=savedScroll});modal.classList?.toggle("detail-open",true);body.scrollTop=0;const epoch=++generation;activeKey=key;
  const name=item?G.name(item):d.name;body.append(el("h3",name,"detail-name"));
  const frame=el("div",undefined,"detail-frame"),message=el("span","画像を読み込み中…","detail-message"),img=el("img",undefined,"detail-image");img.alt=CapyI18n.t(name);img.hidden=true;frame.append(message,img);body.append(frame);
  body.append(el("p",d.description),el("p","レア度 "+d.rarity+" ・ 基礎攻撃 "+Math.round(G.power({id:d.id,plus:0})*10)/10+(item?" ・ 強化込み攻撃 "+Math.round(G.power(item)*10)/10:"")),el("p","属性："+(E.c.attributes[item?.attribute||d.attribute]?.name||"なし")));
  const marks=item?.marks||d.marks||[];body.append(el("p","印："+(marks.join("、")||"なし")));
  const eff=item?G.effects(item):(d.effects||[]);if(eff.length)body.append(el("p",eff.map(e=>(activeOps()[e.op]||("未接続効果："+e.op))+ " "+(Array.isArray(e.value)?e.value.join(" / "):String(e.value))).join("、")));
  body.append(button("元の一覧へ戻る",()=>{back();body.scrollTop=savedScroll},"primary"));
  active=img;const current=()=>generation===epoch&&active===img&&modal.open;
  img.onload=()=>{if(current()){img.hidden=false;message.hidden=true;img.onload=img.onerror=null}};
  img.onerror=()=>{if(current()){img.hidden=true;message.textContent=CapyI18n.t("画像を表示できません");img.onload=img.onerror=null}};
  img.src=root.CapyArt.source(id,"details");
 }
 function itemButton(i,back){if(!eligible(i)||resolve(i.uid)!==i)return null;const uid=i.uid,owner=getState();return button("詳細",()=>{if(getState()!==owner)return;const now=resolve(uid);if(eligible(now))show(now.id,now,back)})}
 function dexButton(s,id,back){if(!allowed(id))return null;return button("詳細",()=>show(id,null,back))}
 return {dispose,itemButton,dexButton};
}
root.CapyDetailUI=init;
})(globalThis);
