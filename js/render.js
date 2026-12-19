/* Canvas renderer. No game-rule changes. */
(function(root){
"use strict";
const TILE=64,LOGICAL_TILE=16,SCALE=TILE/LOGICAL_TILE;
// Observations are UI-only and reset per floor. Existing approved sprites all face left
// or roughly forward-left; no image bytes are modified. Future directional assets may
// register <base>/left, /right, /front, /back in the normal approved manifest.
function trackFacings(s,E,D,v,previous=new Map()){
 const next=new Map();
 for(const e of s.enemies||[]){
  if(!E.isVisible(s,e,v))continue;
  const old=previous.get(e.uid),dx=old?e.x-old.x:0,dy=old?e.y-old.y:0;
  const side=dx?dx>0?"right":"left":old?.side||(s.player.x>e.x?"right":"left");
  const dir=dx?side:dy?dy>0?"front":"back":old?.dir||side;
  next.set(e.uid,{x:e.x,y:e.y,side,dir})
 }return next
}
function spriteFacing(key,facing,has=()=>false){
 const dir=facing?.dir||"left",side=facing?.side||"left";
 if(key&&has(key+"/"+dir))return {key:key+"/"+dir,flip:false};
 if(key&&has(key+"/"+side))return {key:key+"/"+side,flip:false};
 return {key,flip:side==="right"}
}
function oriented(ctx,paint,key,x,y,T,facing){
 const resolved=spriteFacing(key,facing,k=>!!root.CapyArt?.source(k,"hd")||!!root.CapyArt?.source(k,"dots"));
 if(!resolved.flip||!ctx.save||!ctx.restore||!ctx.translate||!ctx.scale)return paint(resolved.key,x,y,T);
 ctx.save();try{ctx.translate(x+T,y);ctx.scale(-1,1);return paint(resolved.key,0,0,T)}finally{ctx.restore()}
}
// 150ms angular swing around the equipped weapon hand (logical pixel coordinates).
function swingPose(dir,elapsed,dirs){
 const [dx,dy]=dirs[dir]||dirs[2],p=Math.max(0,Math.min(1,elapsed/150));
 return {angle:Math.atan2(dy,dx)+Math.PI/4+(p-.5)*Math.PI*.95,reach:2+3*Math.sin(Math.PI*p)}
}
function draw(state,E,D,canvas,ctx,master,art,view=null,visibility=null,fx=null,facings=null){
 const paint=(k,x,y,w=16,h=w)=>art?.paint(ctx,k,x,y,w,h,"high")||false;
 const paintLow=(k,x,y,w=16,h=w)=>art?.paint(ctx,k,x,y,w,h,"low")||false;
 const s=state,m=s.map,P=s.player,visible=visibility||E.visibility(s),T=16,ox=view?.x||0,oy=view?.y||0,theme=master.themes.find(t=>t.id===E.theme(s));ctx.fillStyle="#20241f";ctx.fillRect(0,0,canvas.width,canvas.height);
 const shopRooms=new Set(s.shops.map(z=>z.room)),right=ox+canvas.width/TILE,bottom=oy+canvas.height/TILE,inView=z=>z.x+1>ox&&z.y+1>oy&&z.x<right&&z.y<bottom;
 ctx.save?.();ctx.scale?.(SCALE,SCALE);ctx.translate?.(-Math.round(ox*T),-Math.round(oy*T));
 for(let y=Math.max(0,Math.floor(oy));y<Math.min(m.height,Math.ceil(bottom));y++)for(let x=Math.max(0,Math.floor(ox));x<Math.min(m.width,Math.ceil(right));x++){const i=D.idx(m,x,y);if(!m.seen[i])continue;const X=x*T,Y=y*T;ctx.fillStyle=m.tiles[i]?theme.floor:theme.wall;ctx.fillRect(X,Y,T,T);if(m.tiles[i]===2){if(!paint("common/water",X,Y,T,T)){ctx.fillStyle="#4f8db2";ctx.fillRect(X,Y,T,T);ctx.fillStyle="#8ec7dc";ctx.fillRect(X+2,Y+5,7,2);ctx.fillRect(X+7,Y+11,7,2)}}else if(m.tiles[i]===3){ctx.fillStyle="#8c8175";ctx.fillRect(X+2,Y+3,12,11);ctx.fillStyle="#554e45";ctx.fillRect(X+6,Y+5,6,3)}else if(m.tiles[i]===1){const variant=(x*13+y*7)%19===0?"deco":(x+y)%2?"alt":"floor";if(!paint("terrain/"+theme.id+"/"+variant,X,Y,T,T)){ctx.fillStyle=(x+y)%2===0?"#ffffff09":"#0000000a";ctx.fillRect(X,Y,T,T);ctx.fillStyle="#453a2f16";ctx.fillRect(X,Y+15,T,1);ctx.fillRect(X+15,Y,1,T)}}else{if(!paint("terrain/"+theme.id+"/wall",X,Y,T,T)){ctx.fillStyle="#ffffff14";ctx.fillRect(X,Y,T,3)}}if(m.tiles[i]===1&&shopRooms.has(m.roomIds[i])){ctx.fillStyle="#e5b64b35";ctx.fillRect(X,Y,T,T);ctx.fillStyle="#d6a94d";ctx.fillRect(X+1,Y+14,14,1)}if(!visible[i]){ctx.fillStyle="#18201c72";ctx.fillRect(X,Y,T,T)}}
 for(const z of s.sanctuary){if(!inView(z)||!m.seen[D.idx(m,z.x,z.y)])continue;const x=z.x*T,y=z.y*T;if(paint("common/sanctuary",x,y,T))continue;ctx.fillStyle="#c2e8ac";ctx.fillRect(x+1,y+1,14,14);ctx.fillStyle="#52856b";ctx.fillRect(x+5,y+5,6,6)}
 const canReveal=!E.S.has(P,"seal")&&!E.S.has(P,"blind"),revealStairs=s.stairsRevealed||canReveal&&E.G.has(P,"reveal_stairs"),revealItems=canReveal&&E.G.has(P,"reveal_items"),revealEnemies=canReveal&&E.G.has(P,"reveal_enemies");
 const stair=m.stairs;if(inView(stair)&&(m.seen[D.idx(m,stair.x,stair.y)]||revealStairs)){let x=stair.x*T,y=stair.y*T;if(!paint("common/stairs",x,y,T)){ctx.fillStyle="#235052";ctx.fillRect(x+1,y+1,14,14);ctx.fillStyle="#9bd5cf";for(let i=0;i<4;i++)ctx.fillRect(x+3+i*2,y+3+i*3,10-i*2,2)}}
 for(const trap of s.traps){if(!inView(trap)||!trap.revealed||!m.seen[D.idx(m,trap.x,trap.y)])continue;const x=trap.x*T,y=trap.y*T;if(paint(E.get(trap.id)?.asset_key,x,y,T))continue;ctx.fillStyle="#663425";ctx.fillRect(x+2,y+3,12,10);ctx.fillStyle="#f39c5a";ctx.fillRect(x+3,y+4,10,8);ctx.fillStyle="#623724";ctx.fillRect(x+7,y+5,2,4);ctx.fillRect(x+7,y+10,2,1)}
 for(const item of [...s.items,...E.Shop.stock(s)]){if(!inView(item)||(!visible[D.idx(m,item.x,item.y)]&&!revealItems))continue;let x=item.x*T,y=item.y*T;if(item.id==="GOLD"){ctx.fillStyle="#d59e24";ctx.fillRect(x+3,y+6,10,6);ctx.fillStyle="#ffe688";ctx.fillRect(x+4,y+5,8,4);continue}if(paintLow(root.CapyArt?.itemKey(item,E),x,y,T)){if(item.price!==undefined){ctx.fillStyle="#e5b64b";ctx.fillRect(x+1,y+14,14,1)}if(item.bundle){ctx.fillStyle="#f5d56b";ctx.fillRect(x+9,y+2,5,4);ctx.fillRect(x+9,y+7,5,2)}continue}ctx.fillStyle=item.price!==undefined?"#f4d46b":"#534226";ctx.fillRect(x+3,y+3,10,10);ctx.fillStyle=E.G.gear(item.id)?"#c998db":E.get(item.id).category==="food"?"#e4c15d":"#70bba6";ctx.fillRect(x+4,y+4,8,8);ctx.fillStyle="#fff6cb";ctx.fillRect(x+5,y+5,3,2)}
 for(const e of s.enemies){if(!inView(e)||!(E.isVisible?E.isVisible(s,e,visible):!e.invisible&&(visible[D.idx(m,e.x,e.y)]||revealEnemies)))continue;let x=e.x*T,y=e.y*T;ctx.globalAlpha=fx?.enemyFlash?.has(e.uid) ? .45 : 1;if(E.S.has(P,"hallucination")||!oriented(ctx,paint,E.get(e.id)?.asset_key,x,y,T,facings?.get(e.uid)||{side:P.x>e.x?"right":"left",dir:P.x>e.x?"right":"left"})){ctx.fillStyle=E.Shop.guard(e.id)?"#494f9e":"#5a2426";ctx.fillRect(x+1,y+4,14,10);ctx.fillRect(x+2,y+1,4,5);ctx.fillRect(x+10,y+1,4,5);ctx.fillStyle=E.S.has(P,"hallucination")?"#d6c15f":"#c97261";ctx.fillRect(x+2,y+5,12,8);ctx.fillStyle="#302e28";ctx.fillRect(x+4,y+7,2,2);ctx.fillRect(x+10,y+7,2,2);ctx.fillStyle="#f2d8b5";ctx.fillRect(x+5,y+10,6,2)}if(E.Q.decoy(s,e)){ctx.fillStyle="#75e3e5";ctx.fillRect(x+10,y+1,5,5)}if(Object.keys(e.statuses).length){ctx.fillStyle="#f4d05b";ctx.fillRect(x+1,y+1,4,3)}if(e.hp<e.maxHP){ctx.fillStyle="#282823";ctx.fillRect(x+2,y+14,12,1);ctx.fillStyle="#e8a08c";ctx.fillRect(x+2,y+14,Math.ceil(12*e.hp/e.maxHP),1)}ctx.globalAlpha=1}
 // Original provisional pixel capybara, facing indicator and simple stone/shield.
 const x=P.x*T+(fx?.offset?.[0]||0),y=P.y*T+(fx?.offset?.[1]||0),[dx,dy]=D.DIRS[s.direction];const facing=["back","right","right","right","front","left","left","left"][s.direction];
 const form=E.F.active(s),key=form?E.get(P.form.monsterId)?.asset_key:s.phase==="dead"?"hero/dead":E.S.has(P,"sleep")?"hero/sleep":"hero/"+facing+"_"+(s.turn%2);
 ctx.globalAlpha=fx?.playerFlash ? .45 : 1; if(!(form?oriented(ctx,paint,key,x,y,T,{side:dx>0?"right":"left",dir:facing}):paint(key,x,y,T))){ctx.fillStyle=E.F.active(s)?"#536d83":"#67503b";ctx.fillRect(x+1,y+4,13,10);ctx.fillRect(x+8,y+1,7,12);ctx.fillStyle="#c3915e";ctx.fillRect(x+2,y+5,11,7);ctx.fillRect(x+9,y+2,5,9);ctx.fillStyle="#93643c";ctx.fillRect(x+2,y+11,11,2);ctx.fillStyle="#292820";ctx.fillRect(x+11,y+4,2,2);ctx.fillRect(x+13,y+8,2,1);ctx.fillRect(x+3,y+13,2,2);ctx.fillRect(x+10,y+13,2,2)}
 // Overlay only the actual equipped, identified approved dot; generic marker for missing art.
 if(!form&&s.phase==="playing"&&!E.S.has(P,"sleep")){
  for(const [slot,ox,oy] of [["weapon",dx<0?-1:7,dy<0?-1:6],["shield",dx<0?7:-1,dy<0?6:4]]){
   const i=P.equipment[slot];if(!i)continue;
   if(slot==="weapon"&&fx?.swing&&ctx.save&&ctx.restore&&ctx.translate&&ctx.rotate){
    const pose=swingPose(fx.swing.dir,fx.swing.elapsed,D.DIRS),[ax,ay]=D.DIRS[fx.swing.dir];
    ctx.save();try{ctx.translate(x+8+ax*pose.reach,y+8+ay*pose.reach);ctx.rotate(pose.angle);
     if(!paint(root.CapyArt?.itemKey(i,E),-5,-8,13)){ctx.fillStyle="#b7b2ae";ctx.fillRect(-1,-8,3,10)}
    }finally{ctx.restore()}
   }else if(!paint(root.CapyArt?.itemKey(i,E),x+ox,y+oy,10)){ctx.fillStyle=slot==="weapon"?"#b7b2ae":"#8b7657";ctx.fillRect(x+ox+2,y+oy+2,3,4)}
  }
 }
 // Facing is indicated by the directional sprite, D-pad and text, never a box on the sprite.
 ctx.globalAlpha=1;ctx.restore?.();
}

const sizes=[9,11,15];
function view(s,zoom=1,rows=null){const cols=sizes[zoom]||11;rows=rows||cols;return {x:s.player.x-(cols-1)/2,y:s.player.y-(rows-1)/2,cols,rows}}
// Keep the camera still while the player remains in its central 3×3 area.
function follow(s,zoom=1,previous=null,rows=null){const centered=view(s,zoom,rows);if(!previous||previous.cols!==centered.cols||previous.rows!==centered.rows)return centered;const cx=previous.x+(previous.cols-1)/2,cy=previous.y+(previous.rows-1)/2;return {...centered,x:previous.x+(s.player.x>cx+1?s.player.x-cx-1:s.player.x<cx-1?s.player.x-cx+1:0),y:previous.y+(s.player.y>cy+1?s.player.y-cy-1:s.player.y<cy-1?s.player.y-cy+1:0)}}
function interpolate(a,b,p){p=Math.max(0,Math.min(1,p));const t=1-(1-p)**2;return {...b,x:Math.round((a.x+(b.x-a.x)*t)*16)/16,y:Math.round((a.y+(b.y-a.y)*t)*16)/16}}
function tileAt(v,r,x,y,m){if(!v||!r.width||!r.height||x<r.left||y<r.top||x>=r.left+r.width||y>=r.top+r.height)return null;const tx=Math.floor(v.x+(x-r.left)/r.width*v.cols),ty=Math.floor(v.y+(y-r.top)/r.height*v.rows);return tx>=0&&ty>=0&&tx<m.width&&ty<m.height?{x:tx,y:ty}:null}
// Per-floor UI-only observations. No knowledge of a hidden item's new position or identity.
function rememberItems(s,D,visible,memory){
 const items=[...(s.items||[]),...(s.shops||[]).flatMap(z=>z.stock||[])],m=s.map;
 const sees=(x,y)=>!!visible?.[D.idx(m,x,y)];
 // A remembered item is invalidated when its old tile can be seen and no longer contains it.
 const byId=new Map(items.map(i=>[i.uid,i]));
 for(const [uid,p] of memory){if(!sees(p.x,p.y))continue;const i=byId.get(uid);if(!i||i.x!==p.x||i.y!==p.y)memory.delete(uid)}
 for(const i of items)if(sees(i.x,i.y))memory.set(i.uid,{x:i.x,y:i.y});
 return memory
}
function mini(s,E,D,canvas,ctx,visible=null,memory=new Map(),transparent=false){
 const m=s.map,T=4,w=m.width*T,h=m.height*T;if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
 if(transparent)ctx.clearRect?.(0,0,w,h);ctx.fillStyle=transparent?"#20241f44":"#20241f";ctx.fillRect(0,0,w,h);
 const index=z=>D.idx(m,z.x,z.y),seen=z=>!!m.seen[index(z)],sees=z=>!!visible?.[index(z)],canReveal=!E.S.has(s.player,"seal")&&!E.S.has(s.player,"blind"),revealStairs=canReveal&&E.G.has(s.player,"reveal_stairs"),revealItems=canReveal&&E.G.has(s.player,"reveal_items"),revealEnemies=canReveal&&E.G.has(s.player,"reveal_enemies");
 const shops=new Set((s.shops||[]).map(z=>z.room));
 for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){const i=D.idx(m,x,y);if(!m.seen[i])continue;ctx.fillStyle=m.tiles[i]===2?"#5289aa":m.tiles[i]===3?"#8c8175":m.tiles[i]===1?(shops.has(m.roomIds?.[i])?"#b78749":"#a5ab86"):"#50594c";ctx.fillRect(x*T,y*T,T,T)}
 // Known traps and remembered item locations. Shop goods are items, with the same visibility rules.
 for(const z of s.traps||[])if(z.revealed&&seen(z)){ctx.fillStyle="#c18be5";ctx.fillRect(z.x*T,z.y*T,4,4)}
 const markers=new Map(memory);const items=[...(s.items||[]),...(s.shops||[]).flatMap(z=>z.stock||[])];
 for(const i of items)if(sees(i)||revealItems)markers.set(i.uid,i);
 for(const z of markers.values()){ctx.fillStyle="#f2d359";ctx.fillRect(z.x*T,z.y*T,4,4)}
 const st=m.stairs;if(seen(st)||revealStairs){ctx.fillStyle="#80dcd0";ctx.fillRect(st.x*T,st.y*T,T,T)}
 for(const e of s.enemies||[])if(E.isVisible?E.isVisible(s,e,visible):!e.invisible&&(sees(e)||revealEnemies)){ctx.fillStyle="#ed6262";ctx.fillRect(e.x*T,e.y*T,4,4)}
 ctx.fillStyle="#ffffff";ctx.fillRect(s.player.x*T,s.player.y*T,T,T)
}
root.CapyView={tilePixels:TILE,view,follow,interpolate,tileAt,rememberItems,mini,trackFacings,spriteFacing,swingPose};root.CapyRender=draw;
})(globalThis);
