'use strict';
const $=id=>document.getElementById(id),canvas=$('scene');
let renderer;
try{renderer=new HollowRenderer(canvas)}catch(e){$('error').classList.remove('hidden');throw e}
const defaults={volume:65,music:55,sensitivity:50,brightness:110,quality:'Medium',jumpScares:true};
function loadLocal(k,fallback){try{return JSON.parse(localStorage.getItem(k))??fallback}catch(e){return fallback}}
function saveLocal(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}
let opt={...defaults,...loadLocal('hollow-settings',{})},mode='main',previous='main',house=null,player=null,enemy=null,level=0;
let keys=new Set(),yaw=0,pitch=0,flash=true,battery=100,stamina=1,exhausted=false,hidden=null,inventory={},checkpoint=null;
let elapsed=0,clockTime=0,last=0,footClock=0,toastLeft=0,noiseEvents=[],throws=[],target=null,lights=[],lightClock=0,wasLocked=false,drag=null,stepPhase=0;
let modalOrigin='main',puzzleSeq=[],puzzleMessage='',transitionLevel=0,menuMesh=null,menuCamera=null,hideTween=null,scareLeft=0;
function doorScare(){
 if(!opt.jumpScares||scareLeft>0||Math.random()>=.35)return;
 scareLeft=1.12;$('scare').classList.remove('hidden');audioFx('scare',0,1);
}
function clearScare(){scareLeft=0;$('scare').classList.add('hidden')}
function useWard(){
 if(hidden){message('Leave hiding to use the ward.');return}
 if(!enemy||!enemy.awake){message('The ward senses nothing nearby.');return}
 let dx=enemy.x-player.x,dz=enemy.z-player.z,d=Math.hypot(dx,dz);
 let facing=(Math.sin(yaw)*dx-Math.cos(yaw)*dz)/Math.max(.01,d);
 if(d>14||facing<.76||!sightLine(house,player.x,player.z,enemy.x,enemy.z)){
  message('Face the nearby Stalker to use the ward.');return;
 }
 enemy.frozen=35;enemy.moving=0;enemy.path=[];enemy.state='patrol';enemy.grace=0;
 $('wardGlow').classList.remove('active');void $('wardGlow').offsetWidth;$('wardGlow').classList.add('active');
 audioFx('ward');message('The ward holds the Stalker for 35 seconds.');
}
function message(s,d=2.7){$('toast').textContent=s;$('toast').style.opacity=1;toastLeft=d}
function setMode(m){
 if(m!=='play'&&scareLeft>0)clearScare();
 mode=m;keys.clear();
 let gameplay=['play','inventory','note','puzzle'].includes(m);
 $('hud').classList.toggle('hidden',!gameplay);
 $('shade').classList.toggle('hidden',m==='play');
 $('shade').classList.toggle('modal',m!=='main');
 if(m!=='play'&&document.pointerLockElement===canvas)document.exitPointerLock();
}
function capture(){try{let p=canvas.requestPointerLock();if(p&&p.catch)p.catch(()=>{})}catch(e){}}
function panel(html){$('panel').innerHTML=html}
function btn(action,label,primary=false){return '<button '+(primary?'class="primary" ':'')+'data-action="'+action+'">'+label+'</button>'}
function main(){
 setMode('main');loadHouse(0);playerAtSpawn();enemy=null;flash=true;
 panel('<div class="eyebrow">A survival horror game</div><h1><small>MUBARIK</small>The Hollow<br>House</h1><p>Midnight. A locked house. Something is walking the halls.</p><div class="buttons">'+
 btn('new','Play Game',true)+btn('continue','Continue')+btn('settings','Settings')+btn('controls','Controls')+btn('quit','Quit')+'</div><div class="muted">MUBARIK / THE HOLLOW HOUSE</div>');
 if(!loadLocal('hollow-checkpoint',null))$('panel').querySelector('[data-action=continue]').disabled=true;
}
function loadHouse(n){
 if(house&&house.staticMesh)renderer.dispose(house.staticMesh);
 house=makeHouse(n);buildHouse(house,opt.quality);level=n;lights=[];lightClock=0;
}
function playerAtSpawn(){
 clearScare();
 let [x,z]=house.pos(...house.spawn),[xx,zz]=house.pos(5,13);
 player={x,z};yaw=Math.atan2(xx-x,-(zz-z));pitch=0;hidden=null;hideTween=null;flash=true;battery=100;stamina=1;exhausted=false;
 inventory={batteries:1,decoys:1,ward:true,notes:[],items:[]};elapsed=0;noiseEvents=[];throws=[];footClock=0;stepPhase=0;
 resetEnemy();
}
function resetEnemy(){
 let [x,z]=house.pos(...house.stalkerStart);
 enemy={x,z,yaw:0,state:'patrol',goal:null,path:[],repath:0,route:0,phase:0,moving:0,lastSeen:null,search:0,searchWait:0,
  awake:level!==0,grace:8,seen:0,frozen:0};
}
function snapshot(){
 return {level,player:{...player},yaw,pitch,battery,stamina,inventory:JSON.parse(JSON.stringify(inventory)),
  items:house.items.map(i=>i.taken),doors:house.doors.map(d=>d.target),revealed:house.doors.map(d=>!!d.revealed),puzzle:house.puzzle?house.puzzle.done:false};
}
function saveCheckpoint(){
 checkpoint=snapshot();saveLocal('hollow-checkpoint',checkpoint);
}
function restore(s){
 if(!s||s.level<0||s.level>=HCdata.length)return false;
 loadHouse(s.level);playerAtSpawn();
 player={...s.player};yaw=s.yaw;pitch=s.pitch||0;battery=s.battery??100;stamina=s.stamina??1;
 inventory=JSON.parse(JSON.stringify(s.inventory||inventory));
 house.items.forEach((i,k)=>i.taken=!!s.items[k]);
 house.doors.forEach((d,k)=>{d.open=d.target=s.doors[k]||0;if(d.secret)d.revealed=!!s.revealed?.[k]});
 if(house.puzzle)house.puzzle.done=!!s.puzzle;
 checkpoint=s;enemy.grace=12;enemy.awake=level!==0||house.items[0].taken;
 return true;
}
function beginLevel(n){
 loadHouse(n);playerAtSpawn();saveCheckpoint();showLevel();
}
function showLevel(){
 setMode('level');let d=HCdata[level];
 panel('<div class="eyebrow">Chapter '+(level+1)+' / 5</div><h2 class="serif">'+d.name+'</h2><p>'+(level===0?'Mubarik wakes at midnight in an abandoned mansion. The door is locked. Find the key and learn to hide.':d.sub)+'</p><div class="buttons">'+btn('enterLevel','Enter chapter',true)+'</div>');
}
function play(){setMode('play');audioStart();capture()}
function pause(){
 if(!['play','inventory','note','puzzle'].includes(mode))return;
 setMode('pause');panel('<div class="eyebrow">Game paused</div><h2 class="serif">The Hollow House</h2><div class="buttons">'+btn('resume','Resume',true)+btn('retry','Restart checkpoint')+btn('settings','Settings')+btn('controls','Controls')+btn('main','Main menu')+'</div>');
}
function died(){
 hidden=null;setMode('dead');audioFx('stalker',0,1);$('pulse').style.opacity=.8;
 panel('<div class="eyebrow">The Hollow Stalker found you</div><h2 class="serif">Caught</h2><p>The house falls silent again.</p><div class="buttons">'+btn('retry','Retry checkpoint',true)+btn('main','Main menu')+'</div>');
}
function win(){
 setMode('win');saveLocal('hollow-finished',true);try{localStorage.removeItem('hollow-checkpoint')}catch(e){}
 panel('<div class="eyebrow">Escape complete</div><h2 class="serif">The last door</h2><p>Mubarik made it out of the Hollow House. Midnight has finally passed.</p><div class="buttons">'+btn('new','Play again',true)+btn('main','Main menu')+'</div>');
}
function settings(from){
 previous=from;setMode('settings');
 let sliders=[['volume','Master volume',0,100],['music','Horror music',0,100],['sensitivity','Mouse sensitivity',10,100],['brightness','Brightness',60,180]].map(([k,n,min,max])=>'<label class="setting">'+n+' <input type="range" min="'+min+'" max="'+max+'" value="'+opt[k]+'" data-opt="'+k+'"></label>').join('');
 panel('<div class="eyebrow">Preferences</div><h2 class="serif">Settings</h2><div class="settings">'+sliders+'<label class="setting">Graphics quality<select data-opt="quality">'+['Low','Medium','High'].map(q=>'<option '+(q===opt.quality?'selected':'')+'>'+q+'</option>').join('')+'</select></label><label class="setting">Door jump scares<input type="checkbox" data-opt="jumpScares" '+(opt.jumpScares?'checked':'')+'></label></div><div class="row">'+btn('back','Back',true)+'</div>');
}
function controls(from){
 previous=from;setMode('controls');
 let list=[['W A S D','Move'],['Mouse / arrows','Look around'],['Shift','Run'],['Ctrl','Crouch'],['E','Interact / leave hiding spot'],['F','Toggle flashlight'],['Q','Activate the ward'],['Tab','Inventory / use battery'],['G','Throw a distraction'],['Esc','Pause / close panel']];
 panel('<div class="eyebrow">Field guide</div><h2 class="serif">Controls</h2><div class="controls">'+list.map(([k,n])=>'<kbd>'+k+'</kbd><span>'+n+'</span>').join('')+'</div><p>Listen for the Stalker. Running and opening doors make noise. Use E near a wardrobe, bed, furniture or storage to hide.</p><div class="row">'+btn('back','Back',true)+'</div>');
}
function inventoryPanel(){
 setMode('inventory');
 let lines=[['Flashlight',Math.round(battery)+'%'],['Spare batteries',inventory.batteries],['Distractions',inventory.decoys],['Protective ward','Ready · Q'],...inventory.items.map(x=>[x,'Collected'])];
 let notes=inventory.notes.map((n,i)=>btn('read'+i,'Read note '+(i+1))).join('');
 panel('<div class="eyebrow">Mubarik / Supplies</div><h2 class="serif">Inventory</h2><div class="inventory">'+lines.map(([n,v])=>'<div class="invItem"><span>'+n+'</span><strong>'+v+'</strong></div>').join('')+'</div><div class="row">'+(inventory.batteries?btn('battery','Use battery'):'' )+notes+btn('closeModal','Close',true)+'</div><p class="muted">The Stalker can still move while your inventory is open.</p>');
}
function notePanel(index=0){
 setMode('note');let text=inventory.notes[index]||HCdata[level].note;
 panel('<div class="eyebrow">Found note</div><h2 class="serif">A handwritten note</h2><p class="serif" style="font-size:20px">'+text+'</p><div class="row">'+btn('closeModal','Put away',true)+'</div>');
}
function puzzlePanel(){
 setMode('puzzle');puzzleSeq=[];puzzleMessage='';drawPuzzle();
}
function drawPuzzle(){
 let electric=level===2,labels=electric?['1','2','3']:['☾','◉','✦'];
 panel('<div class="eyebrow">'+(electric?'Electrical panel':'Tunnel seal')+'</div><h2 class="serif">'+(electric?'Restore power':'Align the symbols')+'</h2><p>'+ (electric?'The fuses are installed. Enter the switch sequence from the note.':'The fragments are fitted. Select the symbols in the order written in the note.')+'</p><div class="puzzleButtons">'+labels.map((x,i)=>btn('symbol'+i,x)).join('')+'</div><p>'+puzzleMessage+'</p><div class="row">'+btn('closeModal','Close')+'</div>');
}
function puzzleInput(i){
 let seq=level===2?[1,0,2]:[0,1,2];puzzleSeq.push(i);
 if(puzzleSeq.some((x,k)=>x!==seq[k])){puzzleSeq=[];puzzleMessage='The mechanism resets.';audioFx('door');drawPuzzle();return}
 if(puzzleSeq.length===3){
  house.puzzle.done=true;inventory.items=inventory.items.filter(x=>x!=='Fuse'&&x!=='Seal fragment');
  setMode('play');saveCheckpoint();message('Mechanism unlocked. Checkpoint saved.');audioFx('pickup');capture();return;
 }
 puzzleMessage='Sequence: '+puzzleSeq.length+' / 3';drawPuzzle();
}
function closeModal(){play()}
$('panel').addEventListener('input',e=>{
 let k=e.target.dataset.opt;if(!k)return;opt[k]=k==='quality'?e.target.value:k==='jumpScares'?e.target.checked:Number(e.target.value);saveLocal('hollow-settings',opt);
});
$('panel').addEventListener('click',e=>{
 let b=e.target.closest('button');if(!b)return;let a=b.dataset.action;
 if(a==='new'){beginLevel(0);audioStart()}
 else if(a==='continue'){let s=loadLocal('hollow-checkpoint',null);if(restore(s)){showLevel();audioStart()}else message('No checkpoint found.')}
 else if(a==='enterLevel'||a==='resume'||a==='closeModal')play();
 else if(a==='retry'){let s=checkpoint||loadLocal('hollow-checkpoint',null);if(restore(s)){showLevel();$('pulse').style.opacity=0}else main()}
 else if(a==='settings')settings(mode);
 else if(a==='controls')controls(mode);
 else if(a==='back'){if(previous==='pause')pauseReturn();else main()}
 else if(a==='main'){main();$('pulse').style.opacity=0}
 else if(a==='quit'){
  setMode('closed');panel('<div class="eyebrow">Session ended</div><h2 class="serif">Goodbye</h2><div class="buttons">'+btn('main','Back to menu',true)+'</div>');try{window.close()}catch(e){}
 }
 else if(a==='battery'){if(inventory.batteries>0&&battery<99){inventory.batteries--;battery=100;message('Flashlight battery replaced.')}inventoryPanel()}
 else if(a&&a.startsWith('read'))notePanel(Number(a.slice(4)));
 else if(a&&a.startsWith('symbol'))puzzleInput(Number(a.slice(6)));
});
function pauseReturn(){setMode('play');pause()}
function hear(x,z,r,kind){noiseEvents.push({x,z,r,kind,age:0,heard:false})}
function interactables(){
 let list=[];
 for(let o of house.items)if(!o.taken){let [x,z]=itemPosition(house,o);list.push({kind:'item',o,x,z,label:o.type==='key'?HCdata[level].key:o.type==='seal'?'Seal fragment':o.type==='fuse'?'Fuse':o.type==='note'?'Note':o.type==='battery'?'Battery':'Throwing object'})}
 for(let d of house.doors){let [x,z]=house.pos(d.cx,d.cz);list.push({kind:'door',o:d,x,z,label:d.secret&&!d.revealed?'Examine loose panel':d.gate&&!gateReady(house)?'Locked door':d.target?'Close door':'Open door'})}
 for(let p of house.hides){let [x,z]=propPosition(house,p);list.push({kind:'hide',o:p,x,z,label:'Hide '+({wardrobe:'in wardrobe',bed:'under bed',furniture:'behind furniture',storage:'in storage'}[p.type])})}
 if(house.puzzle){let [x,z]=house.pos(house.puzzle.cx,house.puzzle.cz);list.push({kind:'puzzle',o:house.puzzle,x,z,label:house.puzzle.done?'Completed panel':level===2?'Electrical panel':'Tunnel seal'})}
 let [x,z]=house.pos(...house.exit);list.push({kind:'exit',x,z,label:'Use exit'});
 return list;
}
function findTarget(){
 if(hidden)return {kind:'unhide',label:'Leave hiding spot'};
 let best=null,score=Infinity,fx=Math.sin(yaw),fz=-Math.cos(yaw);
 for(let a of interactables()){
  let dx=a.x-player.x,dz=a.z-player.z,d=Math.hypot(dx,dz);
  if(d>2.45)continue;
  let facing=(dx*fx+dz*fz)/Math.max(.01,d);
  if(facing<-.22&&d>1.1)continue;
  let s=d+Math.max(0,1-facing)*.55;
  if(s<score){best=a;score=s}
 }return best;
}
function interact(){
 let a=findTarget();if(!a)return;
 if(a.kind==='unhide'){
  let old=hidden,from=[player.x,old.type==='bed'?.38:old.type==='furniture'?.82:old.type==='storage'?1:1.58,player.z];
  player.x=old.x;player.z=old.z;hidden=null;hideTween={from,to:[player.x,1.62,player.z],time:0};
  if(enemy&&Math.hypot(enemy.x-player.x,enemy.z-player.z)<1.5&&enemy.awake&&!enemy.frozen){died();return}
  audioFx(old.type==='bed'?'bedHide':old.type==='wardrobe'?'wardrobeHide':'clothHide',0,.8);
  message('Left hiding spot.');return;
 }
 if(a.kind==='door'){
  let d=a.o;if(d.gate&&!gateReady(house)){message(house.puzzle&&!house.puzzle.done?'The door has no power or seal.':'The door is locked.');return}
  if(d.secret&&!d.revealed){d.revealed=true;message('A hidden passage opens.');}
  d.target=d.target?0:1;hear(a.x,a.z,9,'door');audioFx('door',0,.9);if(d.target===1)doorScare();return;
 }
 if(a.kind==='hide'){
  let from=[player.x,1.62,player.z],type=a.o.type;
  hidden={x:player.x,z:player.z,type,atX:a.x,atZ:a.z,yaw};
  player.x=a.x+(type==='bed'?.68:0);player.z=a.z+(type==='bed'?0:type==='furniture'?.47:-.47);
  yaw=type==='bed'?Math.PI/2:0;hidden.yaw=yaw;pitch=0;flash=false;
  hideTween={from,to:[player.x,type==='bed'?.38:type==='furniture'?.82:type==='storage'?1:1.58,player.z],time:0};
  audioFx(type==='bed'?'bedHide':type==='wardrobe'?'wardrobeHide':'clothHide',0,1);
  message('Stay quiet. Press E to leave.');return;
 }
 if(a.kind==='item'){
  let o=a.o;o.taken=true;audioFx('pickup');hear(a.x,a.z,2,'pickup');
  if(o.type==='battery'){inventory.batteries++;message('Battery collected. Use it in inventory.')}
  else if(o.type==='decoy'){inventory.decoys++;message('Distraction collected. Press G to throw.')}
  else if(o.type==='note'){inventory.notes.push(HCdata[level].note);notePanel(inventory.notes.length-1)}
  else{
   let name=o.type==='key'?HCdata[level].key:o.type==='seal'?'Seal fragment':'Fuse';
   inventory.items.push(name);message(name+' collected.');enemy.awake=true;
   if(gateReady(house))message('The exit gate is unlocked.');
  }return;
 }
 if(a.kind==='puzzle'){
  if(a.o.done){message('Already solved.');return}
  let typ=level===2?'fuse':'seal',count=house.items.filter(o=>o.type===typ&&o.taken).length;
  if(count<3){message('Collect all three '+(level===2?'fuses':'fragments')+' first.');return}
  puzzlePanel();return;
 }
 if(a.kind==='exit'){
  if(!gateReady(house)){message('Find the required items and solve the puzzle first.');return}
  if(level===4)win();else{beginLevel(level+1);audioFx('door')}
 }
}
function throwDecoy(){
 if(hidden||inventory.decoys<=0){message(hidden?'Leave hiding to throw an object.':'No distractions left.');return}
 inventory.decoys--;let dx=Math.sin(yaw),dz=-Math.cos(yaw),x=player.x,z=player.z;
 for(let i=1;i<=10;i++){let xx=x+dx*.5,zz=z+dz*.5;if(!openCell(house,xx,zz))break;x=xx;z=zz}
 throws.push({x,z,fromX:player.x,fromZ:player.z,life:.55});message('Object thrown.');audioFx('step',0,.5);
}
document.addEventListener('keydown',e=>{
 if(['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ControlLeft','ControlRight'].includes(e.code)&&['play','inventory','note','puzzle'].includes(mode))e.preventDefault();
 if(e.repeat){keys.add(e.code);return}
 if(e.code==='Escape'){
  if(mode==='play')pause();else if(['inventory','note','puzzle'].includes(mode))play();else if(mode==='pause')play();
  else if(mode==='settings'||mode==='controls'){if(previous==='pause'){setMode('play');pause()}else main()}return;
 }
 if(e.code==='Tab'){
  if(mode==='play')inventoryPanel();else if(mode==='inventory')play();return;
 }
 if(mode!=='play')return;
 if(scareLeft>0)return;
 if(e.code==='KeyE'){interact();return}
 if(e.code==='KeyQ'){useWard();return}
 if(e.code==='KeyF'){if(hidden){message('Leave hiding before using the light.');return}flash=!flash&&battery>0;audioFx('pickup',0,.25);return}
 if(e.code==='KeyG'){throwDecoy();return}
 keys.add(e.code);
});
document.addEventListener('keyup',e=>keys.delete(e.code));
document.addEventListener('pointerlockchange',()=>{let locked=document.pointerLockElement===canvas;if(wasLocked&&!locked&&mode==='play')pause();wasLocked=locked});
window.addEventListener('blur',()=>{keys.clear();if(mode==='play')pause()});
document.addEventListener('mousemove',e=>{
 if(mode!=='play')return;let s=.00075+opt.sensitivity*.000035,dx=0,dy=0;
 if(document.pointerLockElement===canvas){dx=e.movementX;dy=e.movementY}
 else if(drag){dx=e.clientX-drag[0];dy=e.clientY-drag[1];drag=[e.clientX,e.clientY]}
 let y=yaw+dx*s,p=pitch-dy*s;
 if(hidden){let delta=Math.atan2(Math.sin(y-hidden.yaw),Math.cos(y-hidden.yaw));yaw=hidden.yaw+MC.clamp(delta,-.65,.65);pitch=MC.clamp(p,-.6,.6)}
 else{yaw=y;pitch=MC.clamp(p,-1.35,1.35)}
});
canvas.addEventListener('mousedown',e=>{if(mode==='play'&&!document.pointerLockElement){drag=[e.clientX,e.clientY]}});
window.addEventListener('mouseup',()=>drag=null);
function pathTo(x,z,tx,tz){
 let [sx,sz]=house.cell(x,z),[gx,gz]=house.cell(tx,tz);
 if(!house.valid(sx,sz)||!house.valid(gx,gz))return [];
 let start=sz*WX+sx,goal=gz*WX+gx,q=[start],prev=new Int32Array(WX*WZ);prev.fill(-1);prev[start]=start;
 for(let n=0;n<q.length;n++){
  let cur=q[n];if(cur===goal)break;
  let a=cur%WX,b=Math.floor(cur/WX);
  for(let [dx,dz] of DIRS){
   let xx=a+dx,zz=b+dz;if(!house.valid(xx,zz))continue;
   let d=doorAt(house,xx,zz);if(d&&(d.gate&&!gateReady(house)||d.secret&&!d.revealed))continue;
   let id=zz*WX+xx;if(prev[id]!==-1)continue;prev[id]=cur;q.push(id);
  }
 }
 if(prev[goal]===-1)return [];
 let out=[];for(let p=goal;p!==start;p=prev[p])out.push([p%WX,Math.floor(p/WX)]);
 return out.reverse();
}
function angleDelta(a,b){return Math.atan2(Math.sin(b-a),Math.cos(b-a))}
function enemyUpdate(dt){
 if(!enemy)return;
 if(enemy.frozen>0){enemy.frozen=Math.max(0,enemy.frozen-dt);enemy.moving=0;return}
 if(!enemy.awake){if(elapsed>40)enemy.awake=true;else return}
 enemy.grace=Math.max(0,enemy.grace-dt);
 let dx=player.x-enemy.x,dz=player.z-enemy.z,dist=Math.hypot(dx,dz);
 let facing=(Math.sin(enemy.yaw)*dx-Math.cos(enemy.yaw)*dz)/Math.max(.01,dist);
 let range=(flash?12:8)+level*.6,see=!hidden&&dist<range&&facing>.12&&sightLine(house,enemy.x,enemy.z,player.x,player.z);
 if(see){
  if(enemy.state!=='chase'&&enemy.grace<=0)audioFx('stalker',MC.clamp((Math.cos(yaw)*dx+Math.sin(yaw)*dz)/Math.max(1,dist),-1,1),.85);
  enemy.state='chase';enemy.lastSeen={x:player.x,z:player.z};enemy.seen=0;enemy.search=0;
 }else if(enemy.state==='chase'){
  enemy.seen+=dt;
  if(enemy.seen>1.5){enemy.state='search';enemy.search=0;enemy.searchWait=0}
 }
 for(let e of noiseEvents){
  if(e.heard)continue;
  let d=Math.hypot(e.x-enemy.x,e.z-enemy.z),r=e.r*(sightLine(house,enemy.x,enemy.z,e.x,e.z)?1:.62);
  if(d<r&&!see){e.heard=true;if(enemy.state!=='chase'){enemy.state='investigate';enemy.lastSeen={x:e.x,z:e.z};enemy.search=0}}
 }
 let goal=null;
 if(enemy.state==='chase')goal=enemy.lastSeen;
 else if(enemy.state==='investigate'){
  goal=enemy.lastSeen;
  if(goal&&Math.hypot(goal.x-enemy.x,goal.z-enemy.z)<.7){enemy.state='search';enemy.search=0;enemy.searchWait=0}
 }else if(enemy.state==='search'){
  let spots=house.hides.map(p=>{let [x,z]=propPosition(house,p);return {x,z}}).filter(p=>enemy.lastSeen&&Math.hypot(p.x-enemy.lastSeen.x,p.z-enemy.lastSeen.z)<10);
  if(!spots.length&&enemy.lastSeen)spots=[enemy.lastSeen];
  let spot=spots[Math.floor(enemy.search/3.5)%Math.max(1,spots.length)];goal=spot||enemy.lastSeen;
  enemy.search+=dt;
  if(hidden&&dist<1.35){enemy.searchWait+=dt;if(enemy.searchWait>2.3&&enemy.grace<=0){died();return}}
  else enemy.searchWait=0;
  if(enemy.search>10){enemy.state='patrol';enemy.lastSeen=null}
 }else{
  let route=[[5,5],[12,5],[21,14],[5,17]],r=route[enemy.route%route.length];
  let [x,z]=house.pos(...r);goal={x,z};
  if(Math.hypot(x-enemy.x,z-enemy.z)<.65){enemy.route++;enemy.repath=0}
 }
 if(!goal){enemy.moving=0;return}
 let [gx,gz]=house.cell(goal.x,goal.z),gkey=gx+','+gz;
 enemy.repath-=dt;
 if(enemy.repath<=0||enemy.goal!==gkey){
  enemy.path=pathTo(enemy.x,enemy.z,goal.x,goal.z);enemy.goal=gkey;enemy.repath=.65;
 }
 let aim=goal;
 if(enemy.path.length){
  let [cx,cz]=enemy.path[0],[x,z]=house.pos(cx,cz);
  if(Math.hypot(x-enemy.x,z-enemy.z)<.25){enemy.path.shift();if(enemy.path.length){[cx,cz]=enemy.path[0];[x,z]=house.pos(cx,cz)}else{x=goal.x;z=goal.z}}
  aim={x,z};
  let d=doorAt(house,cx,cz);
  if(d&&(!d.gate||gateReady(house))&&Math.hypot(x-enemy.x,z-enemy.z)<3.1){
   d.target=1;if(d.open<.76){enemy.moving=0;return}
  }
 }else{
  let [cx,cz]=house.cell(enemy.x,enemy.z);
  if(cx!==gx||cz!==gz){enemy.moving=0;return}
 }
 let ax=aim.x-enemy.x,az=aim.z-enemy.z,l=Math.hypot(ax,az);
 let speed=enemy.state==='chase'?4.25+level*.18:enemy.state==='investigate'?3.05+level*.10:2.10+level*.09;
 if(l>.07){
  let want=Math.atan2(ax,-az),turn=angleDelta(enemy.yaw,want);
  enemy.yaw+=MC.clamp(turn,-dt*4.6,dt*4.6);
  let step=Math.min(l,speed*dt);
  let xx=enemy.x+ax/l*step,zz=enemy.z+az/l*step;
  let door=doorAt(house,...house.cell(xx,zz));
  if(!door||door.open>.72){enemy.x=xx;enemy.z=zz}
  enemy.moving=1;enemy.phase+=dt*speed*4;
 }else enemy.moving=0;
 if(!hidden&&dist<1.14&&enemy.grace<=0){died();return}
 if(enemy.moving&&dist<14&&Math.random()<dt*.45)audioFx('stalker',MC.clamp(dx/8,-1,1),MC.clamp(1-dist/17,.12,.8));
}
function playerUpdate(dt){
 if(hidden){stamina=Math.min(1,stamina+dt*.18);return}
 let f=(keys.has('KeyW')?1:0)-(keys.has('KeyS')?1:0),r=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0);
 let l=Math.hypot(f,r)||1,ctrl=keys.has('ControlLeft')||keys.has('ControlRight'),run=(keys.has('ShiftLeft')||keys.has('ShiftRight'))&&!ctrl&&!exhausted&&(f||r);
 if(run){stamina=Math.max(0,stamina-dt*.24);if(stamina<=.01)exhausted=true}
 else{stamina=Math.min(1,stamina+dt*.15);if(stamina>.30)exhausted=false}
 let speed=ctrl?1.1:run?3.85:2.18;
 let dx=(Math.sin(yaw)*f+Math.cos(yaw)*r)/l*speed*dt,dz=(-Math.cos(yaw)*f+Math.sin(yaw)*r)/l*speed*dt;
 if(canStand(house,player.x+dx,player.z))player.x+=dx;
 if(canStand(house,player.x,player.z+dz))player.z+=dz;
 let turn=(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0);
 yaw+=turn*dt*1.8;pitch=MC.clamp(pitch+((keys.has('ArrowUp')?1:0)-(keys.has('ArrowDown')?1:0))*dt*1.3,-1.35,1.35);
 if(f||r){
  stepPhase+=dt*(run?13:ctrl?4:8);footClock+=dt;
  let interval=run?.29:ctrl?.92:.49;
  if(footClock>interval){
   footClock=0;audioFx('step',Math.sin(stepPhase)>.0?.22:-.22,ctrl?.22:run?.95:.68);
   hear(player.x,player.z,ctrl?1.5:run?10:4.2,'step');
  }
 }else{footClock=0;stepPhase*=Math.exp(-dt*8)}
}
function update(dt){
 elapsed+=dt;
 if(hideTween){hideTween.time+=dt;if(hideTween.time>.45)hideTween=null}
 for(let d of house.doors)d.open=MC.mix(d.open,d.target,Math.min(1,dt*3.7));
 if(scareLeft>0){scareLeft=Math.max(0,scareLeft-dt);if(scareLeft===0)clearScare();return}
 if(mode==='play')playerUpdate(dt);
 if(flash&&!hidden){battery=Math.max(0,battery-dt*.19);if(battery===0){flash=false;message('Flashlight battery depleted.')}}
 for(let e of noiseEvents)e.age+=dt;noiseEvents=noiseEvents.filter(e=>e.age<2.8);
 for(let t of throws){
  t.life-=dt;if(t.life<=0){hear(t.x,t.z,18,'throw');audioFx('door',0,.45)}
 }throws=throws.filter(t=>t.life>0);
 enemyUpdate(dt);
 if(toastLeft>0){toastLeft-=dt;if(toastLeft<=0)$('toast').style.opacity=0}
}
function nearestLamps(eye){
 let arr=house.lights.map(l=>({l,d:Math.hypot(l[0]-eye[0],l[2]-eye[2])})).filter(o=>o.d<16).sort((a,b)=>a.d-b.d);
 let out=[];
 for(let {l} of arr){
  if(sightLine(house,eye[0],eye[2],l[0],l[2]))out.push(l);
  if(out.length===8)break;
 }
 return out;
}
function sceneCamera(t){
 if(mode==='main'||mode==='closed'){
  let [x,z]=house.pos(4,17),[tx,tz]=house.pos(3.7,14.5);
  return [[x,1.62+Math.sin(t*.5)*.018,z],MC.norm([tx-x,-.03,tz-z])];
 }
 let ctrl=keys.has('ControlLeft')||keys.has('ControlRight'),height=hidden?(hidden.type==='bed'?.38:hidden.type==='furniture'?.82:hidden.type==='storage'?1.0:1.58):ctrl?.96:1.62;
 let bob=mode==='play'&&!hidden?Math.sin(stepPhase)*.027:0;
 let eye=[player.x,height+bob,player.z];
 if(hideTween){let q=MC.smooth(0,.45,hideTween.time);eye=hideTween.from.map((v,i)=>MC.mix(v,hideTween.to[i],q))}
 return [eye,[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)]];
}
function objectiveText(){
 let data=HCdata[level],remaining=house.items.filter(o=>o.type===data.item&&!o.taken).length;
 if(remaining)return data.item==='key'?'Find the '+data.key.toLowerCase()+'.':'Collect '+remaining+' more '+(data.item==='fuse'?'fuses':'seal fragments')+'.';
 if(house.puzzle&&!house.puzzle.done)return level===2?'Restore power at the electrical panel.':'Solve the tunnel seal.';
 return 'Reach the exit beyond the locked gate.';
}
function updateHud(){
 $('levelName').textContent=HCdata[level].name;$('objective').textContent=objectiveText();
 $('batteryText').textContent=Math.ceil(battery)+'%';$('batteryBar').style.width=battery+'%';$('staminaBar').style.width=stamina*100+'%';
 target=mode==='play'?findTarget():null;
 $('interact').textContent=target?'E · '+target.label:'';
 $('quiet').textContent=hidden?'HIDDEN · STAY QUIET':enemy?.frozen>0?'STALKER HELD · '+Math.ceil(enemy.frozen)+'s':exhausted?'EXHAUSTED':flash?'FLASHLIGHT ON':'FLASHLIGHT OFF';
 $('hideView').className=hidden&&mode==='play'?hidden.type:'hidden';
 if(hidden&&mode==='play')$('hideView').id='hideView';
 $('torch').classList.toggle('hidden',mode!=='play'||!flash||!!hidden);
 $('torch').style.transform='translateY('+Math.sin(stepPhase)*2+'px) rotate('+Math.sin(stepPhase*.5)*.6+'deg)';
}
function render(t,dt){
 let [eye,dir]=sceneCamera(t),menu=mode==='main'||mode==='closed';
 lightClock-=dt;if(lightClock<=0){lights=nearestLamps(eye);lightClock=.18}
 let sceneLights=lights.slice();
 if(menu){let [mx,mz]=house.pos(5.1,14.7);sceneLights.unshift([mx,2.6,mz-1.6,11])}
 renderer.begin(eye,dir,sceneLights,opt,t,menu?1.35:flash&&!hidden?Math.min(1,battery/8):0);
 renderer.draw(house.staticMesh);
 let b=new MC.Batch();
 for(let d of house.doors){let [x,z]=house.pos(d.cx,d.cz);if(Math.hypot(x-eye[0],z-eye[2])<32)drawDoor(b,house,d)}
 for(let o of house.items)if(!o.taken){let [x,z]=itemPosition(house,o);if(Math.hypot(x-eye[0],z-eye[2])<20)drawItem(b,house,o,t)}
 if(menu){
  let [x,z]=house.pos(5.1,14.7);addStalker(b,x,z,Math.PI,0,0);
 }else if(enemy&&enemy.awake&&Math.hypot(enemy.x-eye[0],enemy.z-eye[2])<35){
  addStalker(b,enemy.x,enemy.z,enemy.yaw,enemy.phase,enemy.moving);
 }
 for(let q of throws){
  let f=1-q.life/.55,x=MC.mix(q.fromX,q.x,f),z=MC.mix(q.fromZ,q.z,f);
  b.sphere(x,1.35+Math.sin(f*Math.PI)*.7,z,.12,.18,.12,HC('#66736b'),6,8,5);
 }
 renderer.dynamic(b);
 let dist=enemy&&enemy.awake?Math.hypot(enemy.x-player.x,enemy.z-player.z):99;
 let active=['play','inventory','note','puzzle'].includes(mode);
 if(mode!=='dead')$('pulse').style.opacity=active?Math.max(0,(6-dist)/15):0;
 let pan=enemy&&dist<30?MC.clamp((Math.cos(yaw)*(enemy.x-player.x)+Math.sin(yaw)*(enemy.z-player.z))/Math.max(1,dist),-1,1):0;
 audioTick(dist,active,!!hidden,opt.volume,pan,opt.music);
 if(active)updateHud();
}
function loop(ms){
 let t=ms/1000,dt=last?Math.min(.05,Math.max(0,t-last)):0;last=t;clockTime=t;
 if(['play','inventory','note','puzzle'].includes(mode))update(dt);
 render(t,dt);requestAnimationFrame(loop);
}
main();requestAnimationFrame(loop);
