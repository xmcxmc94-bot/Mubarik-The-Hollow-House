'use strict';
const HC=MC.rgb,TILE=3.5,CEIL=3.55,WX=25,WZ=21;
const HCdata=[
 {name:'The Bedroom',sub:'Midnight',wall:'#68534f',wood:'#483329',floor:'#654534',key:'Bedroom key',item:'key',spots:[[12,6]],note:'The bedroom key was taken to the upstairs study. Wardrobes can conceal you. Keep quiet when the Stalker is close.'},
 {name:'The Dark Hallways',sub:'The house listens',wall:'#51484d',wood:'#3c2b27',floor:'#514033',key:'Hall key',item:'key',spots:[[4,5]],note:'The hall key lies in the west parlor. A thrown object can draw the Stalker away.'},
 {name:'The Basement',sub:'Restore the current',wall:'#5b5d56',wood:'#343734',floor:'#454842',key:'Fuse',item:'fuse',spots:[[4,5],[12,5],[21,14]],note:'Electrical sequence: switch 2, then 1, then 3. Fit all three fuses into the panel before resetting power.'},
 {name:'The Hidden Tunnels',sub:'Below the foundations',wall:'#59534c',wood:'#3b3730',floor:'#49443c',key:'Seal fragment',item:'seal',spots:[[4,5],[12,5],[21,14]],note:'The tunnel seal opens in this order: moon, eye, star. Gather the three fragments and place them in the seal.'},
 {name:'The Final Escape',sub:'The last door',wall:'#554347',wood:'#352523',floor:'#564033',key:'Exit key',item:'key',spots:[[12,5]],note:'The exit key is in the study. The Stalker is closer now. Hide until it leaves, then reach the final door.'}
];
const DIRS=[[1,0],[-1,0],[0,1],[0,-1]];
function makeHouse(level){
 let grid=Array.from({length:WZ},()=>Array(WX).fill(false)),rect=(a,b,c,d)=>{for(let z=b;z<=d;z++)for(let x=a;x<=c;x++)grid[z][x]=true};
 rect(1,13,6,19);rect(5,16,21,16);rect(2,3,7,9);rect(5,8,5,14);
 rect(10,3,15,9);rect(12,8,12,16);rect(18,11,23,18);rect(20,5,20,13);rect(18,1,23,6);
 if(level===1){
  // A divided west parlor and a narrow approach to the east wing.
  for(let [x,z] of [[3,6],[4,6],[6,6],[7,6],[14,4],[14,5],[14,6],[11,8],[18,13],[19,13]])grid[z][x]=false;
 }
 if(level===2){
  for(let [x,z] of [[10,4],[10,5],[10,6],[15,4],[15,5],[15,6],[18,12],[19,12],[22,12],[23,12]])grid[z][x]=false;
  rect(7,10,9,10);rect(7,10,7,13);rect(8,10,8,12);
 }
 if(level===3){
  grid=Array.from({length:WZ},()=>Array(WX).fill(false));
  rect(1,13,6,19);rect(5,16,21,16);rect(5,8,5,14);
  rect(3,4,6,7);rect(5,7,5,9);rect(11,4,14,8);rect(12,8,12,16);
  rect(19,12,22,17);rect(20,5,20,13);rect(19,2,22,5);
  rect(7,15,9,15);rect(9,15,9,16);rect(16,16,16,18);rect(16,18,19,18);rect(19,17,19,18);
 }
 if(level===4){rect(6,11,9,11);rect(9,11,9,16);rect(16,9,16,16);rect(15,9,16,9)}
 let sx=level===1||level===3?-1:1,sz=level===2?-1:1;
 const pos=(x,z)=>[(x-12)*TILE*sx,(z-10)*TILE*sz];
 const cell=(x,z)=>[Math.round(x/(TILE*sx)+12),Math.round(z/(TILE*sz)+10)];
 const valid=(x,z)=>x>=0&&x<WX&&z>=0&&z<WZ&&grid[z][x];
 let doors=[[5,11,'z'],[12,11,'z'],[8,16,'x'],[20,9,'z']].map(([x,z,axis],i)=>({cx:x,cz:z,axis,gate:i===3,open:0,target:0}));
 if(level===3)doors.push({cx:16,cz:16,axis:'x',gate:false,secret:true,revealed:false,open:0,target:0});
 let hides=[{cx:2,cz:15,type:'wardrobe'},{cx:3,cz:15,type:'bed'},{cx:11,cz:5,type:'furniture'},{cx:19,cz:15,type:'storage'}];
 let items=HCdata[level].spots.map(([x,z],i)=>({cx:x,cz:z,type:HCdata[level].item,id:'goal'+i,taken:false}));
 items.push({cx:4,cz:14,type:'battery',id:'battery0'},{cx:14,cz:8,type:'battery',id:'battery1'},{cx:6,cz:17,type:'decoy',id:'decoy0'},
 {cx:22,cz:13,type:'decoy',id:'decoy1'},{cx:5,cz:14,type:'note',id:'note'});
 let puzzle=(level===2||level===3)?{cx:13,cz:7,done:false}:null;
 let props=[{cx:2,cz:18,type:'bookshelf'},{cx:6,cz:18,type:'dresser'},{cx:6,cz:7,type:'bookshelf'},{cx:22,cz:17,type:'dresser'}];
 return {level,grid,sx,sz,pos,cell,valid,doors,hides,items,puzzle,props,lights:[],staticMesh:null,exit:[21,3],spawn:[4,17],stalkerStart:[5,5]};
}
function doorAt(h,x,z){return h.doors.find(d=>d.cx===x&&d.cz===z)}
function gateReady(h){let data=HCdata[h.level];return h.items.filter(i=>i.type===data.item).every(i=>i.taken)&&(!h.puzzle||h.puzzle.done)}
function openCell(h,x,z,monster=false){let [a,b]=h.cell(x,z);if(!h.valid(a,b))return false;let d=doorAt(h,a,b);return !d||d.open>.72||monster&&(!d.secret||d.revealed)&&(!d.gate||gateReady(h))}
function sightLine(h,x,z,xx,zz){
 let n=Math.ceil(Math.hypot(xx-x,zz-z)/.32);
 for(let i=1;i<n;i++){let t=i/n;if(!openCell(h,MC.mix(x,xx,t),MC.mix(z,zz,t)))return false}return true
}
function buildHouse(h,quality){
 let b=new MC.Batch(),data=HCdata[h.level],wall=HC(data.wall),wood=HC(data.wood),floor=HC(data.floor),stone=h.level===2||h.level===3;
 let trim=HC('#302622'),gold=HC('#806c4e'),rng=MC.rng(4356+h.level*998);
 const place=(x,z,dx,dz)=>{let [a,c]=MC.rot(dx,dz,0);return [x+a,z+c]};
 function wallEdge(x,z,dx,dz){
  let cx=x+dx*TILE/2,cz=z+dz*TILE/2,ang=dx?Math.PI/2:0;
  b.box(cx,CEIL/2,cz,TILE+.05,CEIL,.18,wall,ang,stone?4:2);
  b.box(cx,.53,cz,TILE+.08,1.06,.23,wood,ang,stone?4:3);
  b.box(cx,1.08,cz,TILE+.09,.09,.29,trim,ang,3);
  b.box(cx,.11,cz,TILE+.09,.19,.29,trim,ang,3);
  b.box(cx,CEIL-.13,cz,TILE+.10,.19,.31,trim,ang,3);
  // Wall panels with raised moulding and occasional framed portraits.
  if(!stone&&rng()<.32){
   let ix=-dx,iz=-dz,xx=cx+ix*.18,zz=cz+iz*.18;
   b.box(xx,2.18,zz,1.04,1.26,.12,gold,ang,6);
   b.box(xx+ix*.075,2.18,zz+iz*.075,.87,1.08,.08,HC('#222827'),ang,0);
   b.sphere(xx+ix*.13,2.37,zz+iz*.13,.20,.25,.15,HC('#8d7866'),0,9,9,5);
   b.sphere(xx+ix*.13,1.94,zz+iz*.13,.33,.23,.15,HC('#403b3a'),0,8,9,5);
  }else if(!stone&&rng()<.14){
   let ix=-dx,iz=-dz,xx=cx+ix*.20,zz=cz+iz*.20;
   b.box(xx,2.25,zz,.30,.45,.20,gold,ang,6);
   b.sphere(xx+ix*.13,2.4,zz+iz*.13,.095,.22,.095,HC('#b9975e'),7,8,5);
   h.lights.push([xx+ix*.28,2.45,zz+iz*.28,2.6]);
  }
 }
 for(let z=0;z<WZ;z++)for(let x=0;x<WX;x++)if(h.valid(x,z)){
  let [xx,zz]=h.pos(x,z);
  b.quad([xx-TILE/2,0,zz-TILE/2],[xx-TILE/2,0,zz+TILE/2],[xx+TILE/2,0,zz+TILE/2],[xx+TILE/2,0,zz-TILE/2],floor,stone?10:1,[0,1,0]);
  b.quad([xx-TILE/2,CEIL,zz-TILE/2],[xx+TILE/2,CEIL,zz-TILE/2],[xx+TILE/2,CEIL,zz+TILE/2],[xx-TILE/2,CEIL,zz+TILE/2],HC('#65574e'),stone?4:0,[0,-1,0]);
  for(let [dx,dz] of DIRS)if(!h.valid(x+dx,z+dz))wallEdge(xx,zz,dx*h.sx,dz*h.sz);
  if((x+z*3)%9===0){
   b.sphere(xx,CEIL-.04,zz,.23,.08,.23,HC('#92775a'),6,9,5);
   b.sphere(xx,CEIL-.12,zz,.13,.075,.13,HC('#bba47c'),7,9,5);
   h.lights.push([xx,CEIL-.35,zz,stone?2.2:3.6]);
  }
  if(stone&&(x+z)%3===0){
   b.tube([[xx-TILE/2,3.28,zz+1.12],[xx,3.28,zz+1.12],[xx+TILE/2,3.28,zz+1.12]],[.09,.09,.09],HC('#66695f'),6,7,1);
   b.sphere(xx,3.28,zz+1.12,.15,.12,.15,HC('#414741'),6,8,5);
  }
  if(h.level===3&&h.valid(x,z-1)&&h.valid(x,z+1)&&!h.valid(x-1,z)&&!h.valid(x+1,z)&&z%3===0){
   let arch=[[xx-1.55,.06,zz],[xx-1.55,2.1,zz],[xx-.95,3.06,zz],[xx,3.38,zz],[xx+.95,3.06,zz],[xx+1.55,2.1,zz],[xx+1.55,.06,zz]];
   b.tube(arch,arch.map(()=>.16),HC('#514a40'),4,8,2);
  }
 }
 // Door jambs and header are permanent; leaves are animated separately.
 for(let d of h.doors){
  let [x,z]=h.pos(d.cx,d.cz),a=d.axis==='z'?0:Math.PI/2;d.angle=a;
  for(let s of [-1,1]){
   let [dx,dz]=MC.rot(s*1.13,0,a);b.box(x+dx,1.48,z+dz,.18,2.96,.32,wood,a,3);
   b.box(x+dx,1.48,z+dz,.07,2.96,.37,gold,a,6);
   [dx,dz]=MC.rot(s*1.51,0,a);b.box(x+dx,CEIL/2,z+dz,.48,CEIL,.18,wall,a,stone?4:2);
  }
  b.box(x,3,z,2.45,.22,.32,wood,a,3);
  b.box(x,3.30,z,TILE,.5,.18,wall,a,stone?4:2);
 }
 const reserved=new Set([...h.items,...h.hides,...h.doors,...h.props,...(h.puzzle?[h.puzzle]:[])].map(o=>o.cx+','+o.cz));
 reserved.add(h.spawn.join(','));reserved.add(h.exit.join(','));
 // Sparse furnishing leaves the center of each room and all doorways clear.
 for(let z=2;z<WZ-1;z++)for(let x=2;x<WX-1;x++)if(h.valid(x,z)&&!reserved.has(x+','+z)){
  let neighbors=DIRS.filter(([a,c])=>h.valid(x+a,z+c)).length;
  if(neighbors===4&&rng()<.105)h.props.push({cx:x,cz:z,type:rng()<.5?'table':'crate',offset:true});
 }
 for(let p of [...h.props,...h.hides])furnish(b,h,p,wood,gold);
 if(!stone){
  // Tall arched windows overlook the rain-dark grounds.
  for(let cz of [16,18]){
   let [tx,tz]=h.pos(1,cz),ox=tx-h.sx*TILE/2+h.sx*.13,oz=tz,ang=-h.sx*Math.PI/2;
   let point=(u,y,v)=>{let [dx,dz]=MC.rot(u,v,ang);return [ox+dx,y,oz+dz]};
   let panel=(u,y,v,w,hh,d,c,m)=>{let p=point(u,y,v);b.round(...p,w,hh,d,.035,c,ang,m)};
   panel(0,1.96,.015,1.74,2.5,.13,wood,3);
   panel(0,1.95,.10,1.49,2.20,.07,HC('#293742'),11);
   let center=point(0,2.36,.15);
   for(let i=0;i<16;i++){
    let a=i*Math.PI/16,c=(i+1)*Math.PI/16;
    b.tri(center,point(Math.cos(a)*.74,2.36+Math.sin(a)*.63,.15),point(Math.cos(c)*.74,2.36+Math.sin(c)*.63,.15),HC('#293742'),11);
   }
   let arch=[];for(let i=0;i<=12;i++){let a=i*Math.PI/12;arch.push(point(Math.cos(a)*.79,2.36+Math.sin(a)*.69,.20))}
   b.tube(arch,arch.map(()=>.045),gold,6,6,1);
   panel(0,1.96,.19,.055,1.91,.055,wood,3);panel(0,1.88,.19,1.54,.055,.06,wood,3);
   panel(0,.77,.20,1.98,.14,.38,wood,3);
  }
  let [cx,cz]=h.pos(4,16);
  b.cone(cx,2.76,cz,.045,.045,.76,gold,8,6);
  let circle=[];for(let i=0;i<=24;i++){let a=i*Math.PI*2/24;circle.push([cx+Math.cos(a)*.64,2.68,cz+Math.sin(a)*.64])}
  b.tube(circle,circle.map(()=>.035),gold,6,6,1);
  for(let i=0;i<6;i++){let a=i*Math.PI/3,x=cx+Math.cos(a)*.64,z=cz+Math.sin(a)*.64;
   b.cone(x,2.68,z,.045,.045,.20,wood,7,3);b.sphere(x,2.93,z,.048,.10,.048,HC('#c0a07a'),7,8,5);
  }
  h.lights.push([cx,2.85,cz,5]);
 }
 // Oval rugs, with inset borders and brass studs.
 if(!stone)for(let [cx,cz] of [[4,16],[5,6],[12,6],[21,14],[21,4]]){
  let [x,z]=h.pos(cx,cz);
  b.sphere(x,.017,z,1.45,.018,1.15,HC('#392a2b'),5,20,5);
  b.sphere(x,.032,z,1.33,.017,1.04,HC('#684240'),5,20,5);
 }
 if(h.puzzle){
  let [x,z]=h.pos(h.puzzle.cx,h.puzzle.cz);
  b.round(x,1.35,z,.8,1.1,.42,.08,HC('#494943'),0,6);
  b.box(x,1.45,z-.23,.6,.52,.05,HC('#252d2c'),0,0);
 }
 let [ex,ez]=h.pos(...h.exit);
 b.round(ex,1.48,ez,2.1,2.96,.42,.09,wood,0,3);
 for(let s of [-1,1]){
  b.round(ex+s*.47,1.57,ez+.23,.79,2.5,.08,.04,HC('#4b372d'),0,3);
  b.sphere(ex+s*.14,1.22,ez+.3,.07,.07,.06,gold,6,9,6);
 }
 b.round(ex,3.23,ez,1.14,.35,.28,.04,HC('#5c3029'),0,6);
 // An illuminated exit indicator.
 let glyphs=['111/100/110/100/111','101/101/010/101/101','111/010/010/010/111','111/010/010/010/010'];
 glyphs.forEach((g,k)=>g.split('/').forEach((row,j)=>[...row].forEach((v,i)=>{
  if(v==='1')b.box(ex-.38+(k*4+i)*.052,3.335-j*.052,ez+.15,.046,.046,.025,HC('#dc9a69'),0,7);
 })));
 h.staticMesh=renderer.upload(b);
}
function propPosition(h,p){let [x,z]=h.pos(p.cx,p.cz);return [x+(p.offset?.95:0),z+(p.offset?.85:0)]}
function itemPosition(h,o){let [x,z]=h.pos(o.cx,o.cz);return [x+.95,z-.65]}
function canStand(h,x,z,r=.26){
 for(let [dx,dz] of [[0,0],[r,r],[r,-r],[-r,r],[-r,-r]]){
  let [cx,cz]=h.cell(x+dx,z+dz);
  if(!h.valid(cx,cz))return false;
  let d=doorAt(h,cx,cz);if(d&&d.open<.76)return false;
 }
 for(let p of [...h.props,...h.hides]){
  let [px,pz]=propPosition(h,p),w=p.type==='bed'?.72:p.type==='wardrobe'?.71:p.type==='storage'?.82:p.type==='table'||p.type==='furniture'?.62:.48;
  let d=p.type==='bed'?1.04:p.type==='wardrobe'?.38:p.type==='storage'?.63:.45;
  if(Math.abs(x-px)<w+r&&Math.abs(z-pz)<d+r)return false;
 }
 return true;
}
function drawDoor(b,h,d){
 if(d.secret&&!d.revealed){
  let [x,z]=h.pos(d.cx,d.cz),a=d.angle;
  b.box(x,CEIL/2,z,TILE,CEIL,.20,HC(HCdata[h.level].wall),a,4);
  return;
 }
 let [x,z]=h.pos(d.cx,d.cz),a=d.angle,hinge=MC.rot(-1.04,0,a),ang=a+d.open*1.48;
 let [dx,dz]=MC.rot(1.04,0,ang),cx=x+hinge[0]+dx,cz=z+hinge[1]+dz;
 let col=HC(HCdata[h.level].wood),gold=HC('#937b56');
 b.round(cx,1.43,cz,2.08,2.86,.14,.055,col,ang,3);
 for(let s of [-1,1]){
  let [ox,oz]=MC.rot(0,s*.09,ang);
  for(let y of [.75,1.98]){
   b.round(cx+ox,y,cz+oz,1.71,1.02,.055,.025,HC('#574036'),ang,3);
   b.round(cx+ox*1.4,y,cz+oz*1.4,1.51,.84,.04,.018,col,ang,3);
  }
  let [hx,hz]=MC.rot(.78,s*.16,ang);b.sphere(cx+hx,1.25,cz+hz,.09,.09,.09,gold,6,10,6);
 }
}
function drawItem(b,h,o,t){
 let [x,z]=itemPosition(h,o),wood=HC('#4e392d'),gold=HC('#b39660');
 b.round(x,.38,z,.63,.72,.56,.04,wood,0,3);
 b.round(x,.76,z,.72,.09,.65,.035,wood,0,3);
 let y=.91+Math.sin(t*2+o.cx)*.025;
 if(o.type==='key'){
  b.tube([[x-.16,y,z],[x-.04,y,z],[x+.16,y,z]],[.034,.03,.03],gold,6,7,2);
  for(let j=0;j<10;j++){let a=j*Math.PI*2/10;b.sphere(x-.20+Math.cos(a)*.09,y,z+Math.sin(a)*.09,.036,.036,.036,gold,6,6,4)}
  b.box(x+.12,y,z+.055,.07,.06,.12,gold,0,6);
 }else if(o.type==='battery'){
  b.round(x,y,z,.19,.24,.19,.035,HC('#64786b'),0,6);b.box(x,y+.14,z,.10,.04,.10,gold,0,6);
 }else if(o.type==='note'){
  b.round(x,.825,z,.36,.035,.43,.015,HC('#ad9976'),.14,5);
 }else if(o.type==='fuse'){
  b.round(x,y,z,.28,.22,.22,.04,HC('#737f76'),0,6);
  b.box(x,y+.12,z,.18,.035,.12,gold,0,7);
 }else if(o.type==='seal'){
  b.sphere(x,y,z,.15,.15,.15,HC('#858ba0'),6,8,6);
 }else if(o.type==='decoy'){
  b.sphere(x,y,z,.12,.18,.12,HC('#65736c'),6,10,6);
 }
 // A dim glint helps locate small objects without flooding the room.
 if(o.type!=='note')b.sphere(x+.10,y+.13,z,.022,.022,.022,HC('#9f8861'),7,6,4);
}
function furnish(b,h,p,wood,gold){
 let [x,z]=h.pos(p.cx,p.cz);
 if(p.offset){x+=.95;z+=.85}
 const box=(xx,y,zz,w,hh,d,c,mat=3,r=.05)=>b.round(xx,y,zz,w,hh,d,r,c,0,mat);
 // Ground contact shadow.
 b.sphere(x,.012,z,.84,.012,.73,HC('#292522'),0,12,4);
 if(p.type==='wardrobe'){
  box(x,1.35,z,1.42,2.7,.76,wood);box(x,2.72,z,1.55,.16,.87,wood);
  for(let s of [-1,1]){
   box(x+s*.34,1.4,z-.4,.61,2.34,.10,HC('#574035'));
   box(x+s*.34,1.5,z-.46,.47,1.87,.045,wood);
   b.sphere(x+s*.10,1.25,z-.51,.055,.07,.05,gold,6,8,5);
  }
 }else if(p.type==='bed'){
  box(x,.43,z,1.48,.23,2.1,wood);box(x,.64,z,1.37,.25,1.98,HC('#76685c'),5,.11);
  box(x,.80,z+.22,1.39,.15,1.46,HC('#584044'),5,.08);
  box(x,.86,z-.71,1.10,.19,.48,HC('#8e8173'),5,.09);
  box(x,.92,z-1,1.56,1.05,.13,wood);
  for(let a of [-.59,.59])for(let c of [-.85,.85])box(x+a,.2,z+c,.13,.4,.13,wood);
  for(let a of [-.71,.71])for(let c of [-.98,.98]){
   b.cone(x+a,.35,z+c,.055,.045,2.25,wood,8,3);
   b.sphere(x+a,2.64,z+c,.09,.12,.09,gold,6,9,6);
  }
  box(x,2.54,z,1.56,.15,2.12,HC('#60474a'),5,.07);
  for(let a of [-.71,.71])for(let c of [-.98,.98]){
   b.tube([[x+a,2.50,z+c],[x+a*1.03,2.1,z+c],[x+a*.94,1.65,z+c]],[.13,.09,.055],HC('#614448'),5,8,2);
  }
 }else if(p.type==='furniture'||p.type==='table'){
  box(x,.95,z,1.25,.17,.82,wood);
  for(let a of [-.49,.49])for(let c of [-.29,.29])box(x+a,.47,z+c,.12,.92,.12,wood);
  b.sphere(x,.995,z,.47,.025,.26,HC('#3f3430'),5,10,4);
 }else if(p.type==='storage'){
  box(x,1.27,z+.53,1.62,2.54,.14,wood);
  for(let s of [-1,1])box(x+s*.75,1.27,z,.15,2.54,1.15,wood);
  box(x,2.5,z,1.65,.16,1.2,wood);
  box(x,1.83,z+.17,1.38,.10,.7,wood);
  box(x-.36,2.1,z+.20,.48,.43,.52,HC('#65503b'));
  box(x+.38,2.1,z+.20,.48,.43,.52,HC('#665442'));
 }else if(p.type==='crate'){
  box(x,.49,z,.96,.98,.94,wood);
  for(let s of [-1,1]){box(x+s*.34,.50,z-.49,.10,.91,.06,HC('#715342'));box(x,.5+s*.35,z-.49,.91,.10,.06,HC('#715342'))}
  box(x+.28,1.18,z+.2,.55,.42,.58,wood);
 }else if(p.type==='bookshelf'){
  box(x,1.20,z+.20,1.24,2.4,.14,wood);
  for(let s of [-1,1])box(x+s*.57,1.2,z,.12,2.4,.52,wood);
  for(let j=0;j<5;j++){
   let y=.14+j*.54;box(x,y,z,1.18,.10,.53,wood);
   if(j<4)for(let k=0;k<7;k++){
    let c=HC(['#64443a','#555247','#4e4541','#755b44','#3d4a48'][(k+j)%5]);
    box(x-.45+k*.145,y+.23,z-.06,.12,.37+(k%3)*.035,.31,c,5,.013);
   }
  }
 }else if(p.type==='dresser'){
  box(x,.62,z,1.2,1.16,.65,wood);box(x,1.23,z,1.32,.12,.74,wood);
  for(let j=0;j<3;j++){
   box(x,.30+j*.34,z-.34,1.04,.29,.08,HC('#5b4033'));
   for(let s of [-1,1])b.sphere(x+s*.32,.30+j*.34,z-.405,.055,.055,.055,gold,6,8,5);
  }
 }
}
