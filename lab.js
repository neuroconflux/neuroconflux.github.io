/* Synchronized recordings and predictions. This view only reads saved arrays. */
(()=>{
 const plot=$('#plot'),scrub=$('#scrub'),channel=$('#channel'),play=$('#playback'),panes=['recorded','generated'];
 const state={route:null,data:null,frame:0,channel:0,flat:false}, navy='#3457d8',rose='#e65379';
 const viewNames=()=>state.route.target==='MEG'?['3D sensors','Channel map']:['Cortex',state.data?'Sensors':'Profiles','Grid'];
 const atlas=()=>NCAtlas.prepare(state.route.target);
 const isEEG=()=>state.route.target==='EEG';
 const timeAt=(d,f)=>d.unit==='s'?Math.round(d.times[f]*1000):NC_EEG_SOURCE.stepMs*f;
 const timeLabel=(d,f)=>timeAt(d,f)+' ms';
 const limit={EEG:1.5,MEG:4,fMRI:.25},clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
 const traces=()=>panes.map(key=>state.data?state.data[key][state.channel]:state.route[key]);
 let ticking=0,scheduled=false,axisX;
 function queue(){
   if(scheduled)return;scheduled=true;
   requestAnimationFrame(()=>{scheduled=false;panes.forEach(k=>(state.cortical?NCAtlas:NCMaps).render($('#'+k),state,k))});
 }
 function reset(){
   state.yaw=state.data?1.06:.84;state.tilt=state.data?.92:.69;
   state.panX=state.panY=state.azimuth=0;state.elevation=-.22;queue();
 }
 function setFrame(num){
   if(!state.data && num!==state.frame)state.markVoxel=true;
   const f=state.frame=clamp(Math.round(num),0,+scrub.max);
   const d=state.data;
   const label=!d?'Voxel '+f:timeLabel(d,f);
   $('#moment').textContent=label;
   scrub.value=f;scrub.setAttribute('aria-valuetext',label);
   scrub.style.setProperty('--pos',(f/+scrub.max*100)+'%');
   const [r,g]=traces();
   $('#values').innerHTML='<span>Recorded <b>'+r[f].toFixed(4)+'</b></span><span>Generated <b>'+g[f].toFixed(4)+'</b></span>';
   if($('#cursor'))$('#cursor').style.left=axisX(f)+'px';
   queue();
 }
 function playback(on){
   if(ticking)clearInterval(ticking);
   ticking=on&&state.data?setInterval(()=>setFrame((state.frame+1)%(+scrub.max+1)),65):0;
   play.innerHTML='<svg class="icon" viewBox="0 0 24 24">'+(ticking?'<path d="M8 6V18M16 6V18" stroke-width="4"/>':'<use href="#play"/>')+'</svg>';
   play.title=ticking?'Pause playback':'Play samples in slow motion';
   play.setAttribute('aria-label',play.title);
 }
 play.onclick=()=>playback(!ticking);
 scrub.oninput=()=>{playback(false);setFrame(+scrub.value)};
 function setChannel(index){
   state.channel=index;channel.selectedIndex=index;drawPlot();
 }
 channel.onchange=()=>setChannel(channel.selectedIndex);
 function drawPlot(){
   const [r,g]=traces(),L=r.length,d=state.data,w=plot.clientWidth,h=plot.clientHeight;
   const pad=d?33:8,end=d?14:8,span=w-pad-end;
   const X=axisX=i=>pad+span*i/(L-1);
   const tick=(x,y,v,align='middle')=>'<text x="'+x+'" y="'+y+'" font-size="12" fill="#596381" text-anchor="'+align+'">'+v+'</text>';
   let inner='';
   if(d){
     const top=Math.max(...r,...g),btm=Math.min(...r,...g);
     const interval=[.1,.2,.5,1,2,5,10,20,50].find(n=>n>=(top-btm)/6)||100;
     const min=Math.floor(btm/interval)*interval,max=Math.ceil(top/interval)*interval;
     const Y=v=>9+(h-40)*(max-v)/(max-min||1);
     for(let i=min;i<=max+.001;i+=interval){
       const y=Y(i);
       inner+='<path d="M'+pad+' '+y+' h'+span+'" stroke="'+(Math.abs(i)<1e-4?'#b9c1db':'#e0e5f2')+'"/>'+tick(pad-8,y+4,+i.toFixed(2),'end');
     }
     for(const [a,c] of [[r,navy],[g,rose]]){
       let pts=Array.from(a,(v,i)=>X(i).toFixed(2)+','+Y(v).toFixed(2)).join(' ');
       inner+='<polyline stroke="'+c+'" stroke-width="'+(w<470?1.4:1.9)+'" stroke-linejoin="round" fill="none" points="'+pts+'"/>';
     }
   }else inner+=tick(pad,14,'Recorded target','start')+tick(pad,h*.42+14,'Generated target','start');
   const step=d?(d.unit==='s'?40:50):1200;
   for(let i=0;i<L-1;i+=step){
     if(L-1-i<step*.6||w<420&&i/step%2===1)continue;
     inner+=tick(X(i),h-5,d?timeAt(d,i):i);
   }
   inner+=tick(X(L-1),h-5,d?timeAt(d,L-1):L-1,'end');
   plot.innerHTML='<svg viewBox="0 0 '+w+' '+h+'" aria-hidden="true">'+inner+'</svg><div id="cursor"></div>';
   if(!d)[r,g].forEach((a,j)=>{
     const cv=document.createElement('canvas');cv.width=L;cv.height=1;
     cv.style.cssText='position:absolute;left:'+pad+'px;top:'+(22+j*h*.42)+'px;width:'+span+'px;height:'+(h*.42-31)+'px';
     const cx=cv.getContext('2d');
     a.forEach((v,i)=>{cx.fillStyle=NCMaps.css(v/state.limit);cx.fillRect(i,0,1,1)});
     plot.insertBefore(cv,$('#cursor'));
   });
   plot.onpointermove=plot.onpointerdown=e=>{
     if(e.type==='pointerdown')playback(false);
     if(!ticking)setFrame((e.clientX-plot.getBoundingClientRect().left-pad)/span*(L-1));
   };
   setFrame(state.frame);
 }
 function selectRegion(id){
   const {names,sets,eeg}=atlas();
   state.region=id;
   choices('#regions',['All',...names],[names[id]||'All'],choice=>selectRegion(names.indexOf(choice)));
   $('#roi-means').hidden=id<0;
   $('#roi-name').textContent=id<0?'Select a region to compare its mean response':NCAtlas.descriptions[names[id]]+' · '+sets[id].length+(eeg?' vertices':' voxels');
   queue();
 }
 function projection(i){
   state.projection=i;
   const opts=NCAtlas.views;
   choices('#projection',opts,[opts[i]],v=>{projection(opts.indexOf(v));reset()});
   $('#interaction-hint').textContent=i===2?'Drag to rotate both brains':'Drag to pan both maps';
   panes.forEach((k,j)=>$('#'+k).setAttribute('aria-label',(j?'Generated':'Recorded')+' '+state.route.target+' · '+opts[i]+'. Drag or use arrow keys to '+(i===2?'rotate':'pan')+'. Home resets the view.'));
   queue();
 }
 function mode(name){
   state.cortical=name==='Cortex';
   state.view=name;state.flat=name===viewNames().at(-1);
   const flat=state.flat,d=state.data,cv=state.cortical,est=cv&&isEEG();
   choices('#view-choice',viewNames(),[name],mode);
   $('#reset-view').disabled=flat;$('#surfaces').classList.toggle('grid-display',flat);
   $('#surfaces').classList.toggle('atlas-display',cv);
   $('#atlas-info').hidden=$('#atlas-bar').hidden=!cv;
   $('#scale-low').textContent=est?'0':'−'+state.limit;
   $('#scale-high').textContent=est?NCAtlas.clip.toFixed(2):'+'+state.limit;
   $('.legend-scale i').style.background='linear-gradient(90deg,'+(est?NCAtlas.legend:NCMaps.scale)+')';
   $('.legend-scale small').textContent=est?'Estimated magnitude (a.u.)':d?'Preprocessed amplitude':'Signed voxel response';
   if(cv){
     $('#atlas-kind').textContent=est?'EEG · Template source estimate':'fMRI · Participant visual cortex';
     $('#map-note').textContent=est?'The colors show estimated source magnitude on the fsaverage template. The waveform below shows the selected EEG channel.':'Each color shows one voxel’s response on the participant’s cortex. Gray marks unmapped cortex. Select a colored point to inspect the original voxel below.';
     projection(state.projection);selectRegion(state.region);return;
   }
   if(!d)$('#moment-label').textContent='stored index';
   $('#interaction-hint').textContent=flat?(d?'Select a channel and sample':'Select a voxel'):'Drag to rotate both views';
   $('#map-note').textContent=d?(flat?'Each row is a sensor, in acquisition order. Time runs from left to right. Select a point to inspect both signals.':'Select a sensor to see its trace. Color shows the preprocessed signal at the sensor, interpolated on a template head.'):(flat?'The 6,036 voxels follow their stored order, with 96 per row. The last 12 cells are empty. This grid has no anatomical axes.':'Each dot is one voxel. Its position comes from a 3D projection of its responses to training images. The axes describe response patterns, not anatomy. Color shows the response to the selected image.');
   panes.forEach((k,i)=>$('#'+k).setAttribute('aria-label',(i?'Generated':'Recorded')+' '+state.route.target+' · '+name+(flat?'. Use the slider below to inspect samples.':'. Drag or use arrow keys to rotate. Home resets the view.')));
   queue();
 }
 // Float32 byte streams preserve original values. Data are keyed by both the
 // stimulus ID and the direction so a switch cannot reuse an unrelated target.
 let locked=null,active;
 const cache=new Map();
 function unpack(text){
   if(!cache.has(text))cache.set(text,new Float32Array(Uint8Array.from(atob(text),c=>c.charCodeAt(0)).buffer));
   return cache.get(text);
 }
 function split(matrix,layout){
   const n=layout.times.length;
   return layout.names.map((_,j)=>matrix.subarray(j*n,(j+1)*n));
 }
 function exampleButtons(){
   const items=[null,...series.map(a=>a.key)];
   for(const name of items){
     const btn=document.createElement('button');
     const label=name?NC_SIGNALS[name].stimulus:'Default';
     btn.title=name?'Keep '+label+' for every direction':'Use a selected example for each direction';
     btn.setAttribute('aria-label',btn.title);
     if(name)btn.innerHTML='<img alt="" src="ranks/'+name+'.jpg">';
     else btn.textContent=label;
     btn.onclick=()=>{locked=name;selectSignal(series.find(a=>a.key===state.route.key))};
     $('#examples').append(btn);
   }
 }
 exampleButtons();
 function selectSignal(original){
   active=locked||original.key;
   const session=NC_SESSIONS[active],route={...original,stimulus:NC_SIGNALS[active].stimulus};
   const target=unpack(session.recordings[route.target]),out=unpack(session.predictions[route.key]);
   const layout=NC_LAYOUTS[route.target],d=layout?{...layout,recorded:split(target,layout),generated:split(out,layout)}:null;
   if(!d){route.recorded=target;route.generated=out}
   const same=state.route?.target===route.target;
   const frame=same?state.frame:route.target==='EEG'?40:d?32:0;
   const chosen=same?state.channel:0;
   if(!same){state.projection=route.target==='fMRI'?0:1;state.region=-1;state.markVoxel=false}
   Object.assign(state,{route,data:d,channel:chosen,frame,limit:limit[route.target]});
   [...$('#examples').children].forEach((btn,i)=>btn.setAttribute('aria-pressed',(i?series[i-1].key:null)===locked));
   $('#stimulus-help').textContent=locked?'Showing '+route.stimulus+' in all directions.':'Default mode selects a different example for each direction.';
   $('#inspect-input').textContent='Inspect '+route.source+' input ↗';
   choices('#routes',series.map(routeName),[routeName(route)],name=>selectSignal(series.find(a=>routeName(a)===name)));
   $('#signal-title').textContent=routeName(route);
   $('#signal-id').textContent=d?d.names.length+' sensors · '+d.times.length+' samples':'6,036 voxels · single response';
   $('#signal-image').src='ranks/'+active+'.jpg';
   $('#signal-image').alt=route.stimulus;
   $('#stimulus span').textContent=route.stimulus;
   $('#stimulus').title='View stimulus · '+route.stimulus;
   $('#stimulus').onclick=()=>openImage($('#signal-image').src,'Stimulus · '+route.stimulus+' · '+routeName(route));
   $('#legend').innerHTML=d?legend(navy,'Recorded')+legend(rose,'Generated'):'';
   $('#axis').textContent=d?'Time (ms)':'Voxel index';
   $('#moment-label').textContent=d?'after image onset':'stored index';
   $('#geometry-note').textContent='EEG uses the MNE standard 10–05 montage. MEG uses a reference CTF helmet from the first session and run of THINGS-MEG participant 1. Sensor directions are projected onto the FreeSurfer fsaverage head. EEG samples are spaced 4 ms apart from 0 to 996 ms. MEG spans 0 to 1 second. Playback is slowed for inspection. For fMRI, each voxel’s response profile across 7,787 distinct training images was centered and scaled to unit length. The first three principal components explain 7.08% of the variance of these profiles. Both panels use the same positions. A voxel index does not represent time.';
   $('label[for=channel]').hidden=channel.hidden=play.hidden=!d;
   channel.replaceChildren(...(d?d.names.map((n,j)=>new Option(n,j)):[]));
   scrub.max=d?d.times.length-1:route.recorded.length-1;
   scrub.setAttribute('aria-label',d?'Signal sample':'Voxel index');
   if(d)channel.selectedIndex=chosen;
   playback(false);if(!same)reset();mode(same?state.view:viewNames()[0]);drawPlot();
 }
 $('#reset-view').onclick=reset;
 new ResizeObserver(drawPlot).observe(plot);
 new ResizeObserver(queue).observe($('#surfaces'));
 new IntersectionObserver(([e])=>{if(!e.isIntersecting)playback(false)}).observe($('#surfaces'));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)playback(false)});
 plot.onkeydown=e=>{
   const f={Home:0,End:+scrub.max,ArrowLeft:state.frame-1,ArrowRight:state.frame+1}[e.key];
   if(f!=null){e.preventDefault();playback(false);setFrame(f)}
 };
 function inspect(canvas,e){
   const r=canvas.getBoundingClientRect(),pt=canvas.pick?.(e.clientX-r.left,e.clientY-r.top);
   if(pt&&state.cortical){
     if(pt.voxel>=0&&pt.voxel!=null){state.markVoxel=true;setFrame(pt.voxel)}
     selectRegion(pt.roi);return;
   }
   if(pt){if(state.channel!==pt[1])setChannel(pt[1]);if(!state.data||state.flat){playback(false);setFrame(pt[0])}}
 }
 panes.forEach(k=>{
   const canvas=$('#'+k);let drag=null;
   canvas.onpointerdown=e=>{
     drag={x:e.clientX,y:e.clientY,a:state.yaw,b:state.tilt,px:state.panX,py:state.panY,az:state.azimuth,el:state.elevation,moved:false};
     canvas.setPointerCapture(e.pointerId);
     if(state.flat)inspect(canvas,e);
   };
   canvas.onpointermove=e=>{
     if(!drag)return;
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
     if(Math.hypot(dx,dy)>3)drag.moved=true;
     if(state.flat)inspect(canvas,e);
     else if(drag.moved&&state.cortical){
       if(state.projection===2){state.azimuth=drag.az+dx*.012;state.elevation=clamp(drag.el+dy*.01,-1.55,1.55)}
       else{state.panX=clamp(drag.px+dx/canvas.clientWidth,-.63,.63);state.panY=clamp(drag.py+dy/canvas.clientHeight,-.48,.48)}
       queue();
     }
     else if(drag.moved){state.yaw=drag.a-dx*.011;state.tilt=clamp(drag.b+dy*.01,-1.55,1.55);queue()}
   };
   canvas.onpointerup=e=>{if(drag&&!drag.moved)inspect(canvas,e);drag=null};
   canvas.onpointercancel=()=>{drag=null};
   canvas.onkeydown=e=>{
     if(state.flat)return;
     if(state.cortical&&e.key.startsWith('Arrow')){
      const x=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0,y=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;
      if(state.projection===2){state.azimuth+=x*.15;state.elevation=clamp(state.elevation+y*.13,-1.55,1.55)}
      else{state.panX=clamp(state.panX+x*.04,-.63,.63);state.panY=clamp(state.panY+y*.04,-.48,.48)}
    }
    else if(e.key==='Home')reset();
     else if(e.key==='ArrowRight'||e.key==='ArrowLeft')state.yaw+=e.key==='ArrowRight'?-.14:.14;
     else if(e.key==='ArrowUp'||e.key==='ArrowDown')state.tilt=clamp(state.tilt+(e.key==='ArrowUp'?-.13:.13),-1.55,1.55);
     else return;
     e.preventDefault();queue();
   };
 });
 const input=$('#source-map'),inmap=$('#input-heatmap');
 input.querySelector('button').onclick=()=>input.close();
 input.onclick=e=>{if(e.target===input&&e.clientX<input.getBoundingClientRect().left||e.target===input&&e.clientX>input.getBoundingClientRect().right)input.close()};
 let sourceState;
 function paintInput(){
   if(!input.open)return;
   const {data,route,frame,channel,limit}=sourceState;
   NCMaps.render(inmap,sourceState,'recorded');
   const label=data?data.names[channel]+' · '+timeLabel(data,frame):'Voxel '+frame;
   const val=data?data.recorded[channel][frame]:route.recorded[frame];
   $('#input-value').textContent=label+' · '+val.toFixed(4);
   $('.input-range').innerHTML='−'+limit+' <i></i> +'+limit;
   $('.input-range i').style.background='linear-gradient(90deg,'+NCMaps.scale+')';
 }
 $('#inspect-input').onclick=()=>{
   playback(false);
   const target=state.route.source,layout=NC_LAYOUTS[target],stimulus=state.route.stimulus;
   const a=unpack(NC_SESSIONS[active].recordings[target]);
   sourceState={data:layout?{...layout,recorded:split(a,layout)}:null,route:{key:'input-'+target,recorded:a,stimulus},frame:0,channel:0,flat:true,limit:limit[target]};
   $('#input-title').textContent='Recorded '+target+' input · '+stimulus;
   $('#input-description').textContent=(layout?layout.names.length+' sensors from top to bottom. '+layout.times.length+' samples from left to right.':'6,036 voxels in stored order, with 96 per row.')+' Select a point to read its preprocessed value.';
   input.showModal();paintInput();
 };
 new ResizeObserver(paintInput).observe(inmap);
 inmap.onpointerdown=inmap.onpointermove=e=>{
   const box=inmap.getBoundingClientRect();
   const pt=inmap.pick?.(e.clientX-box.x,e.clientY-box.y);
   if(pt){[sourceState.frame,sourceState.channel]=pt;paintInput()}
 };
 inmap.onkeydown=e=>{
   const {data,channel,frame}=sourceState;
   const dx=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0,dy=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;
   if(!dx&&!dy)return;
   e.preventDefault();
   sourceState.frame=clamp(frame+dx+(data?0:dy*96),0,data?data.times.length-1:6035);
   if(data)sourceState.channel=clamp(channel+dy,0,data.names.length-1);
   paintInput();
 };
 const routeParam=new URLSearchParams(location.search).get('route');
 selectSignal(series.find(item=>item.key===routeParam)||series[0]);
 const mapMode=['visual','full','3d'].indexOf(new URLSearchParams(location.search).get('map'));
 if(mapMode>=0&&state.cortical)projection(mapMode);
})();

document.querySelector('.signal-lab').setAttribute('aria-busy','false');
