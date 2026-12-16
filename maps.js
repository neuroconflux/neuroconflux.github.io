/* CPU renderer for the paired viewer. Geometry is shared by the two targets.
   No browser-side inference, network requests or WebGL requirements. */
window.NCMaps=(()=>{
 const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
 const axes=[[25,48,163],[31,104,224],[87,178,252],[248,248,251],[255,182,117],[242,73,53],[159,13,51]];
 const palette=Array.from({length:513},(_,i)=>{
   const f=i*6/512,j=Math.min(5,Math.floor(f));
   return axes[j].map((v,c)=>Math.round(v+(axes[j+1][c]-v)*(f-j)));
 });
 const ink=v=>palette[Math.round(clamp(256+v*256,0,512))];
 const css=v=>'rgb('+ink(v).join(',')+')';
 const norm=(x,y,z)=>{let r=Math.hypot(x,y,z)||1;return [x/r,y/r,z/r]};
 function project(yaw,tilt){
   const c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
   return (x,y,z)=>{const near=c*y-s*x;return [-c*x-s*y,near*st-z*ct,near*ct+z*st]};
 }
 const [count,packed]=NC_HEAD, bytes=Uint8Array.from(atob(packed),c=>c.charCodeAt(0));
 const points=new Int16Array(bytes.buffer,0,count*3),faces=new Uint16Array(bytes.buffer,count*6);
 const vertices=Array.from({length:count},(_,i)=>[points[3*i]/128,points[3*i+1]/128-14,points[3*i+2]/128-31]);
 let normals=vertices.map(()=>[0,0,0]);
 for(let f=0;f<faces.length;f+=3){
   const a=vertices[faces[f]],b=vertices[faces[f+1]],c=vertices[faces[f+2]];
   const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
   for(let k=f;k<f+3;k++){const r=normals[faces[k]];r[0]+=y*w-z*v;r[1]+=z*u-x*w;r[2]+=x*v-y*u}
 }
 normals=normals.map(v=>norm(...v));
 const caches={};
 // Map the directions of the sensors onto a standard head. Away from the
 // sampled region the display fades into the uncolored template.
 function weights(target,d){
   if(caches[target])return caches[target];
   const eeg=target==='EEG',sensors=d.xyz.map(([x,y,z])=>norm(x,y-(eeg?.015:-.018),z-(eeg?.045:.025)));
   const best=new Float32Array(sensors.length).fill(10),dots=new Uint16Array(sensors.length);
   const ids=new Uint16Array(count*6),coef=new Float32Array(count*6),fade=new Float32Array(count);
   let dist=new Float32Array(6);
   for(let i=0;i<count;i++){
     const [a,b,c]=vertices[i],[x,y,z]=norm(a,b,c-14);
     if(c< -72)continue;
     dist.fill(10);
     for(let j=0;j<sensors.length;j++){
       const p=sensors[j],dd=(x-p[0])**2+(y-p[1])**2+(z-p[2])**2;
       if(dd<best[j]){best[j]=dd;dots[j]=i}
       if(dd>=dist[5])continue;
       let k=5;
       while(k>0&&dd<dist[k-1]){dist[k]=dist[k-1];ids[i*6+k]=ids[i*6+k-1];k--}
       dist[k]=dd;ids[i*6+k]=j;
     }
     let total=0;
     for(let j=0;j<6;j++)total+=coef[i*6+j]=1/(dist[j]+.0015)**1.39;
     for(let j=0;j<6;j++)coef[i*6+j]/=total;
     const fall=clamp(((eeg?.43:.29)-Math.sqrt(dist[0]))/(eeg?.19:.14));
     fade[i]=fall*clamp((c+47-Math.max(0,b-38)*.69)/18);
   }
   return caches[target]={ids,coef,fade,dots};
 }
 // Cache the closest triangle and barycentric coordinates per visible pixel
 // while a frame plays. The z buffer also hides sensors on the far side.
 let last;
 function raster(w,h,yaw,tilt){
   const key=[w,h,yaw,tilt].join(',');
   if(last?.key===key)return last;
   const rot=project(yaw,tilt),scale=Math.min(w/248,h/261);
   const depth=new Float32Array(w*h).fill(-1e6),tri=new Int32Array(w*h).fill(-1);
   const u=new Float32Array(w*h),v=new Float32Array(w*h),shade=new Float32Array(count);
   const px=vertices.map((p,i)=>{
     const [x,y,z]=rot(...p),[a,b,c]=rot(...normals[i]);
     shade[i]=.62+.36*clamp(.65*c-.64*b-.35*a)+.08*clamp(c);
     return [w*.5+x*scale,h*.50+y*scale,z];
   });
   for(let f=0;f<faces.length;f+=3){
     const a=px[faces[f]],b=px[faces[f+1]],c=px[faces[f+2]];
     const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1],det=dx*ey-dy*ex;
     if(Math.abs(det)<.00001)continue;
     const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0]))),x1=Math.min(w-1,Math.max(a[0],b[0],c[0]));
     const y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1]))),y1=Math.min(h-1,Math.max(a[1],b[1],c[1]));
     for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
       let s=((x-a[0])*ey-(y-a[1])*ex)/det,t=((y-a[1])*dx-(x-a[0])*dy)/det;
       if(s<-.00001||t<-.00001||s+t>1.00001)continue;
       let z=a[2]+s*(b[2]-a[2])+t*(c[2]-a[2]),i=y*w+x;
       if(z<=depth[i])continue;
       depth[i]=z;tri[i]=f;u[i]=s;v[i]=t;
     }
   }
   return last={key,px,shade,depth,tri,u,v};
 }
 const rgb=new Float32Array(count*3);
 function head(ctx,w,h,state,part){
   const {data,route,frame,channel,yaw,tilt,limit,dpr}=state;
   const {ids,coef,fade,dots}=weights(route.target,data),values=data[part];
   const {px,shade,depth,tri,u,v}=raster(w,h,yaw,tilt);
   for(let i=0;i<count;i++){
     let val=0;
     if(fade[i])for(let t=i*6;t<i*6+6;t++)val+=values[ids[t]][frame]*coef[t];
     let color=ink(val/limit);
     for(let k=0;k<3;k++)rgb[3*i+k]=shade[i]*((1-fade[i])*(221+6*k)+fade[i]*color[k]);
   }
   const img=ctx.createImageData(w,h),pixels=img.data;
   for(let i=0;i<w*h;i++){
     const f=tri[i];if(f<0)continue;
     const a=faces[f]*3,b=faces[f+1]*3,c=faces[f+2]*3,wa=1-u[i]-v[i];
     for(let j=0;j<3;j++)pixels[4*i+j]=wa*rgb[a+j]+u[i]*rgb[b+j]+v[i]*rgb[c+j];
     pixels[4*i+3]=255;
   }
   ctx.putImageData(img,0,0);
   let hits=[];
   dots.forEach((vi,j)=>{
     let [x,y,z]=px[vi];
     if(depth[Math.round(y)*w+Math.round(x)]>z+3.5)return;
     hits.push([x,y,j]);
     ctx.beginPath();ctx.arc(x,y,dpr*(j===channel?5:route.target==='EEG'?2.8:1.75),0,Math.PI*2);
     ctx.fillStyle=j===channel?'#1f1942':'#141b46ba';ctx.fill();
     ctx.strokeStyle=j===channel?'#fff':'#ffffffae';ctx.lineWidth=dpr*(j===channel?2:.8);ctx.stroke();
   });
   return hits;
 }
 function cloud(ctx,w,h,state,part){
   const {route,frame,yaw,tilt,limit}=state;
   const rot=project(yaw,tilt),sc=Math.min(w/1.53,h/1.51);
   const pts=NC_PROFILES.xyz.map((p,j)=>{
     const [x,y,z]=rot(...p);return [w*.5+x*sc,h*.5+y*sc,j,z];
   }).sort((a,b)=>a[3]-b[3]);
   for(const [x,y,j,z] of pts){
     ctx.globalAlpha=clamp(.71+z*.65,.3,1);
     ctx.fillStyle=css(route[part][j]/limit);
     ctx.beginPath();ctx.arc(x,y,Math.max(1,sc*(.009+.004*z)),0,Math.PI*2);ctx.fill();
   }
   ctx.globalAlpha=1;
   let selected=pts.find(a=>a[2]===frame);
   ctx.beginPath();ctx.arc(selected[0],selected[1],Math.max(5,sc*.03),0,Math.PI*2);
   ctx.fillStyle=css(route[part][frame]/limit);ctx.fill();
   ctx.strokeStyle='#171d44';ctx.lineWidth=2;ctx.stroke();
   return pts;
 }
 const grids={};
 function grid(ctx,w,h,state,part){
   const {route,data,frame,channel,limit,dpr}=state,cols=data?data.times.length:96,rows=data?data.names.length:63;
   const key=route.key+'-'+route.stimulus+'-'+part;
   if(!grids[key]){
     const grid=document.createElement('canvas');grid.width=cols;grid.height=rows;
     const cx=grid.getContext('2d');
     const values=data?data[part].flatMap(a=>Array.from(a)):route[part];
     values.forEach((v,i)=>{cx.fillStyle=css(v/limit);cx.fillRect(i%cols,Math.floor(i/cols),1,1)});
     grids[key]=grid;
   }
   const ox=w*.025,oy=h*.06,W=w-ox*2,H=h-oy*2;
   ctx.imageSmoothingEnabled=false;
   ctx.drawImage(grids[key],ox,oy,W,H);
   const x=ox+W*((data?frame:frame%cols)+.5)/cols,y=oy+H*((data?channel:Math.floor(frame/cols))+.5)/rows;
   ctx.beginPath();ctx.moveTo(x,oy);ctx.lineTo(x,oy+H);ctx.moveTo(ox,y);ctx.lineTo(ox+W,y);
   ctx.strokeStyle='#162358b5';ctx.lineWidth=dpr;ctx.stroke();
   ctx.beginPath();ctx.arc(x,y,dpr*5,0,Math.PI*2);ctx.strokeStyle='#fff';ctx.lineWidth=dpr*2.5;ctx.stroke();
   ctx.strokeStyle='#111638';ctx.lineWidth=dpr;ctx.stroke();
   return (x,y)=>{const col=clamp(Math.floor((x-ox)*cols/W),0,cols-1),row=clamp(Math.floor((y-oy)*rows/H),0,rows-1);return data?[col,row]:[Math.min(row*cols+col,6035),0]};
 }
 function render(canvas,state,part){
   const ctx=canvas.getContext('2d'),dpr=Math.max(1,Math.min(2,window.devicePixelRatio||1,800/canvas.clientWidth));
   const w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
   if(w<1||h<1)return;
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   ctx.clearRect(0,0,w,h);
   const args=[ctx,w,h,{...state,dpr},part];
   const hits=state.flat?grid(...args):state.data?head(...args):cloud(...args);
   canvas.pick=(x,y)=>{
     x*=dpr;y*=dpr;
     if(typeof hits==='function')return hits(x,y);
     let best=(18*dpr)**2,point=-1;
     for(const [ax,ay,id] of hits){const d=(ax-x)**2+(ay-y)**2;if(d<=best){best=d;point=id}}
     if(point>=0)return state.data?[state.frame,point]:[point,0];
   };
 }
 return {render,css,scale:axes.map(p=>'rgb('+p.join(',')+')').join(',')};
})();
