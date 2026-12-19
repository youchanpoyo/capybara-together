/* enemy: independent module, explicit dependencies. */
(function(root){
"use strict";
function init(ctx){
const {G,get,say,S,c}=ctx;
const {DIRS,dist,step,idx,shuffle,random,reachable}=ctx.grid;
const damage=(...a)=>ctx.damage(...a),end=(...a)=>ctx.end(...a);
 function enemyAct(s,e){
  if(ctx.Shop.guard(e.id))e.alertUntil=s.turn+10;
  const P=s.player,m=s.map,dx=P.x-e.x,dy=P.y-e.y;
  if(S.disabled(e)||ctx.Q.decoy(s,e))return;
  const crow=get(e.id).family===c.imp03.crow_family;
  if(crow&&e.fleeing){e.crowFleeActions=e.crowFleeActions||0;if(e.crowFleeActions>=c.imp03.crow_flee_actions){e.fleeing=false;e.alertUntil=s.turn+10}else e.crowFleeActions++}
  const confused=S.has(e,"confusion")||S.has(e,"hallucination"),afraid=S.has(e,"fear");
  const er=m.roomIds[idx(m,e.x,e.y)];
  const decoy=!confused&&!afraid&&!e.fleeing&&!S.has(e,"blind")?s.enemies.filter(t=>t!==e&&ctx.Q.decoy(s,t)&&(dist(e,t)<=5||er>=0&&er===m.roomIds[idx(m,t.x,t.y)])).sort((a,b)=>dist(a,e)-dist(b,e)||a.uid-b.uid)[0]:null;
  if(decoy){
   const dx=decoy.x-e.x,dy=decoy.y-e.y;
   if(dist(e,decoy)===1&&step(m,e.x,e.y,dx,dy)){ctx.K.hit(s,e,decoy);return}
   const blocked=new Set([P,...s.enemies.filter(t=>t!==e&&t!==decoy),...s.sanctuary].map(t=>idx(m,t.x,t.y))),prev=reachable(m,decoy,blocked),next=prev.get(idx(m,e.x,e.y));
   if(next!==undefined&&next>=0){e.x=next%m.width;e.y=Math.floor(next/m.width);return}
  }
  if(!confused&&!afraid&&!e.fleeing&&ctx.K.trySkill(s,e))return;
  if(!confused&&!afraid&&!e.fleeing&&ctx.Z.contact(s,e)){ctx.K.hit(s,e,P);return;}

  const eri=m.roomIds[idx(m,e.x,e.y)],pri=m.roomIds[idx(m,P.x,P.y)];
  const detect=S.has(P,"seal")?1:G.mult(P,"enemy_detection_mult");let chase=!S.has(e,"blind")&&((eri>=0&&eri===pri&&(detect>=1||random(s)<detect))||dist(P,e)<=2||e.alertUntil>=s.turn);
  if(chase&&!confused&&!afraid&&!e.fleeing&&dist(e,P)<=6)e.alertUntil=s.turn+6;
  const free=(dx,dy)=>!ctx.R.safe(s,{x:e.x+dx,y:e.y+dy})&&step(m,e.x,e.y,dx,dy)&&!(e.x+dx===P.x&&e.y+dy===P.y)&&!s.enemies.some(t=>t.uid!==e.uid&&t.x===e.x+dx&&t.y===e.y+dy);
  const options=shuffle(s,DIRS).filter(([x,y])=>free(x,y));
  if(afraid||e.fleeing)options.sort((a,b)=>dist({x:e.x+b[0],y:e.y+b[1]},P)-dist({x:e.x+a[0],y:e.y+a[1]},P));
  else if(get(e.id).ai==="loot"&&(!crow||(e.crowFleeActions||0)<c.imp03.crow_flee_actions)&&!confused&&s.items.some(i=>dist(i,e)<=5)){const z=s.items.filter(i=>dist(i,e)<=5).sort((a,b)=>dist(e,a)-dist(e,b))[0];options.sort((a,b)=>dist({x:e.x+a[0],y:e.y+a[1]},z)-dist({x:e.x+b[0],y:e.y+b[1]},z));}
  else if(chase&&!confused){if(e.alertUntil>=s.turn&&eri!==pri){const blocked=new Set(s.enemies.filter(t=>t.uid!==e.uid).map(t=>idx(m,t.x,t.y)));const prev=reachable(m,P,blocked),next=prev.get(idx(m,e.x,e.y));if(next!==undefined&&next>=0){const dx=next%m.width-e.x,dy=Math.floor(next/m.width)-e.y;if(free(dx,dy)){e.x+=dx;e.y+=dy;return}}}options.sort((a,b)=>dist({x:e.x+a[0],y:e.y+a[1]},P)-dist({x:e.x+b[0],y:e.y+b[1]},P));}
  else if(random(s)<.35)return;
  if(options.length){e.x+=options[0][0];e.y+=options[0][1]}
 }

return {enemyAct};
}
if(typeof module!=="undefined"&&module.exports)module.exports=init;else root.CapyEnemy=init;
})(globalThis);
