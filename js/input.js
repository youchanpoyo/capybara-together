/* Presentation-only pointer hold. A short press is one click; release after repeat never clicks again. */
(function(root){
"use strict";
function create({repeat,allowed,schedule=setTimeout,cancel=clearTimeout}){
 let held=null,consumed=new WeakSet();
 function stop(){if(held){cancel(held.timer);held=null}}
 function down(button,dir,e){if(e.button!==0||e.isPrimary===false||!allowed())return;stop();consumed.delete(button);const h={button,dir,id:e.pointerId,timer:null};held=h;button.setPointerCapture?.(e.pointerId);
  function tick(){if(held!==h)return;consumed.add(button);if(!allowed()||!repeat(dir,h)){stop();return}if(held===h)h.timer=schedule(tick,150)}
  h.timer=schedule(tick,330)
 }
 function up(e){if(held&&held.id===e.pointerId)stop()}
 function cancelPointer(e){if(held&&held.id===e.pointerId){consumed.add(held.button);stop()}}
 function interrupt(){if(held){consumed.add(held.button);stop()}}
 function click(button,e,once){if(consumed.has(button)){consumed.delete(button);if(e?.detail!==0)return}if(allowed())once()}
 return {down,up,cancelPointer,interrupt,click}
}
root.CapyHold=create;if(typeof module!=="undefined"&&module.exports)module.exports=create;
})(globalThis);
