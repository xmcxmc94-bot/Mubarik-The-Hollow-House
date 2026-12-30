'use strict';
const MC = {};
MC.clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
MC.mix=(a,b,t)=>a+(b-a)*t;
MC.smooth=(a,b,x)=>{let t=MC.clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
MC.dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
MC.sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
MC.cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
MC.norm=a=>{let l=Math.hypot(...a)||1;return a.map(x=>x/l)};
MC.rot=(x,z,a)=>[x*Math.cos(a)-z*Math.sin(a),x*Math.sin(a)+z*Math.cos(a)];
MC.rgb=h=>{let n=parseInt(h.replace('#',''),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]};
MC.rng=s=>()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296};
MC.mul=(a,b)=>{let o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o};
MC.persp=(f,asp,n,far)=>{let s=1/Math.tan(f/2);return new Float32Array([s/asp,0,0,0,0,s,0,0,0,0,(far+n)/(n-far),-1,0,0,2*far*n/(n-far),0])};
MC.camera=(eye,dir)=>{let z=MC.norm(dir.map(v=>-v)),x=MC.norm(MC.cross([0,1,0],z)),y=MC.cross(z,x);
return {right:x,up:y,forward:z.map(v=>-v),view:new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-MC.dot(x,eye),-MC.dot(y,eye),-MC.dot(z,eye),1])}};
MC.project=(p,m,w,h)=>{let v=[...p,1],o=[0,0,0,0];for(let r=0;r<4;r++)for(let c=0;c<4;c++)o[r]+=m[c*4+r]*v[c];if(o[3]<.2)return null;return [(o[0]/o[3]*.5+.5)*w,(-o[1]/o[3]*.5+.5)*h,o[3]]};
// Each vertex stores position, face normal, color, and material.
MC.Batch=class{
 constructor(){this.v=[]}
 tri(a,b,c,col,mat=0,n=null){n=n||MC.norm(MC.cross(MC.sub(b,a),MC.sub(c,a)));for(let p of [a,b,c])this.v.push(...p,...n,...col,mat)}
 quad(a,b,c,d,col,mat=0,n=null){this.tri(a,b,c,col,mat,n);this.tri(a,c,d,col,mat,n)}
 box(x,y,z,w,h,l,col,ang=0,mat=0){
  let pts=[];for(let yy of [-.5,.5])for(let zz of [-.5,.5])for(let xx of [-.5,.5]){let [rx,rz]=MC.rot(xx*w,zz*l,ang);pts.push([x+rx,y+yy*h,z+rz])}
  for(let f of [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]])this.quad(...f.map(i=>pts[i]),col,mat);
 }
 cone(x,y,z,r0,r1,h,col,n=8,mat=0,phase=0){
  for(let i=0;i<n;i++){let a=phase+i*2*Math.PI/n,b=phase+(i+1)*2*Math.PI/n;
   let p=[x+Math.cos(a)*r0,y,z+Math.sin(a)*r0],q=[x+Math.cos(b)*r0,y,z+Math.sin(b)*r0],r=[x+Math.cos(b)*r1,y+h,z+Math.sin(b)*r1],s=[x+Math.cos(a)*r1,y+h,z+Math.sin(a)*r1];
   this.quad(q,p,s,r,col,mat);if(r1>0)this.tri([x,y+h,z],r,s,col,mat,[0,1,0]);
  }
 }
 ell(x,y,z,rx,ry,rz,col,ang=0,mat=0,n=8,m=5){
  let pt=(a,b)=>{let [xx,zz]=MC.rot(Math.cos(a)*Math.sin(b)*rx,Math.sin(a)*Math.sin(b)*rz,ang);return [x+xx,y+Math.cos(b)*ry,z+zz]};
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){let a=i*2*Math.PI/n,b=j*Math.PI/m,da=2*Math.PI/n,db=Math.PI/m;
   this.quad(pt(a,b),pt(a+da,b),pt(a+da,b+db),pt(a,b+db),col,mat);
  }
 }
};

