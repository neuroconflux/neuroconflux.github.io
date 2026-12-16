/* Paired cortical views. The two panels share a projection, scale and atlas.
   The fMRI sample index is one-based here: zero is outside the visual mask. */
window.NCAtlas=(()=>{
 const e=NC_EEG_SOURCE, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
 const bytes=(s,T=Uint8Array)=>new T(Uint8Array.from(atob(s),x=>x.charCodeAt(0)).buffer);
 const atlases={}, views=['Visual areas','Full map','3D'];
 const descriptions={
  V1:'Primary visual cortex',V2:'Secondary visual cortex',V3:'Third visual area',hV4:'Human visual area V4',
  MT:'Middle temporal area',OFA:'Occipital face area',FFA:'Fusiform face area',
  EBA:'Extrastriate body area',PPA:'Parahippocampal place area'
 };
 const heat=['#646676','#884447','#bb3029','#e43c23','#fa641f','#ffb627','#ffeb56','#fffde3'];
 const legend=heat.join(',');
 const ramp=heat.map(x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)));
 const colors=Array.from({length:513},(_,i)=>{
   let x=i/512*(ramp.length-1),a=Math.min(ramp.length-2,Math.floor(x));
   return ramp[a].map((v,c)=>v+(ramp[a+1][c]-v)*(x-a));
 });
 function prepare(target){
   if(atlases[target])return atlases[target];
   const eeg=target==='EEG',d=NC_MESH[target],n=d.n,pts=bytes(d.coords,Int16Array);
   const names=eeg?e.visualNames.slice(1):d.names;
   const source=eeg?null:bytes(d.samples,Uint16Array),regions=bytes(eeg?e.visual:d.regions);
   const mask=eeg?bytes(e.mask):source,roi=new Uint8Array(n),labels=new Uint8Array(n);
   const basis=eeg?bytes(e.weights,Int16Array):null;
   if(eeg && (n!==e.n||e.channels.join()!==NC_LAYOUTS.EEG.names.join()))throw new Error('EEG template mismatch');
   for(let i=0;i<n;++i){
     if(!mask[i])continue;
     const bits=eeg?(regions[i]?1<<(regions[i]-1):0):regions[source[i]];
     roi[i]=bits; labels[i]=bits?32-Math.clz32(bits&-bits):0;
   }
   const sets=names.map((name,j)=>{
     let a=[];
     if(eeg){for(let i=0;i<n;i++)if(roi[i]&(1<<j))a.push(i)}
     else{for(let k=1;k<regions.length;k++)if(regions[k]&(1<<j))a.push(k-1)}
     return a;
   });
   const coverage=new Uint8Array(6037);if(source)for(const v of source)coverage[v]=1;
   const mesh={n,pts,source,mask,bits:regions,coverage,names,roi,labels,sets,eeg,basis,left:d.left,
      flat:bytes(d.flat,Uint16Array),surface:bytes(d.surface,Uint16Array)};
   return atlases[target]=mesh;
 }
 let last;
 // Barycentric lookup and z-buffer. Registration stays fixed across playback.
 function project(m,w,h,view,dx,dy,yaw,pitch,dpr){
   const key=[m.eeg,w,h,view,dx,dy,yaw,pitch].join(',');
   if(last?.key===key)return last;
   const {pts,n,labels,names,left,eeg}=m,three=view===2,face=three?m.surface:m.flat;
   const x=new Float32Array(n),y=new Float32Array(n),z=new Float32Array(n),shade=new Float32Array(n);
   const ca=Math.cos(yaw),sa=Math.sin(yaw),ct=Math.cos(pitch),st=Math.sin(pitch);
   const extent=view===1?(eeg?[665,306]:[850,380]):(eeg?[340,206]:[385,232]);
   const scale=three?Math.min(w/(eeg?235:274),h/(eeg?175:197)):Math.min(w/extent[0],h/extent[1]);
   for(let i=0;i<n;i++){
     const off=6*i;
     if(three){
       const a=pts[off+2]/64,b=pts[off+3]/64,c=pts[off+4]/64,depth=-b*ca-a*sa;
       x[i]=w/2+scale*(a*ca-b*sa);
       y[i]=h/2-scale*(c*ct-depth*st);
       z[i]=depth*ct+c*st;
     }else{
       x[i]=w*(.5+dx)+scale*(pts[off]/64-(view===1&&!eeg?6:0));
       y[i]=h*(.5+dy)-scale*(pts[off+1]/64+(view===0?(eeg?21:53):0));
     }
     shade[i]=clamp(.65+.26*Math.tanh(pts[off+5]/300)+(three?z[i]*.00135:0),.32,1);
   }
   const count=w*h,dep=three?new Float32Array(count).fill(-1e6):null;
   const pixel=new Int32Array(count).fill(-1),tri=eeg?new Int32Array(count):null;
   const u=eeg?new Float32Array(count):null,v=eeg?new Float32Array(count):null;
   const gray=new Uint8Array(count),ids=new Uint8Array(count);
   for(let i=0;i<face.length;i+=3){
     const a=face[i],b=face[i+1],c=face[i+2];
     const ax=x[a],ay=y[a],bx=x[b],by=y[b],cx=x[c],cy=y[c];
     const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)));
     const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
     if(x1<x0||y1<y0)continue;
     const bx1=bx-ax,by1=by-ay,cx1=cx-ax,cy1=cy-ay,det=bx1*cy1-by1*cx1;
     if(Math.abs(det)<.00001)continue;
     for(let yy=y0;yy<=y1;yy++)for(let xx=x0;xx<=x1;xx++){
       const s=((xx-ax)*cy1-(yy-ay)*cx1)/det,t=((yy-ay)*bx1-(xx-ax)*by1)/det,r=1-s-t;
       if(Math.min(s,t,r)<-1e-5)continue;
       const k=yy*w+xx;
       if(three){const zz=r*z[a]+s*z[b]+t*z[c];if(zz<=dep[k])continue;dep[k]=zz}
       const id=r>=s&&r>=t?a:s>=t?b:c;
       pixel[k]=id;ids[k]=labels[id];
       if(eeg){tri[k]=i;u[k]=s;v[k]=t}
       gray[k]=Math.round(222*(r*shade[a]+s*shade[b]+t*shade[c]));
     }
   }
   const regions=Array.from({length:names.length*2},()=>({x:0,y:0,n:0,d:1e10,alts:[]}));
   const edge=new Uint8Array(count);
   for(let p=0;p<count;p++){
     if(!ids[p])continue;
     const id=ids[p],r=regions[2*(id-1)+(pixel[p]<left?0:1)];
     r.x+=p%w;r.y+=Math.floor(p/w);r.n++;
     if(ids[p+1]!==id||ids[p+w]!==id||ids[p-1]!==id||ids[p-w]!==id)edge[p]=1;
   }
   for(let p=0;p<count;p++){
     if(!ids[p])continue;
     const r=regions[2*(ids[p]-1)+(pixel[p]<left?0:1)];
     const xx=p%w,yy=Math.floor(p/w);
     const d=(xx-r.x/r.n)**2+(yy-r.y/r.n)**2+(edge[p]?8:0);
     if(d<r.d){r.d=d;r.u=xx;r.v=yy}
     if((xx%4===0&&yy%4===0)&&!edge[p])r.alts.push([xx,yy,d]);
   }
   return last={key,pixel,edge,ids,tri,u,v,face,gray,regions};
 }
 function values(m,state,part){
   if(!m.eeg)return state.route[part];
   const a=state.data[part],f=state.frame,vec=new Float32Array(e.c),out=new Float32Array(m.n);
   for(let j=0;j<e.c;j++)vec[j]=a[j][f];
   for(let i=0,k=0;i<m.n;i++){
     let s=0;
     for(let j=0;j<e.c;j++)s+=m.basis[k++]*vec[j];
     out[i]=m.mask[i]?Math.abs(s)*e.scale:0;
   }
   return out;
 }
 function annotate(ctx,w,h,dpr,m,projection,selected){
   const boxes=[],font=clamp(w/dpr/36,11,14)*dpr;
   ctx.font='bold '+font+'px "DM Sans", sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';
   ctx.lineJoin='round';ctx.lineWidth=dpr*3;
   const order=m.names.map((_,i)=>i);
   if(selected>=0)order.unshift(...order.splice(selected,1));
   for(const i of order){
     if(selected>=0&&selected!==i)continue;
     for(let k=0;k<2;k++){
       const r=projection.regions[2*i+k],label=m.names[i],a=ctx.measureText(label).width/2+2*dpr;
       if(r.n<28*dpr*dpr||!r.u||!r.v)continue;
       let x=clamp(r.u,a+1,w-a-1),y=clamp(r.v,font,h-font);
       const space=(xx,yy)=>xx>a&&xx<w-a&&yy>font*.62&&yy<h-font*.62&&!boxes.some(b=>Math.abs(xx-b.x)<a+b.a+2&&Math.abs(yy-b.y)<1.18*font);
       if(!space(x,y)){
         let best=Infinity,alt;
         for(const pt of r.alts)if(pt[2]<best&&space(pt[0],pt[1])){best=pt[2];alt=pt}
         if(!alt)continue;
         [x,y]=alt;
       }
       boxes.push({x,y,a,i});
       ctx.strokeStyle='#121423dc';ctx.strokeText(label,x,y);
       ctx.fillStyle='#fff';ctx.fillText(label,x,y);
     }
   }
   return boxes;
 }
 const signed=Array.from({length:513},(_,i)=>NCMaps.css(i/256-1).match(/\d+/g).map(Number));
 function render(canvas,state,part){
   const m=prepare(state.route.target),dpr=clamp(1.7*devicePixelRatio,1,Math.min(2.4,1100/canvas.clientWidth));
   const w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
   if(!w||!h)return;
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   const ctx=canvas.getContext('2d'),sel=state.region;
   const p=project(m,w,h,state.projection,state.panX,state.panY,state.azimuth,state.elevation,dpr);
   const {pixel,tri,face,u,v,gray,edge}=p,series=values(m,state,part);
   const img=ctx.createImageData(w,h),data=img.data;
   const active=sel<0?0:1<<sel;
   for(let k=0;k<pixel.length;k++){
     const id=pixel[k];if(id<0)continue;
     const g=gray[k],base=4*k;
     const inRegion=!!(active&m.roi[id]);
     let color=null,alpha=0;
     if(m.mask[id]){
       if(m.eeg){
         const f=tri[k];
         const amp=clamp((series[face[f]]*(1-u[k]-v[k])+series[face[f+1]]*u[k]+series[face[f+2]]*v[k])/e.clip);
         alpha=clamp(amp*4.4);
         color=colors[Math.round(amp*512)];
       }else{
         color=signed[Math.round(256+256*clamp(series[m.source[id]-1]/state.limit,-1,1))];alpha=1;
       }
     }
     if(active&&!inRegion)alpha*=.22;
     const light=edge[k]&&(!active||inRegion)?(m.eeg?.92:.6):0;
     const gain=.78+.00115*g;
     for(let j=0;j<3;j++){
       const c=(g+4*j)*(1-alpha)+(color?color[j]*alpha*gain:0);
       data[base+j]=c+(255-c)*light;
     }
     data[base+3]=255;
   }
   ctx.putImageData(img,0,0);
   if(!m.eeg){
     const vo=state.frame+1;
     let xx=0,yy=0,n=0;
     for(let k=0;k<pixel.length;k++)if(m.source[pixel[k]]===vo){xx+=k%w;yy+=Math.floor(k/w);n++}
     if(n&&state.markVoxel){
       let best=Infinity,at=-1;
       for(let k=0;k<pixel.length;k++)if(m.source[pixel[k]]===vo){
          let dist=(k%w-xx/n)**2+(Math.floor(k/w)-yy/n)**2;
          if(dist<best){best=dist;at=k}
       }
       ctx.beginPath();ctx.arc(at%w,Math.floor(at/w),5*dpr,0,Math.PI*2);
       ctx.lineWidth=3.5*dpr;ctx.strokeStyle='#fff';ctx.stroke();
       ctx.lineWidth=1.6*dpr;ctx.strokeStyle='#171d44';ctx.stroke();
     }
     if(part==='recorded'){
       const names=m.names.filter((_,i)=>m.bits[vo]&(1<<i));
       document.getElementById('moment-label').textContent=state.markVoxel?names.join(' / ')+(n?'':m.coverage[vo]?' · out of view':' · off surface'):'stored index';
     }
   }
   const boxes=annotate(ctx,w,h,dpr,m,p,sel);
   canvas.pick=(x,y)=>{
     const xx=Math.round(x*dpr),yy=Math.round(y*dpr);
     const b=boxes.find(r=>Math.abs(r.x-xx)<=r.a&&Math.abs(r.y-yy)<10*dpr);
     if(b)return {roi:b.i};
     const id=pixel[yy*w+xx];
     if(id==null||id<0)return {roi:-1};
     return {roi:m.labels[id]-1,voxel:m.eeg?null:m.source[id]-1};
   };
   if(sel>=0){
    const members=m.sets[sel],mean=members.reduce((s,j)=>s+series[j],0)/members.length;
    document.getElementById('roi-'+part).textContent=(mean>0&&!m.eeg?'+':'')+mean.toFixed(3);
   }
 }
 return {render,prepare,views,descriptions,legend,clip:e.clip};
})();
