/* Approved sprites only, lazy decode; missing/unapproved images fall back to the prior renderer. */
(function(root){
"use strict";
function source(key,group="dots"){
 const paths=root.CAPY_ART[group];if(!key||!paths||!Object.hasOwn(paths,key))return null;
 return (group==="details"?root.CAPY_DETAIL_INLINE?.[key]:group==="hd"?root.CAPY_HD_INLINE?.[key]:root.CAPY_DOT_INLINE?.[key])||paths[key];
}
function itemKey(i,E){
 if(!i||E.G.practice(i))return null;
 if(i.identified!==true){
  const type=E.G.type(i.id);
  return ["shield","medicine","scroll","staff"].includes(type)?"common/unknown_"+type:"common/unknown";
 }
 const d=E.get(i.id);return d?.category==="meat"?"common/meat":d?.asset_key||null;
}
function init(refresh=()=>{}){
 // Separate bounded caches: low icons remain inexpensive; HD decoding happens only for visible art/equipped gear.
 const caches={dots:new Map(),hd:new Map()},limits={dots:256,hd:64};
 let pending=false;
 function notify(){
  if(typeof root.requestAnimationFrame!=="function"){refresh();return}
  if(!pending){pending=true;root.requestAnimationFrame(()=>{pending=false;refresh()})}
 }
 function load(key,group){
  const src=source(key,group);if(!src||typeof root.Image!=="function")return null;
  const cache=caches[group];let p=cache.get(key);
  if(p){cache.delete(key);cache.set(key,p);return p}
  const img=new root.Image();p={img,ready:false};cache.set(key,p);
  img.onload=()=>{const n=img.naturalWidth;p.ready=img.naturalHeight===n&&(group==="dots"?n===32:n===64||n===128);img.onload=img.onerror=null;if(p.ready&&cache.get(key)===p)notify()};
  img.onerror=()=>{img.onload=img.onerror=null};
  img.src=src;
  for(const [k,v] of cache){if(cache.size<=limits[group])break;if(k!==key){v.img.onload=v.img.onerror=null;cache.delete(k)}}
  return p
 }
 function paint(ctx,key,x,y,w=16,h=w,quality="low"){
  if(!key||typeof ctx.drawImage!=="function")return false;
  const high=quality==="high"&&Object.hasOwn(root.CAPY_ART.hd||{},key)?load(key,"hd"):null;
  const p=high?.ready?high:load(key,"dots");if(!p?.ready)return false;
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
  try{ctx.drawImage(p.img,x,y,w,h);return true}catch{return false}
 }
 return {paint};
}
root.CapyArt=init;root.CapyArt.source=source;root.CapyArt.itemKey=itemKey;
})(globalThis);
