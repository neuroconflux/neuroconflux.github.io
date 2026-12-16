'use strict';
const $=q=>document.querySelector(q);
const $$=q=>Array.from(document.querySelectorAll(q));
const modes=['EEG','MEG','fMRI','Image','Text'];
const colors=['#137ddd','#039d9f','#6550e1','#d94d99','#e97543'];
const color=m=>colors[modes.indexOf(m)];
const brain=m=>modes.indexOf(m)<3;
const menu=$('.menu'),nav=$('nav');
function closeNav(){
 nav.classList.remove('open'); menu.setAttribute('aria-expanded','false'); menu.setAttribute('aria-label','Show sections');
}
menu.onclick=()=>{
 if(nav.classList.contains('open'))return closeNav();
 nav.classList.add('open');menu.setAttribute('aria-expanded','true');menu.setAttribute('aria-label','Hide sections');
};
document.addEventListener('click',e=>{if(!menu.contains(e.target))closeNav()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){closeNav();menu.focus()}});
function activeSection(){
 let current='overview';
 for(const section of $$('main section'))if(section.getBoundingClientRect().top<=Math.max(98,innerHeight*.28))current=section.id;
 if(innerHeight+scrollY>=document.documentElement.scrollHeight-4)current='resources';
 $$('nav a,.cite').forEach(el=>{
  if(el.hash==='#'+current)el.setAttribute('aria-current','location');
  else el.removeAttribute('aria-current');
 });
}
addEventListener('scroll',activeSection,{passive:true});activeSection();

// Colored stream bundles respond to the actual position of each modality control.
const field=$('#streams');
function transport(){
 const {width:w,height:h,left:l,top:t}=$('.universe').getBoundingClientRect();
 const mobile=w<600;
 field.setAttribute('viewBox','0 0 '+w+' '+h);
 let markup='',r=719;
 const rnd=()=>{r=r*16807%2147483647;return r/2147483647};
 const n=v=>v.toFixed(2);
 for(let i=0;i<5;i++){
  const ico=$$('.port i')[i].getBoundingClientRect(),sign=i<3?1:-1;
  let sx=ico.left+ico.width/2-l,sy=ico.top+ico.height/2-t,ex=w*.5,ey=h*[.43,.55,.61,.41,.62][i];
  const dx=ex-sx,dy=ey-sy,c=colors[i],swing=[-.13,.15,-.03,-.15,.12][i]*h;
  markup+='<g id="flow'+i+'">';
  for(let j=0;j<20;j++){
   const k=(j-9.5)/9.5;
   const d='M'+n(sx)+' '+n(sy)+' C'+n(sx+dx*.38)+' '+n(sy+swing*.32+k*h*.115)+' '+n(sx+dx*.41)+' '+n(sy+dy*.68+swing-k*h*.132)+' '+n(ex)+' '+n(ey+k*h*.045);
   markup+='<path d="'+d+'" stroke="'+c+'" stroke-width="'+(j===9?1.6:.8)+'" opacity="'+(j===9?.84:(.41-Math.abs(k)*.23))+'" fill="none"/>';
   if(j===4||j===9||j===15)markup+='<circle r="'+(j===9?3.5:2)+'" fill="'+c+'" stroke="white" stroke-width=".8"><animateMotion path="'+d+'" dur="'+(j===9?4.7:7)+'s" begin="-'+(i*1.6+j*.4)+'s" keyPoints="'+(j===15?'1;0':'0;1')+'" keyTimes="0;1" calcMode="linear" repeatCount="indefinite"/></circle>';
  }
  markup+='</g>';
 }
 for(let side of [-1,1]){
  const end=side*innerWidth*.56+w*.5,src=w*.5;
  const accent=side===-1?'#52aff8':'#e98dcd';
  markup+='<defs><linearGradient id="wave'+(side+1)+'" gradientUnits="userSpaceOnUse" x1="'+end+'" x2="'+src+'"><stop stop-color="'+accent+'" stop-opacity=".85"/><stop offset=".52" stop-color="'+accent+'" stop-opacity=".12"/><stop offset=".84" stop-color="'+accent+'" stop-opacity=".55"/></linearGradient></defs>';
  for(let j=0;j<36;j++){
   let k=(j-18)/18;
   let d='M'+end+' '+h*(.56+.07*side+k*.26)+' C'+(src+side*innerWidth*.41)+' '+h*(.20+k*.03)+' '+(src+side*w*.31)+' '+h*(1.07-k*.29)+' '+src+' '+h*(.50+.01*side+k*.07);
   markup+='<path d="'+d+'" fill="none" stroke="url(#wave'+(side+1)+')" stroke-width=".83" opacity="'+(mobile?.2:.48)+'"/>';
  }
 }
 let spark='';
 for(let i=0;i<(mobile?90:340);i++){
  const x=(rnd()-.5)*Math.min(innerWidth,1520)+w*.5,y=h*(rnd()-.5)*.98+h*.5;
  let c=x<w*.35?(y>h*.64?'#7659ed':'#00a4ef'):x>w*.65?(y>h*.5?'#f88862':'#de5abf'):'#7457e9';
  spark+='<circle cx="'+n(x)+'" cy="'+n(y)+'" r="'+n(.45+rnd()**3*1.65)+'" fill="'+c+'" opacity="'+n(rnd()*.51+.1)+'"/>';
 }
 field.innerHTML=spark+markup;syncMotion();
}
function syncMotion(){
 if(document.body.classList.contains('still')||document.hidden)field.pauseAnimations();else field.unpauseAnimations();
}
new MutationObserver(syncMotion).observe(document.body,{attributes:true,attributeFilter:['class']});
document.addEventListener('visibilitychange',syncMotion);
new ResizeObserver(transport).observe($('.universe'));document.fonts.ready.then(transport);
$$('.port').forEach((el,i)=>{
 const name=el.dataset.port;
 el.setAttribute('aria-label','Explore '+name+' as a source');
 el.onmouseenter=()=>{for(let k=0;k<5;k++)if(k!==i&&$('#flow'+k))$('#flow'+k).style.opacity=.22};
 el.onmouseleave=()=>{for(let k=0;k<5;k++)if($('#flow'+k))$('#flow'+k).style.opacity=1};
 el.onclick=()=>{inputs=[name];target=brain(name)?'Image':'EEG';drawRoute();location.hash='method'};
});

function choices(root,options,selected,change,disabled=()=>false){
 const wrap=$(root);
 const before=wrap.contains(document.activeElement)?document.activeElement?.textContent:null;
 wrap.replaceChildren();
 options.forEach(name=>{
  const b=document.createElement('button'); b.type='button'; b.textContent=name;
  b.setAttribute('aria-pressed',selected.includes(name));b.disabled=disabled(name);
  b.onclick=()=>change(name);wrap.append(b);
  if(before===name&&!b.disabled)b.focus({preventScroll:true});
 });
}
let inputs=['Image','Text'],target='EEG';
function drawRoute(){
 choices('#sources',modes,inputs,m=>{
  if(inputs.includes(m)){if(inputs.length>1)inputs=inputs.filter(a=>a!==m)}
  else {if(m===target){const free=modes.find(k=>!inputs.includes(k)&&k!==m);if(!free)return;target=free}inputs.push(m)}
  drawRoute();
 },m=>inputs.length===4&&!inputs.includes(m));
 choices('#targets',modes,[target],m=>{
  if(inputs.includes(m))inputs=inputs.length===1?[target]:inputs.filter(a=>a!==m);
  target=m;drawRoute();
 });
 let route=$('#route'),g='';
 const rect=(x,y,w,name)=>'<rect x="'+x+'" y="'+(y-22)+'" width="'+w+'" height="44" rx="13" fill="white" stroke="'+color(name)+'" stroke-width="1.8"/><text x="'+(x+w/2)+'" y="'+(y+7)+'" font-size="21" font-weight="680" fill="'+color(name)+'">'+name+'</text>';
 const link=(d,c)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="2.1" fill="none" stroke-linecap="round"/><circle r="4" fill="'+c+'"><animateMotion path="'+d+'" dur="3.3s" repeatCount="indefinite"/></circle>';
 const n=inputs.length;
 inputs.forEach((name,i)=>{
  const y=116+(i-(n-1)/2)*(n>2?58:86);
  g+=link('M116 '+y+' C173 '+y+' 185 116 262 116',color(name))+rect(2,y,114,name);
 });
 g+=link('M370 116 H515',color(target))+rect(515,116,112,target);
 g+='<g fill="#49557a" font-size="18"><text x="198" y="24">Reverse</text><text x="447" y="91">Forward</text></g>';
 g+='<circle cx="314" cy="116" r="72" fill="#efedff" stroke="#cbc5ff"/><circle cx="314" cy="116" r="65" fill="white" stroke="#8774ff" stroke-dasharray="3 5"/><g fill="#5147cd" font-weight="680" font-size="20"><text x="314" y="112">'+(n>1?'Average':'Shared')+'</text><text x="314" y="137" font-size="17">coordinates</text></g>';
 g=g.replace('x="198" y="24"','x="198" y="'+[0,91,57,38,23][n]+'"');
 route.innerHTML='<g font-family="DM, sans-serif" text-anchor="middle">'+g+'</g>';
 route.setAttribute('aria-label',inputs.join(' and ')+', through shared coordinates to '+target);
 const explain=brain(target)?'The reconstruction head and the '+target+' decoder generate a signal.':target==='Image'?'A diffusion model renders an image from the predicted visual features.':'A prefix decoder converts the predicted text embedding into a caption.';
 $('#route-copy').textContent=(n>1?'The model averages '+new Intl.ListFormat('en').format(inputs.map(m=>brain(m)?m:m.toLowerCase()))+' features in the shared space. ':'The '+inputs[0]+' flow maps its input to shared coordinates. ')+explain;
 syncRoute();
}
function syncRoute(){const r=$('#route');if(document.body.classList.contains('still'))r.pauseAnimations();else r.unpauseAnimations()}
new MutationObserver(syncRoute).observe(document.body,{attributes:true,attributeFilter:['class']});
drawRoute();
const dialog=$('#zoom');
function openImage(path,title){
 $('#zoom-image').src=path;$('#zoom-image').alt=title;$('#zoom-label').textContent=title;
 $('#full').href=path;dialog.showModal();
}
$('#scheme').onclick=()=>openImage('assets/method.png','Model architecture');
dialog.querySelector('button').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}});
function tile(path,title,subtitle,label){
 const el=document.createElement('button');el.className='tile';
 const desc=title+(subtitle?' · '+subtitle:'')+' · '+label;
 el.innerHTML='<img loading="lazy" decoding="async" alt="" src="'+path+'"><span>'+title+'</span>'+(subtitle?'<small>'+subtitle+'</small>':'');
 el.setAttribute('aria-label','Enlarge '+desc);
 el.onclick=()=>openImage(path,desc);return el;
}

let sample=EXAMPLES.decoding[0];
function decode(){
 const a=sample,m=a.source,examples=EXAMPLES.decoding.filter(d=>d.source===m);
 choices('#source-choice',modes.slice(0,3),[m],name=>{sample=EXAMPLES.decoding.find(o=>o.source===name);decode()});
 $('#sample-info').textContent=a.label+' · '+a.split+' · '+(a.failure?'Generation failure':'Selected example');
 const captions=$('#descriptions');
 $('.caption-set h3').textContent='Captions for '+a.label.toLowerCase()+' · '+a.source;
 captions.replaceChildren();
 for(const [role,phrase] of [['Reference · Shikra',a.reference],['Direct · '+m+' → Text',a.decoded],['Round trip · Text → '+m+' → Text',a.cycleCaption]]){
  const cell=document.createElement('div'),label=document.createElement('p'),quote=document.createElement('blockquote');
  label.textContent=role;quote.textContent='“'+phrase+'”';cell.append(label,quote);captions.append(cell);
 }
 $('#caption-note').textContent='The reference describes the original image. Direct decoding uses the recorded '+m+' signal. The round trip starts with the reference and passes through a generated signal.'+((m==='MEG'&&a.split==='Official')?' This official MEG recording averages responses within a concept.':'');
 updateReconstruction(a);
 const caption=a.label+' ('+m+')';
 const focus=$('#samples').contains(document.activeElement);
 $('#samples').replaceChildren();
 examples.forEach(item=>{
   const btn=document.createElement('button');
   btn.setAttribute('aria-pressed',item===sample);
   btn.title=item.label+(item.failure?' · generation failure':'');
   btn.setAttribute('aria-label',btn.title);
   btn.innerHTML='<img loading="lazy" alt="" src="'+item.stimulus+'">';
   btn.onclick=()=>{sample=item;decode()};$('#samples').append(btn);if(focus&&item===sample)btn.focus({preventScroll:true});
 });
 $('#decode-note').textContent=a.failure?'The gallery match is correct, but generation changes the object. Retrieval and reconstruction measure different capabilities.':'These examples were selected for a correct gallery match. The last two thumbnails for each modality show generation failures.';
 $('#baselines').replaceChildren();
 if(!$('#baselines').hidden){
  const grid=document.createElement('div');grid.className='tiles';
  grid.append(tile(a.stimulus,'Stimulus','Reference',caption),tile(a.retrieved,'NeuroConflux','Retrieved',caption),tile(a.brainflora,'BrainFLORA','Retrieved',caption),tile(a.neuroflow,'NeuroFlow','Independent model',caption));
  $('#baselines').append(grid);
 }
}
$('#compare').onclick=()=>{
 const el=$('#baselines');el.hidden=!el.hidden;$('#compare').setAttribute('aria-expanded',!el.hidden);
 $('#compare').textContent=el.hidden?'Compare retrieval methods':'Hide retrieval comparison';decode();
};
decode();
function combine(a){
 choices('#pairs',EXAMPLES.fusion.map(v=>v.label),[a.label],m=>combine(EXAMPLES.fusion.find(v=>v.label===m)));
 const prompt=document.createElement('div');
 prompt.innerHTML='<p>Text input</p><blockquote>“'+a.prompt+'”</blockquote>';
 const plus=document.createElement('span');plus.className='plus';plus.textContent='+';
 $('#inputs').replaceChildren(tile(a.image,'Image input','',a.label),plus,prompt);
 $('#outputs').replaceChildren(
  tile(a.imageOnly,'Image only','I → B → I',a.label),
  tile(a.textOnly,'Text only','T → B → I',a.label),
  tile(a.joint,'Joint fusion','(I, T) → B → I',a.label),
  tile(a.separate,'Separate fusion','(Bᵢ, Bₜ) → I',a.label),
  tile(a.bypass,'Direct fusion','(I, T) → I',a.label));
}
combine(EXAMPLES.fusion[0]);

const series=['meg2eeg','fmri2eeg','eeg2meg','fmri2meg','eeg2fmri','meg2fmri'].map(k=>({...NC_SIGNALS[k],key:k}));
const routeName=s=>s.source+' → '+s.target;
const legend=(c,label)=>'<span class="legend"><i style="--swatch:'+c+'"></i>'+label+'</span>';
const metrics={
 'Image retrieval':{field:'image',title:'Image-feature retrieval · Top-1 accuracy',details:'The evaluator ranks image features against 200 candidates for EEG and MEG and 100 for fMRI. A round trip begins with the correct image already supplied to the model.',scope:'Chance is 0.5% for EEG and MEG, and 1% for fMRI.'},
 'Image generation':{field:'clip',title:'Generated images · CLIP two-way identification',details:'Given two photographs, CLIP tests whether the generated image is more similar to the original stimulus than to the distractor. This measure scores the rendered output.',scope:'Chance is 50% for each modality.'},
 'Caption retrieval':{field:'caption',title:'Generated captions · 100-way Top-1 accuracy',details:'EmbeddingGemma re-encodes each generated caption. Retrieval tests whether the matching stimulus description ranks first among 100 candidates.',scope:'Chance is 1% for each modality. The round trip begins with a reference caption.'}
};
function scores(name){
 choices('#score-modes',Object.keys(metrics),[name],scores);
 const {field,title,details,scope}=metrics[name];
 const colors=['#5252eb','#1aa89f'];
 $('#metric-name').textContent=title;
 $('#metric-key').innerHTML=legend(colors[0],'Direct decoding')+legend(colors[1],'Round trip');
 $('#metric-info').textContent=details;
 $('#metric-scope').textContent='IND · 613 queries. '+scope;
 $('#bars').innerHTML=STUDY.rows.map((v,j)=>'<div class="bar-set"><b>'+modes[j]+'</b><div>'+v[field].map((n,i)=>'<div class="track" aria-label="'+modes[j]+' '+(i?'round trip':'direct decoding')+' '+n.toFixed(2)+'%"><i style="width:'+n+'%;--swatch:'+colors[i]+'"><span>'+n.toFixed(2)+'%</span></i></div>').join('')+'</div></div>').join('');
}
scores('Image generation');
