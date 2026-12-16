'use strict';
(() => {
  const get = id => document.getElementById(id);
  const accents = {EEG:'#2867ce',MEG:'#037e82',fMRI:'#6c4ac9'};
  const representative = item => item.source === 'MEG' && item.split === 'Official';
  let compareAll = new URLSearchParams(location.search).get('view') === 'compare';
  let pathIndex = 0, lastSource;

  // Retrieval is conditional on the original recording, independent of the selected path.
  function showRanking(item) {
    const {size,top} = NC_RANKS[item.id];
    const ranking = get('ranking');
    const heading = document.createElement('h3');
    heading.innerHTML = 'First among <strong>'+size+' images</strong>';
    const metric = document.createElement('p');
    metric.textContent = 'Direct '+item.source+' retrieval · CLIP cosine';
    const list = document.createElement('ol');
    top.forEach((result, i) => {
      const row = document.createElement('li');
      const b = document.createElement('button');
      const tag = result.id === item.stimulusID ?
        '<em>'+(representative(item) ? 'Reference' : 'Seen')+'</em>' : '';
      b.type = 'button';
      b.innerHTML = '<img src="'+result.src+'" alt="" loading="lazy" decoding="async">'+
        '<span class="rank-caption"><span><b>'+result.label+'</b>'+tag+'</span>'+
        '<span class="rank-track"><i></i></span></span><span class="rank-value">'+result.score.toFixed(3)+'</span>';
      b.querySelector('i').style.width = (100 * result.score)+'%';
      const detail = 'Rank '+(i+1)+' · '+result.label+' · '+result.id+' · '+result.score.toFixed(4);
      b.title = detail;
      b.setAttribute('aria-label','View '+detail+(tag ? ' · matching image' : ''));
      b.onclick = () => openImage(result.src, detail);
      row.append(b);
      list.append(row);
    });
    ranking.replaceChildren(heading,metric,list);
  }

  window.updateReconstruction = item => {
    const source = item.source;
    const board = get('decoding').querySelector('.gallery-board');
    board.style.setProperty('--source-ink',accents[source]);
    const reference = representative(item);
    const seen = tile(item.stimulus,reference ? 'Reference image' : 'Seen image',
      reference ? 'Concept mean · '+item.label : item.label, source);
    get('seen').replaceChildren(seen);
    board.querySelector('.signal-path strong').textContent = source;
    const path = get('path-choice'), all = get('all-paths');
    const grid = get('path-grid');
    if (source !== lastSource) pathIndex = 0;
    lastSource = source;
    // A named intermediate ties an image to its caption even when a new
    // stimulus has different modalities in the two "via" positions.
    const options = [{name:'Direct',chain:source,src:item.direct,caption:item.decoded},
      ...item.targets.map((mid,i)=>({
        name:'Via '+mid,chain:source+' → '+mid,src:item.cross[i],caption:item.crossCaptions[mid]
      }))];
    const quote = text => '“'+text+'”';
    function column(src,name,route,text) {
      const col = document.createElement('div');
      const caption = document.createElement('blockquote');
      caption.textContent=quote(text);
      col.append(tile(src,name,route,item.label),caption);
      return col;
    }
    function render() {
      const selected=options[pathIndex];
      get('single-path').hidden=compareAll;
      grid.hidden=!compareAll;
      all.setAttribute('aria-pressed',compareAll);
      [...path.children].forEach((el,i) => el.setAttribute('aria-pressed',!compareAll && i===pathIndex));
      if(compareAll) {
        grid.replaceChildren(
          column(item.stimulus,reference?'Concept reference':'Seen image','Shikra reference',item.reference),
          ...options.map(o=>column(o.src,o.name,o.chain+' → Image & Text',o.caption))
        );
        get('recon').textContent=item.label+' · all three decoding paths';
      } else {
        const imageRoute=selected.chain+' → Image', textRoute=selected.chain+' → Text';
        get('rendered').replaceChildren(tile(selected.src,'Reconstruction',imageRoute,item.label));
        get('reference-text').textContent=quote(item.reference);
        get('caption-route').textContent=textRoute;
        get('path-caption').textContent=quote(selected.caption);
        get('recon').textContent=item.label+' · '+textRoute+' · '+selected.caption;
      }
    }
    path.replaceChildren();
    options.forEach((o,i) => {
      const b = document.createElement('button');
      b.type='button';
      b.setAttribute('aria-controls','single-path');
      b.innerHTML='<img loading="lazy" decoding="async" alt="" src="'+o.src+'"><span>'+o.name+'</span>';
      b.onclick = () => {pathIndex=i; compareAll=false; render()};
      path.append(b);
    });
    all.onclick=()=>{compareAll=!compareAll;render()};
    render();
    showRanking(item);
  };

  function showPair(item) {
    const dialog = get('pair');
    const images = dialog.querySelectorAll('img');
    const title = item.label+' · '+item.source+' → Image · '+item.split;
    get('pair-label').textContent = title;
    [item.stimulus,item.direct].forEach((src,i) => {
      const label = i ? 'Direct reconstruction' : representative(item) ?
        'Reference for the MEG concept mean' : 'Original stimulus';
      images[i].src=src;
      images[i].alt=label+' · '+item.label;
      images[i].nextElementSibling.textContent=label;
    });
    dialog.showModal();
  }

  function buildTrack(items, direction) {
    const row = document.createElement('div');
    row.className='wall-track';
    items.forEach(item => {
      const b = document.createElement('button');
      b.className='wall-item';
      b.type='button';
      b.style.setProperty('--source-ink',accents[item.source]);
      b.setAttribute('aria-label','Compare '+item.label+' and its '+item.source+' reconstruction, '+item.split);
      b.innerHTML='<img loading="lazy" decoding="async" src="'+item.direct+'" alt="">'+
        '<img loading="lazy" decoding="async" class="inset" src="'+item.stimulus+'" alt="">'+
        '<b>'+item.source+'</b><span>'+item.label+'</span>';
      b.onclick=() => showPair(item);
      row.append(b);
    });
    get('wall').append(row);
    // Keep a single set of focusable buttons. Let visitors swipe or tab to
    // any item while paused, then resume at the current scroll position.
    let x = direction === 1 ? 0 : row.scrollWidth-row.clientWidth;
    row.scrollLeft=x;
    row.addEventListener('keydown',e => {
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();
      const p = [...row.children].indexOf(e.target);
      row.children[p+(e.key==='ArrowRight' ? 1 : -1)]?.focus();
    });
    return dt => {
      const end = row.scrollWidth-row.clientWidth;
      if(end<=0) return;
      if(Math.abs(x-row.scrollLeft)>1) x=row.scrollLeft;
      x += direction * dt * .026;
      if (x>=end || x<=0) {
        direction = x<=0 ? 1 : -1;
        x = Math.max(0,Math.min(end,x));
      }
      row.scrollLeft=x;
    };
  }

  document.addEventListener('DOMContentLoaded',() => {
    const spikes = get('spikes');
    // Decorative glyph for the source, not a measured waveform.
    [31,18,42,26,12,23,39,54,30,18,28].forEach((h,i) => {
      const bar = document.createElement('i');
      bar.style.height=h+'px';
      bar.style.animationDelay=(-i*.16)+'s';
      spikes.append(bar);
    });
    const status = get('recon');
    status.setAttribute('aria-live','polite');
    const pair = get('pair');
    pair.querySelector('button').onclick=() => pair.close();
    pair.addEventListener('click',e => {
      const r=pair.getBoundingClientRect();
      if(e.target===pair && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)) pair.close();
    });
    get('wall-note').textContent='For these 30 additional recordings, retrieval ranked the correct image first in the full gallery. Pairs were selected for high CLIP similarity between the generated and reference images. Official MEG uses a representative image for each concept.';
    const wall = get('wall'), toggle = get('wall-toggle');
    const tracks = [buildTrack(NC_WALL.slice(0,15),1),buildTrack(NC_WALL.slice(15),-1)];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frozen=document.body.classList.contains('still');
    let paused = reduced.matches || frozen, hovering=false, visible=false, previous=0, frame;
    function tick(now) {
      const dt=previous ? Math.min(60,now-previous) : 0;
      previous=now;
      tracks.forEach(move => move(dt));
      frame=requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      previous=0;
      toggle.textContent=paused ? 'Play gallery' : 'Pause gallery';
      if(!paused && !hovering && visible && !document.hidden &&
         !document.querySelector('dialog[open]') && !wall.contains(document.activeElement))
        frame=requestAnimationFrame(tick);
    }
    toggle.onclick=() => {paused=!paused; sync()};
    wall.addEventListener('pointerenter',e => { if(e.pointerType==='mouse'){hovering=true;sync()} });
    wall.addEventListener('pointerleave',()=> {hovering=false;sync()});
    wall.addEventListener('touchstart',()=> {paused=true;sync()},{passive:true});
    wall.addEventListener('focusin',sync);
    wall.addEventListener('focusout',()=>queueMicrotask(sync));
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener('change',()=> {paused=reduced.matches;sync()});
    // Global motion changes apply here too. A visitor can still choose
    // to play only the gallery without enabling animation on the whole page.
    new MutationObserver(() => {
      const next=document.body.classList.contains('still');
      if(frozen!==next){frozen=next;paused=frozen;sync()}
    }).observe(document.body,{attributes:true,attributeFilter:['class']});
    document.querySelectorAll('dialog').forEach(el => new MutationObserver(sync).observe(el,{attributes:true,attributeFilter:['open']}));
    new IntersectionObserver(([entry])=> {visible=entry.isIntersecting;sync()}).observe(wall);
    sync();
  });
})();
