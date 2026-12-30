'use strict';
// The Stalker is an original procedural sculpt, shaped after the supplied silhouette.
const stalkerParts=[];
function buildStalker(){
 let skin=HC('#8d7668'),pale=HC('#ac9383'),hair=HC('#17181b'),cloth=HC('#88715a'),hem=HC('#62503e');
 let body=new MC.Batch(),rng=MC.rng(4292);
 body.sphere(0,2.22,0,.27,.35,.17,skin,9,18,12);
 body.sphere(0,2.68,-.025,.19,.27,.18,pale,9,18,12);
 body.sphere(0,2.49,-.02,.11,.19,.11,skin,9,12,8);
 body.sphere(0,2.65,-.185,.045,.085,.06,pale,9,10,8);
 for(let s of [-1,1]){
  body.sphere(s*.083,2.70,-.168,.056,.035,.035,HC('#302b2a'),9,10,6);
  body.sphere(s*.083,2.70,-.19,.018,.012,.012,HC('#b5a28e'),6,8,5);
 }
 body.sphere(0,2.56,-.175,.062,.016,.025,HC('#493b36'),9,10,5);
 body.sphere(0,2.82,.012,.215,.18,.205,hair,8,18,10);
 body.sphere(0,2.67,.11,.20,.28,.13,hair,8,14,9);
 // Worn fabric with a broken, uneven hem.
 let rings=[],N=42;
 let levels=[[2.43,.16,.13],[2.30,.28,.17],[2.05,.22,.15],[1.75,.19,.14],[1.44,.26,.18],[1.04,.35,.23],[.67,.39,.26]];
 for(let j=0;j<levels.length;j++){
  let [y,rx,rz]=levels[j],ring=[];
  for(let i=0;i<N;i++){
   let a=i*2*Math.PI/N,fold=1+Math.cos(a*14+j*.25)*(.025+j*.012);
   let yy=y-(j===levels.length-1?(rng()*.22+((i%5===0)?.19:0)):0);
   let p=[Math.cos(a)*rx*fold,yy,Math.sin(a)*rz*fold];
   let n=MC.norm([Math.cos(a),.10,Math.sin(a)*1.3]);ring.push([p,n]);
  }rings.push(ring);
 }
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<N;i++){
  let k=(i+1)%N,q=[rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]];
  for(let a of [0,1,2,0,2,3])body.v.push(...q[a][0],...q[a][1],...cloth,5);
 }
 // Separate strands give the long black hair an irregular silhouette.
 for(let i=0;i<34;i++){
  let a=i*2*Math.PI/34,x=Math.cos(a)*.16,z=Math.sin(a)*.15;
  let front=z<-.04,xx=x*(front?1.15:1.5),end=front?1.93+rng()*.28:1.64+rng()*.32;
  if(front&&Math.abs(x)<.075)continue;
  body.tube([[x*.55,2.92,z*.5],[x*1.15,2.79,z*1.13],[xx,2.46,z*1.4],[xx*1.05,end,z*1.35]],
   [.031,.047,.041,.006],i%5===0?HC('#252428'):hair,8,5,2);
 }
 stalkerParts.push({v:body.v,pivot:[0,0,0],kind:'body'});
 for(let s of [-1,1]){
  let arm=new MC.Batch(),p=[s*.25,2.27,0];
  arm.tube([p,[s*.37,2.04,.01],[s*.52,1.66,-.015],[s*.61,1.39,-.07],[s*.68,1.12,-.11]],
   [.092,.087,.064,.059,.043],skin,9,9,3);
  arm.sphere(s*.68,1.08,-.11,.067,.12,.046,skin,9,10,7);
  for(let j=0;j<4;j++){
   let x=s*(.635+j*.029),y=1.06-Math.sin(j*.9)*.025;
   arm.tube([[x,y,-.11],[x+s*.026,y-.12,-.12],[x+s*.015,y-.22-rng()*.04,-.16]],[.019,.015,.004],skin,9,5,2);
  }
  stalkerParts.push({v:arm.v,pivot:p,kind:'arm',side:s});
  let leg=new MC.Batch(),hip=[s*.105,1.47,0];
  leg.tube([hip,[s*.13,1.02,.025],[s*.14,.68,.025],[s*.15,.19,0]],[.12,.10,.073,.045],skin,9,10,3);
  leg.sphere(s*.15,.095,-.065,.072,.085,.17,skin,9,12,7);
  stalkerParts.push({v:leg.v,pivot:hip,kind:'leg',side:s});
 }
}
buildStalker();
function addStalker(b,x,z,yaw,phase,moving){
 let ca=Math.cos(yaw),sa=Math.sin(yaw),walk=Math.sin(phase)*Math.min(1,moving);
 for(let part of stalkerParts){
  let ang=part.kind==='leg'?walk*part.side*.42:part.kind==='arm'?-walk*part.side*.24:0;
  let co=Math.cos(ang),si=Math.sin(ang),p=part.pivot,src=part.v;
  for(let i=0;i<src.length;i+=10){
   let xx=src[i],yy=src[i+1],zz=src[i+2],ny=yy-p[1],nz=zz-p[2];
   yy=p[1]+ny*co-nz*si;zz=p[2]+ny*si+nz*co;
   b.v.push(x+xx*ca-zz*sa,yy+Math.abs(walk)*.014,z+xx*sa+zz*ca);
   let nx=src[i+3],n1=src[i+4]*co-src[i+5]*si,n2=src[i+4]*si+src[i+5]*co;
   b.v.push(nx*ca-n2*sa,n1,nx*sa+n2*ca,src[i+6],src[i+7],src[i+8],src[i+9]);
  }
 }
 b.sphere(x,.014,z,.34,.012,.30,HC('#201d1c'),0,10,4);
}
