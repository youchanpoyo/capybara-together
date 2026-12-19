const assert=require('assert/strict'),E=require('../js/engine').init(require('../capybara_master_v0.1.json')),G=E.G;
let traps=0,marks=0,status=0;
for(const d of E.master.traps)for(const mode of ['EASY','NORMAL','HARD']){
 const s=E.create(617);s.tutorialStatus='cleared';s.difficulty=mode;assert(E.act(s,{type:'enter',dungeon:'D01'}));s.floor=Math.max(1,d.min_floor);E.generate(s);s.traps=[];s.items=[];s.enemies=[];const pos=E.T.freeCells(s,{excludeStart:true})[0];assert(pos);Object.assign(s.player,pos);s.traps.push(E.T.make(s,d.id,pos.x,pos.y));const r=E.T.trigger(s);assert(r.triggered,d.id);assert(Number.isFinite(s.player.hp),d.id);assert(s.traps[0].revealed);assert(E.valid(s),d.id+' '+mode);traps++;
}
for(const [id,d] of Object.entries(E.c.status)){
 const s=E.create(121);s.tutorialStatus='cleared';assert(E.act(s,{type:'enter',dungeon:'D01'}));const P=s.player;P.equipment={weapon:null,shield:null,ring1:null,ring2:null};assert(E.S.apply(s,P,id,3),id);assert(E.S.has(P,id));E.S.cure(s,P,[id]);assert(!E.S.has(P,id));status++
}
for(const d of E.master.marks){let s=E.create(11);const i=G.newItem(s,d.id.startsWith('W:')?'W50':'S30');i.marks=[d.id.split(':')[1]];assert(G.itemValid(i),d.id);for(const e of d.effects)assert(G.effects(i).some(x=>JSON.stringify(x)===JSON.stringify(e)),d.id);marks++}
console.log('PASS trap/mode cases',traps,'status apply/cure',status,'mark data/effect routing',marks);
