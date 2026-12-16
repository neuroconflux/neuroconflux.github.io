/* Schematic surface rendering. All colors and pulses are decorative. */
(()=>{
'use strict';
const canvas=document.getElementById('cortex'), ctx=canvas.getContext('2d');
const [N,packed]=window.SurfaceData, bytes=Uint8Array.from(atob(packed), c=>c.charCodeAt(0));
const v=new Int16Array(bytes.buffer,0,N*4), faces=new Uint16Array(bytes.buffer,N*8);
const x=new Float32Array(N), y=x.slice(),z=x.slice(), light=x.slice(), nx=x.slice(),ny=x.slice(),nz=x.slice();
const prefer=matchMedia('(prefers-reduced-motion: reduce)');
let previous=0, angle=-.29, pitch=.31, auto=!prefer.matches, start=0, drag=null, stamp=0, shown=true;
const clamp=(t,min,max)=>Math.min(max,Math.max(min,t));
for(let i=0;i<faces.length;i+=3){
 const a=faces[i]*4,b=faces[i+1]*4,c=faces[i+2]*4;
 const ax=v[b]-v[a],ay=v[b+1]-v[a+1],az=v[b+2]-v[a+2],bx=v[c]-v[a],by=v[c+1]-v[a+1],bz=v[c+2]-v[a+2];
 for(let j=0;j<3;j++){
   let k=faces[i+j]; nx[k]+=ay*bz-az*by; ny[k]+=az*bx-ax*bz; nz[k]+=ax*by-ay*bx;
 }
}
for(let i=0;i<N;i++){const r=Math.hypot(nx[i],ny[i],nz[i])||1;nx[i]/=r;ny[i]/=r;nz[i]/=r}
const ramps=[[19,185,235],[25,121,254],[71,66,235],[134,52,241],[213,75,204],[249,125,133]];
function hue(t){
 const j=clamp(t,0,.9999)*(ramps.length-1),k=j|0;
 return ramps[k].map((c,i)=>Math.round(c+(j-k)*(ramps[k+1][i]-c)));
}
let W,H,img,depth,colors;
function raster(){
 const a=angle, c=Math.cos(a),s=Math.sin(a),p=Math.cos(pitch),q=Math.sin(pitch),m=W/201;
 for(let i=0;i<N;i++){
   const j=i*4, dx=-v[j+1]/256,dy=-v[j+2]/256,dz=-v[j]/256;
   const side=dx*c+dz*s, front=dz*c-dx*s;
   x[i]=W*.5+m*side; y[i]=H*.5+m*(dy*p+front*q);z[i]=front*p-dy*q;
   const xn=-ny[i]*c-nx[i]*s,yn=-nz[i]*p+(-nx[i]*c+ny[i]*s)*q,zn=(-nx[i]*c+ny[i]*s)*p+nz[i]*q;
   const diff=clamp(.24-.3*xn-.61*yn+.64*zn,0,1);
   const sulc=clamp(v[j+3]/6500,-1.7,1.7);
   light[i]=clamp(.22+.39*diff+.17*(z[i]/65)-.18*sulc,0,1);
 }
 depth.fill(-9999);
 const pixels=img.data; pixels.fill(0);
 for(let i=0;i<faces.length;i+=3){
   const a=faces[i],b=faces[i+1],c=faces[i+2];
   const xa=x[a],ya=y[a],xb=x[b],yb=y[b],xc=x[c],yc=y[c];
   const x0=Math.max(0,Math.ceil(Math.min(xa,xb,xc))),x1=Math.min(W-1,Math.floor(Math.max(xa,xb,xc)));
   const y0=Math.max(0,Math.ceil(Math.min(ya,yb,yc))),y1=Math.min(H-1,Math.floor(Math.max(ya,yb,yc)));
   const det=(yb-yc)*(xa-xc)+(xc-xb)*(ya-yc);
   if(Math.abs(det)<.01)continue;
   const u1=(yb-yc)/det,u2=(xc-xb)/det,w1=(yc-ya)/det,w2=(xa-xc)/det;
   for(let j=y0;j<=y1;j++){
     let u=u1*(x0-xc)+u2*(j-yc),w=w1*(x0-xc)+w2*(j-yc);
     for(let k=x0;k<=x1;k++,u+=u1,w+=w1){
       if(u<0||w<0||u+w>1)continue;
       const t=1-u-w, zf=z[a]*u+z[b]*w+z[c]*t,idx=j*W+k;
       if(depth[idx]>=zf)continue;
       depth[idx]=zf;
       const br=light[a]*u+light[b]*w+light[c]*t;
       const edge=Math.min(u,w,t),corner=Math.max(u,w,t);
       const line=clamp(1-edge*16,0,1),point=clamp((corner-.8)*7,0,1);
       const b1=clamp((br-.37)*1.23 + line*.23 + point*.77,0,1),shade=.39+Math.min(1,br*2)*.61;
       const col=colors[clamp((k+.18*(j-H/2))|0,0,W-1)];
       const ix=idx*4;
       pixels[ix]=col[0]*shade*(1-b1)+254*b1;
       pixels[ix+1]=col[1]*shade*(1-b1)+254*b1;
       pixels[ix+2]=col[2]*shade*(1-b1)+255*b1;
       pixels[ix+3]=255;
     }
   }
 }
 ctx.putImageData(img,0,0);
 // A sparse scaffold links nearby surface vertices, fading behind the folds.
 ctx.save();ctx.globalCompositeOperation="screen";
 ctx.lineWidth=.85*W/800;ctx.strokeStyle="rgba(255,255,255,.55)";ctx.fillStyle="#fff";ctx.beginPath();
 for(let i=15;i<N;i+=13){
  if(depth[(y[i]|0)*W+(x[i]|0)]>z[i]+2)continue;
  const r=(.85+.9*Math.sin(i*i)**2)*W/595;
  ctx.moveTo(x[i]+r,y[i]);ctx.arc(x[i],y[i],r,0,Math.PI*2);
 }
 ctx.fill();ctx.beginPath();
 for(let j=51;j<faces.length-16;j+=69){
   const a=faces[j],b=faces[j+13];
   if(depth[(y[a]|0)*W+(x[a]|0)]>z[a]+1 || depth[(y[b]|0)*W+(x[b]|0)]>z[b]+1 || Math.hypot(x[a]-x[b],y[a]-y[b])>W*.12)continue;
   ctx.moveTo(x[a],y[a]);ctx.lineTo(x[b],y[b]);
 }
 ctx.stroke();ctx.restore();
}
function resize(){
 W=canvas.width=clamp(Math.round(canvas.clientWidth*Math.max(1.7,devicePixelRatio)),420,1080);
 H=canvas.height=Math.round(W*.86);
 img=ctx.createImageData(W,H);depth=new Float32Array(W*H);
 colors=Array.from({length:W},(_,i)=>hue(i/W));
 raster();
}
let scheduled=false;
function update(){if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;raster()})}}
function tick(time){
 if(!auto||!shown||document.hidden){previous=0;return;}
 if(!drag&&time-stamp>75){
   const dt=previous?Math.min(time-previous,140):0;
   previous=stamp=time; start+=dt/1000;
   angle+=dt*.000064*Math.cos(start*.21);raster();
 }
 runId=requestAnimationFrame(tick);
}
let runId;
const pause=document.getElementById('motion');
function toggle(next){
 auto=next; document.body.classList.toggle('still',!next);
 pause.setAttribute('aria-label',next?'Pause animation':'Play animation');
 pause.title=pause.getAttribute('aria-label');
 previous=0;
}
function restart(){
 cancelAnimationFrame(runId);
 const loop=t=>{if(!auto||!shown||document.hidden){previous=0;return}tick(t)};
 runId=requestAnimationFrame(loop);
}
pause.onclick=()=>{toggle(!auto);if(auto)restart()};
prefer.onchange=()=>{toggle(!prefer.matches);if(auto)restart()};
canvas.onpointerdown=e=>{
 if(e.button!==0)return;drag=[e.clientX,e.clientY,angle,pitch];
 canvas.setPointerCapture(e.pointerId);canvas.classList.add('grabbing');
};
canvas.onpointermove=e=>{
 if(!drag)return;
 angle=drag[2]+(e.clientX-drag[0])*.009;pitch=clamp(drag[3]+(e.clientY-drag[1])*.009,-1.45,1.45); update();
};
canvas.onlostpointercapture=()=>{drag=null;canvas.classList.remove('grabbing')};
canvas.onkeydown=e=>{
 if(e.key==='Home'){angle=-.29;pitch=.31}
 else if(e.key==='ArrowRight')angle+=.14;
 else if(e.key==='ArrowLeft')angle-=.14;
 else if(e.key==='ArrowDown')pitch=clamp(pitch+.14,-1.45,1.45);
 else if(e.key==='ArrowUp')pitch=clamp(pitch-.14,-1.45,1.45);
 else return;
 e.preventDefault();update();
};
toggle(auto);resize();new ResizeObserver(resize).observe(canvas);
shown=false;
new IntersectionObserver(es=>{shown=es[0].isIntersecting;if(shown)restart()}).observe(canvas);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)restart()});
})();
