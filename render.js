'use strict';
MC.Batch.prototype.smoothTri=function(a,b,c,na,nb,nc,col,mat=0){
 for(let [p,n] of [[a,na],[b,nb],[c,nc]])this.v.push(...p,...n,...col,mat);
};
MC.Batch.prototype.round=function(x,y,z,w,h,d,r,col,ang=0,mat=0){
 let half=[w/2,h/2,d/2];r=Math.min(r,...half)*.98;
 let rot=p=>{let [a,b]=MC.rot(p[0],p[2],ang);return [a,p[1],b]} ;
 let pt=(axis,sign,u,v)=>{
  let p=[0,0,0],a=(axis+1)%3,b=(axis+2)%3;
  p[axis]=sign*half[axis];p[a]=u;p[b]=v;
  let q=p.map((n,i)=>MC.clamp(n,-half[i]+r,half[i]-r));
  let n=MC.norm(MC.sub(p,q));let pos=q.map((v,i)=>v+n[i]*r),pp=rot(pos);
  return [[x+pp[0],y+pp[1],z+pp[2]],rot(n)];
 };
 for(let axis=0;axis<3;axis++)for(let s of [-1,1]){
  let a=(axis+1)%3,b=(axis+2)%3,us=[-half[a],-half[a]+r,half[a]-r,half[a]],vs=[-half[b],-half[b]+r,half[b]-r,half[b]];
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   let q=[pt(axis,s,us[i],vs[j]),pt(axis,s,us[i+1],vs[j]),pt(axis,s,us[i+1],vs[j+1]),pt(axis,s,us[i],vs[j+1])];
   for(let k of [0,1,2,0,2,3])this.v.push(...q[k][0],...q[k][1],...col,mat);
  }
 }
};
MC.Batch.prototype.sphere=function(x,y,z,rx,ry,rz,col,mat=0,n=12,m=8){
 let pt=(a,b)=>{
  let v=[Math.cos(a)*Math.sin(b),Math.cos(b),Math.sin(a)*Math.sin(b)];
  return [[x+v[0]*rx,y+v[1]*ry,z+v[2]*rz],MC.norm([v[0]/rx,v[1]/ry,v[2]/rz])];
 };
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){
  let a=i*Math.PI*2/n,b=j*Math.PI/m,da=Math.PI*2/n,db=Math.PI/m;
  let q=[pt(a,b),pt(a+da,b),pt(a+da,b+db),pt(a,b+db)];
  for(let k of [0,1,2,0,2,3])this.v.push(...q[k][0],...q[k][1],...col,mat);
 }
};
MC.Batch.prototype.tube=function(points,radii,col,mat=0,sides=7,subdiv=3){
 let samples=[];
 for(let i=0;i<points.length-1;i++)for(let j=0;j<subdiv;j++){
  let t=j/subdiv,p0=points[Math.max(0,i-1)],p1=points[i],p2=points[i+1],p3=points[Math.min(points.length-1,i+2)];
  let p=p1.map((v,k)=>.5*((2*v)+(-p0[k]+p2[k])*t+(2*p0[k]-5*v+4*p2[k]-p3[k])*t*t+(-p0[k]+3*v-3*p2[k]+p3[k])*t*t*t));
  samples.push([p,MC.mix(radii[i],radii[i+1],t)]);
 }
 samples.push([points[points.length-1],radii[radii.length-1]]);
 let rings=[];
 for(let i=0;i<samples.length;i++){
  let tangent=MC.norm(MC.sub(samples[Math.min(i+1,samples.length-1)][0],samples[Math.max(0,i-1)][0]));
  let u=MC.norm(MC.cross(tangent,Math.abs(tangent[2])>.88?[1,0,0]:[0,0,1])),v=MC.cross(tangent,u),ring=[];
  for(let j=0;j<sides;j++){let a=j*Math.PI*2/sides,n=u.map((x,k)=>x*Math.cos(a)+v[k]*Math.sin(a));ring.push([samples[i][0].map((x,k)=>x+n[k]*samples[i][1]),n])}rings.push(ring);
 }
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<sides;j++){
  let k=(j+1)%sides,q=[rings[i][j],rings[i][k],rings[i+1][k],rings[i+1][j]];
  for(let a of [0,1,2,0,2,3])this.v.push(...q[a][0],...q[a][1],...col,mat);
 }
};
class HollowRenderer{
 constructor(canvas){
  this.canvas=canvas;let g=this.g=canvas.getContext('webgl',{antialias:true,alpha:false,powerPreference:'high-performance'});
  if(!g)throw Error('WebGL is unavailable');
  let shader=(t,s)=>{let v=g.createShader(t);g.shaderSource(v,s);g.compileShader(v);if(!g.getShaderParameter(v,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(v));return v};
  let p=this.p=g.createProgram();
  g.attachShader(p,shader(g.VERTEX_SHADER,`
   attribute vec3 aPos,aNormal,aColor;attribute float aMat;
   uniform mat4 uVP;varying vec3 P,N,C;varying float M;
   void main(){P=aPos;N=aNormal;C=aColor;M=aMat;gl_Position=uVP*vec4(aPos,1.);}
  `));
  g.attachShader(p,shader(g.FRAGMENT_SHADER,`
   precision highp float;
   varying vec3 P,N,C;varying float M;
   uniform vec3 uEye,uDir;uniform vec4 uLamp[8];
   uniform float uTime,uPower,uBright,uFog,uDetail,uHidden;
   float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
   void main(){
    vec3 n=normalize(N),col=C;float grain=0.;
    if(M>.5&&M<1.5){ // old staggered oak boards
     vec2 uv=P.xz;float row=floor(uv.y*3.4);float seam=fract(uv.y*3.4);
     float end=fract(uv.x*.54+hash(vec2(row,4.))*3.);
     float line=min(min(seam,1.-seam),min(end,1.-end)*2.);
     float wood=noise(vec2(uv.x*2.,uv.y*54.))+noise(vec2(uv.x*5.,uv.y*110.))*.35;
     col*=.73+.25*wood+hash(vec2(row,floor(uv.x*.54+hash(vec2(row,4.))*3.)))*.12;
     col*=mix(.64,1.,smoothstep(.008,.045,line));
    }else if(M>1.5&&M<2.5){ // faded embossed wallpaper
     float u=P.x+P.z;vec2 uv=vec2(u*2.1,P.y*2.5);
     float diamond=abs(fract(uv.x+uv.y)-.5)+abs(fract(uv.x-uv.y)-.5);
     float motif=pow(abs(sin(uv.x*3.14159)*sin(uv.y*3.14159)),5.);
     float border=1.-smoothstep(.015,.06,abs(diamond-.49));
     col*=.81+.13*border+.22*motif+noise(vec2(u*22.,P.y*24.))*.07;
    }else if(M>2.5&&M<3.5){
     float v=abs(n.y)>.7?P.z:P.y;float u=P.x+P.z;
     col*=.76+noise(vec2(u*3.,v*54.))*.32+noise(vec2(u*.7,v*19.))*.18;
    }else if(M>3.5&&M<4.5){
     vec2 uv=abs(n.y)>.7?P.xz:vec2(P.x+P.z,P.y);
     col*=.70+noise(uv*2.)*.26+noise(uv*23.)*.18;
     vec2 q=abs(fract(uv*1.6+vec2(floor(uv.y*1.6)*.5,0.))-.5);
     col*=mix(.64,1.,1.-smoothstep(.47,.5,max(q.x,q.y)));
    }else if(M>4.5&&M<5.5){
     col*=.82+noise(vec2(P.x+P.z,P.y)*68.)*.16+noise(P.xz*7.)*.10;
    }else if(M>7.5&&M<8.5){
     col*=.68+noise(vec2((P.x+P.z)*95.,P.y*6.))*.65;
    }else if(M>9.5&&M<10.5){
     vec2 q=abs(fract(P.xz*1.2)-.5);col*=mix(.48,1.,1.-smoothstep(.465,.49,max(q.x,q.y)));
     col*=.9+noise(P.xz*15.)*.14;
    }else if(M>10.5){
     col*=.73+noise(vec2((P.x+P.z)*50.,P.y*4.)+vec2(0.,uTime*.12))*.32;
    }
    if(uDetail<.5)col=mix(C,col,.4);
    if(M>6.5&&M<7.5){gl_FragColor=vec4(col,1.);return;}
    vec3 V=normalize(uEye-P),lit=col*vec3(.15,.16,.20);
    vec3 ray=P-uEye;float dist=length(ray);vec3 L=-ray/max(dist,.01);
    float cone=smoothstep(.79,.965,dot(-L,uDir));
    float flick=1.-.035*sin(uTime*13.)-.018*sin(uTime*31.);
    float flash=cone*uPower*flick*7.0/(1.+.10*dist*dist);
    float nd=max(dot(n,L),0.);
    lit+=col*vec3(1.,.91,.73)*flash*(.19+.81*nd);
    lit+=vec3(.65,.56,.42)*pow(max(dot(reflect(-L,n),V),0.),M>5.5&&M<6.5?34.:13.)*flash*.14;
    for(int i=0;i<8;i++){
     vec3 d=uLamp[i].xyz-P;float l=length(d);vec3 ld=d/max(l,.01);
     float pulse=.86+.09*sin(uTime*8.+float(i)*3.)+.05*sin(uTime*19.+float(i));
     float a=uLamp[i].w*pulse/(1.+l*l*1.35);
     lit+=col*vec3(1.,.68,.37)*a*(.14+.86*max(dot(n,ld),0.));
    }
    float fog=1.-exp(-dist*uFog);
    lit=mix(lit,vec3(.032,.038,.052),fog);
    lit*=uBright;
    gl_FragColor=vec4(lit,1.);
   }
  `));
  g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));
  this.a=['aPos','aNormal','aColor','aMat'].map(n=>g.getAttribLocation(p,n));
  this.u={};for(let n of ['uVP','uEye','uDir','uLamp[0]','uTime','uPower','uBright','uFog','uDetail'])this.u[n]=g.getUniformLocation(p,n);
  this.db=g.createBuffer();
 }
 upload(batch){let g=this.g,b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,new Float32Array(batch.v),g.STATIC_DRAW);return {b,n:batch.v.length/10}}
 dispose(m){if(m)this.g.deleteBuffer(m.b)}
 begin(eye,dir,lamps,opt,t,power){
  let g=this.g,c=this.canvas,scale=opt.quality==='Low'?.7:opt.quality==='High'?Math.min(devicePixelRatio||1,1.5):Math.min(devicePixelRatio||1,1);
  let w=Math.max(1,Math.round(c.clientWidth*scale)),h=Math.max(1,Math.round(c.clientHeight*scale));
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  g.viewport(0,0,w,h);g.clearColor(.032,.038,.052,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.enable(g.DEPTH_TEST);g.useProgram(this.p);
  let cam=MC.camera(eye,dir);this.vp=MC.mul(MC.persp(Math.PI*.39,w/h,.06,65),cam.view);
  let u=this.u;g.uniformMatrix4fv(u.uVP,false,this.vp);g.uniform3fv(u.uEye,eye);g.uniform3fv(u.uDir,dir);
  let ls=new Float32Array(32);lamps.slice(0,8).forEach((l,i)=>ls.set(l,i*4));g.uniform4fv(u['uLamp[0]'],ls);
  for(let [k,v] of Object.entries({uTime:t,uPower:power,uBright:opt.brightness/100,uFog:.019,uDetail:opt.quality==='Low'?0:1}))g.uniform1f(u[k],v);
 }
 draw(m){if(!m||!m.n)return;let g=this.g;g.bindBuffer(g.ARRAY_BUFFER,m.b);
  this.a.forEach((a,i)=>{g.enableVertexAttribArray(a);g.vertexAttribPointer(a,[3,3,3,1][i],g.FLOAT,false,40,[0,12,24,36][i])});g.drawArrays(g.TRIANGLES,0,m.n)}
 dynamic(b){let g=this.g;g.bindBuffer(g.ARRAY_BUFFER,this.db);g.bufferData(g.ARRAY_BUFFER,new Float32Array(b.v),g.DYNAMIC_DRAW);this.draw({b:this.db,n:b.v.length/10})}
}
