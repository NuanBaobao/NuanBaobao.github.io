(() => {
  const root = document.getElementById('walkthrough');
  // Tables S5 and S8. The pictures are schematic. The round counts are from the paper.
  const families = {
    causal: {
      figureKey: 'gigatok', example: 'GigaTok-S-S',
      name: 'LlamaGen / GigaTok', order: 'Raster order · 256 rounds',
      rollout: 'The model samples one token at a time in raster order. Each prediction uses the sampled prefix. We save this sequence without tracking gradients.',
      replay: 'A single causal pass over the right-shifted sequence recomputes logits for each sampled prefix.',
      heading: 'Token prefix', history: 'Prior tokens'
    },
    var: {
      figureKey: 'var', example: 'VAR-d24',
      name: 'VAR', order: 'Coarse to fine · 10 scales',
      rollout: 'VAR samples an entire grid at each scale. It starts with a single token and ends with a 16 × 16 grid. We save the token indices at all ten scales.',
      replay: 'For each grid, VAR rebuilds the quantized input from all earlier scales to recompute its logits.',
      heading: 'Next scale', history: 'Prior scales'
    },
    titok: {
      figureKey: 'titok', example: 'TiTok-L-32',
      name: 'TiTok', order: 'Masked refinement · 8 rounds',
      rollout: 'Each round accepts a subset of positions and leaves others masked. We save the masked states, acceptance masks and final indices. The diagram shows 32 positions.',
      replay: 'TiTok replays saved masked states. Each acceptance mask picks the logits from the round that fixed a token.',
      heading: 'Accepted IDs', history: 'Mask state'
    }
  };
  let family = 'causal';
  const stages = [
    {name: 'Rollout', title: 'Sample without gradients'},
    {name: 'Replay', title: 'Keep the sampled tokens'},
    {
      name: 'FD loss', title: 'Match image distributions',
      text: 'We average three Fréchet distances using an exponential moving average (EMA) of generated feature moments. The frozen networks and decoder pass gradients through the current batch.',
      alt: 'Three feature networks process images from the frozen decoder. The loss averages their Fréchet distances. Gradients flow through the frozen modules to the generator.'
    }
  ];
  const seconds = 8;
  const duration = stages.length * seconds;
  const purple = '#b5a3ff', green = '#61e4c3', gold = '#ffd18c', muted = '#acb6d1';

  const label = (x, y, title, color = '#f5f6fd') =>
    `<text x="${x}" y="${y}" fill="${color}">${title}</text>`;
  const box = (x,y,w,h,fill,stroke,r = 9) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}"/>`;
  const lock = (x,y) =>
    `<g transform="translate(${x} ${y})" stroke="${muted}" fill="none" stroke-width="1.6">
      <rect x="-6" y="-1" width="12" height="10" rx="2"/><path d="M-3.5-1v-3.5a3.5 3.5 0 1 1 7 0V-1"/>
    </g>`;
  // The path is drawn once. A luminous stroke moves with the scrubber.
  function path(d, color, start, end, repeats = 1) {
    return `<g fill="none" stroke="${color}" stroke-linecap="round">
      <path d="${d}" stroke-width="1.7" stroke-opacity=".6" marker-end="url(#fd-${color.slice(1)})"/>
      <path class="fd-pulse" data-start="${start}" data-end="${end}" data-repeat="${repeats}"
        d="${d}" stroke-width="4" pathLength="100" stroke-dasharray="15 110"/>
    </g>`;
  }

  // Only the sampled context differs. The gradient estimator is shared.
  function rollout() {
    const neurons = [[197,82],[197,113],[197,144],[234,70],[234,99],[234,127],[234,156],[271,82],[271,113],[271,144]];
    const edges = [];
    for (let i = 0; i < 3; i++) {
      for (let j = 3; j < 7; j++) {
        const [x,y] = neurons[j];
        const y2 = neurons[i][1];
        edges.push(`<path d="M197 ${y2}L${x} ${y}L271 ${y2}"/>`);
      }
    }
    return `
      ${label(64,34,'Class')}${label(234,34,'Generator')}
      <text class="fd-order" x="401" y="34" fill="#f5f6fd"></text>
      ${box(17,91,94,44,'#162839','#3e6a72',22)}
      ${label(64,119,'Husky',green)}
      ${path('M114 113H166',green,0,.18)}
      ${box(175,53,118,120,'#211c3a','#7865bd',14)}
      <g stroke="${purple}" stroke-opacity=".35" fill="none">${edges.join('')}</g>
      <g class="fd-neurons">${neurons.map(([x,y]) => `<circle cx="${x}" cy="${y}" r="4.7" fill="${purple}"/>`).join('')}</g>
      ${path('M295 113H343',purple,.04,.9,8)}
      <g class="fd-tokens"></g>
      <text class="fd-counter" x="401" y="179" fill="${muted}"></text>
      ${path('M401 186V202Q401 217 386 217H249Q234 217 234 202V183',green,.13,.94,4)}
      ${box(258,199,120,35,'#10252b','#30585f',17)}
      <text class="fd-history" x="318" y="222" fill="${green}"></text>
      <path d="M24 225l7-16m0 16 7-16" stroke="${gold}" stroke-width="2.5" stroke-linecap="round"/>
      ${label(109,222,'No gradients',gold)}`;
  }

  function replay() {
    // The sampled ID need not be the argmax. The same index is highlighted in both paths.
    const bars = (values, y, soft) => values.map((v, i) => {
      const height = Math.max(2, v*46);
      const color = i === 2 ? green : purple;
      return `<rect class="${soft ? 'fd-soft' : 'fd-hard'}" x="${169 + i*17}" y="${y-height}" width="12"
        height="${height}" rx="2" fill="${color}" style="transform-origin:${175 + i*17}px ${y}px"/>`;
    }).join('');
    return `
      ${label(65,29,'Sampled ID')}${label(209,29,'One-hot',green)}
      ${box(41,47,48,48,'#183c39',green)}
      ${label(65,77,'3',green)}
      ${path('M95 71H153',green,0,.15)}
      ${bars([0,0,1,0,0],94,false)}
      ${path('M262 71H300Q315 71 315 86V97Q315 112 330 112H343',green,.15,.43)}
      ${label(134,132,'Hard forward →',green)}
      ${label(134,155,'← Soft backward',gold)}
      ${box(353,65,113,124,'#14202e','#364c65',13)}
      ${lock(410,86)}
      ${Array.from({length:5},(_,i) => box(373,105+i*14,74,8,i===2?green:'#384b64','none',2)).join('')}
      ${label(410,49,'Codebook')}
      ${label(410,214,'Frozen',muted)}
      ${path('M350 147H330Q315 147 315 162V183Q315 198 300 198H262',gold,.49,.7)}
      ${bars([.18,.51,.13,.10,.08],222,true)}
      ${path('M157 198H102',gold,.73,.95)}
      ${box(32,174,66,48,'#231d39','#7564b5')}
      ${label(65,204,'z',purple)}
      ${label(65,245,'Replay logits')}${label(209,245,'Softmax',gold)}`;
  }

  function matching() {
    const colors = [green, purple, '#95c8ff'];
    const images = [0, 1, 2].map(i => {
      const x = 46 - 13*i, y = 47 + i*12;
      return `<g class="fd-image" transform="translate(${x},${y})">
        ${box(-2,-2,81,81,'#12192c','#495775',7)}
        <image data-topic="${i}" width="77" height="77" clip-path="url(#fd-clip)"/>
      </g>`;
    }).reverse();
    return `
      ${label(71,27,'Decoded batch')}${label(229,27,'Features')}${label(396,27,'FD loss')}
      ${images.join('')}
      ${path('M130 101H158',green,0,.15)}
      ${['Inception', 'MAE', 'SigLIP'].map((name, i) => `
        <g class="fd-extractor" transform="translate(0,${41*i})">
          ${box(166,43,126,34,'#151f31','#394763')}
          ${lock(184,59)}
          ${label(241,66,name,colors[i])}
        </g>`).join('')}
      ${path('M296 101H324',green,.22,.38)}
      <g stroke="none">
        <path d="M330 126H463" stroke="#596079"/>
        <path class="fd-density" d="M330 126C347 126 349 64 372 64S398 126 428 126" stroke="${purple}" fill="url(#fd-generated)" stroke-width="2.6"/>
        <path class="fd-density" d="M356 126C393 126 396 46 421 46S441 126 464 126" stroke="${green}" fill="url(#fd-real)" stroke-width="2.6"/>
      </g>
      ${label(364,150,'EMA',purple)}${label(433,150,'Real',green)}
      ${path('M398 161V171Q398 187 382 187H94Q75 187 75 201V212',gold,.57,.91)}
      ${box(164,169,146,36,'#29231f','#6f5333',18)}
      ${label(237,193,'FD gradients',gold)}
      ${box(16,219,118,34,'#251e3d','#8d77e0',17)}
      ${label(75,242,'Generator',purple)}
      ${label(271,242,'Only its weights change',muted)}`;
  }

  root.innerHTML = `
    <div class="fd-family">
      <div role="group" aria-label="Generation order">
        ${Object.entries(families).map(([id, f]) =>
          `<button type="button" data-family="${id}" aria-controls="fd-scene">${f.name}</button>`).join('')}
      </div>
      <span aria-live="polite"></span>
    </div>
    <div class="fd-steps" role="group" aria-label="Post-training stages">
      ${stages.map((stage,i) => `
        <button type="button" data-stage="${i}" aria-controls="fd-scene" aria-pressed="false">
          <span class="fd-number">0${i+1}</span>
          <strong>${stage.name}</strong>
          <span class="fd-copy">${stage.text || ''}</span>
        </button>`).join('')}
      <div class="fd-descriptions">
        ${stages.map(s => `<p>${s.text || ''}</p>`).join('')}
      </div>
    </div>
    <div class="fd-card">
      <div class="fd-title"><h3></h3><span></span></div>
      <svg viewBox="0 0 480 265" id="fd-scene" role="img">
        <defs>
          <clipPath id="fd-clip"><rect width="77" height="77" rx="5"/></clipPath>
          ${[green,purple,gold].map(color => `
            <marker id="fd-${color.slice(1)}" viewBox="0 0 9 10" markerWidth="6" markerHeight="6"
              refX="7" refY="5" orient="auto"><path d="M1 1L7 5L1 9" fill="none" stroke="${color}" stroke-width="1.5"/></marker>`).join('')}
          ${[['real',green],['generated',purple]].map(([name,color]) => `
            <linearGradient id="fd-${name}" x1="0" x2="0" y1="0" y2="1">
              <stop stop-color="${color}" stop-opacity=".32"/><stop offset="1" stop-color="${color}" stop-opacity=".03"/>
            </linearGradient>`).join('')}
        </defs>
        ${[rollout(),replay(),matching()].map(scene => `<g class="fd-frame">${scene}</g>`).join('')}
      </svg>
      <div class="fd-player">
        <button type="button" data-play class="circle"><svg viewBox="0 0 20 20" aria-hidden="true">
          <path class="fd-play" d="M5 3L17 10L5 17Z" fill="currentColor"/>
          <path class="fd-pause" d="M6 4V16M14 4V16" stroke-width="3.6"/>
        </svg></button>
        <button type="button" data-restart aria-label="Replay from the beginning" title="Replay from the beginning">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/></svg>
        </button>
        <input type="range" min="0" max="${duration}" value="0" step="0.05" aria-label="Animation position">
        <span class="fd-time" aria-hidden="true"></span>
      </div>
    </div>
    <p class="fd-note">Simplified illustration. Round counts follow <a href="https://arxiv.org/html/2608.00562v2#S7">Tables S5 and S8</a>. The example images are <span class="fd-model"></span> outputs from Figure 3.<span class="fd-mask-note" hidden> The acceptance masks are illustrative.</span></p>`;


  const find = selector => root.querySelector(selector);
  const all = selector => [...root.querySelectorAll(selector)];
  const frames = all('.fd-frame');
  const tabs = all('[data-stage]');
  const descriptions = all('.fd-descriptions p');
  const play = find('[data-play]');
  const slider = find('input');
  const clock = find('.fd-time');
  const scene = find('#fd-scene');
  const pulses = frames.map(frame => [...frame.querySelectorAll('.fd-pulse')]);
  const tokenGroup = find('.fd-tokens');
  const counter = find('.fd-counter');
  const scales = [1,2,3,4,5,6,8,10,13,16];
  let layout = '';
  let tokens = [];
  const nodes = all('.fd-neurons circle');
  const hard = all('.fd-hard');
  const soft = all('.fd-soft');
  const photos = all('.fd-image');
  const networks = all('.fd-extractor');
  const curves = all('.fd-density');
  const palette = [purple,'#73beef',green,'#c1d5e7','#d792a3'];
  const clamp = value => Math.min(1,Math.max(0,value));
  const ease = value => 1 - (1 - clamp(value)) ** 3;
  const two = n => String(n).padStart(2,'0');

  function drawHistory(t) {
    const phase = clamp(t / .93);
    const index = Math.min(9,Math.floor(phase * 10));
    const round = Math.min(8,Math.floor(phase * 8) + 1);
    const side = scales[index];
    const cols = family === 'var' ? side : family === 'titok' ? 8 : 5;
    const rows = family === 'titok' ? 4 : cols;
    const count = family === 'titok' ? [1,3,6,10,14,20,26,32][round-1] :
      family === 'var' ? side * side : Math.floor(5 + 20 * phase);
    const nextLayout = [family,cols,count].join('-');
    if (nextLayout === layout) return;
    const rebuild = !layout.startsWith(family + '-' + cols + '-');
    layout = nextLayout;
    if (rebuild) {
      const pitch = Math.min(96 / cols,32);
      const size = pitch * .84;
      tokenGroup.innerHTML = Array.from({length:cols * rows}, (_,i) => box(
        401 + (i%cols - (cols-1)/2)*pitch - size/2,
        102 + (Math.floor(i/cols) - (rows-1)/2)*pitch - size/2,
        size,size,'#1e293c','none',Math.min(3,size/5)
      )).join('');
      tokens = all('.fd-tokens rect');
    }
    counter.textContent = family === 'var' ? side + ' × ' + side :
      family === 'titok' ? 'Round ' + round + ' / 8' : 'One by one';
    tokens.forEach((el,i) => {
      // The acceptance order is illustrative and deterministic for seeking.
      const rank = family === 'titok' ? (i * 17 + Math.floor(i/2) * 4 + 3) % 32 : i;
      const color = palette[(i*i + 3*i + Math.floor(i/cols) + cols) % palette.length];
      const masked = family === 'titok' && rank >= count;
      el.setAttribute('fill', rank < count ? color : '#1e293c');
      el.setAttribute('stroke',masked ? '#9aa6c0' : 'none');
      el.setAttribute('stroke-dasharray', masked ? '2 2' : 'none');
    });
  }

  function draw(stage, t) {
    pulses[stage].forEach(line => {
      const {start,end,repeat} = line.dataset;
      const fraction = (t - start) / (end - start);
      line.style.opacity = fraction >= 0 && fraction < 1 ? 1 : 0;
      line.style.strokeDashoffset = 15 - 115 * ((fraction * repeat) % 1);
    });
    if (stage === 0) {
      drawHistory(t);
      nodes.forEach((el,i) => el.style.opacity = .71 + .29*Math.sin(42*t - i*.8));
    } else if (stage === 1) {
      hard.forEach(bar => bar.style.transform = 'scaleY(' + (.28 + .72*ease((t-.05)*7)) + ')');
      soft.forEach(bar => bar.style.transform = 'scaleY(' + (.28 + .72*ease((t-.45)*5)) + ')');
    } else {
      photos.forEach((el,i) => el.style.opacity = .5 + .5*ease(12*t-i*.45));
      networks.forEach((el,i) => el.style.opacity = .53 + .47*ease(9*t-1-i*.47));
      curves.forEach((el,i) => el.style.opacity = .35 + .65*ease(8*t-2.55-i*.55));
    }
  }

  let active = -1;
  let position = 0;
  let lastTime;
  let frame;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let requested = !reduced.matches;
  let inView = false;

  function seek(s) {
    position = Math.min(duration, Math.max(0, s));
    const index = Math.min(stages.length - 1, Math.floor(position / seconds));
    if (active !== index) {
      active = index;
      tabs.forEach((tab,i) => {
        tab.setAttribute('aria-pressed', i === active);
        frames[i].style.display = i === active ? '' : 'none';
        descriptions[i].style.visibility = i === active ? 'visible' : 'hidden';
      });
      find('.fd-title h3').textContent = stages[index].title;
      find('.fd-title span').textContent = two(index+1) + ' / ' + two(stages.length);
      scene.setAttribute('aria-label', stages[index].alt);
    }
    draw(index, position / seconds - index);
    slider.value = position;
    slider.style.setProperty('--elapsed', position / duration * 100 + '%');
    const elapsed = Math.floor(position);
    if (elapsed !== Number(clock.dataset.seconds)) {
      clock.dataset.seconds = elapsed;
      clock.textContent = '0:' + two(elapsed) + ' / 0:' + duration;
      slider.setAttribute('aria-valuetext', stages[index].name + ', ' + elapsed + ' of ' + duration + ' seconds');
    }
  }

  function tick(now) {
    if (lastTime != null) seek(position + (now - lastTime) / 1000);
    lastTime = now;
    if (position < duration) frame = requestAnimationFrame(tick);
    else setPlayback(false);
  }
  function setPlayback(shouldPlay) {
    requested = shouldPlay;
    cancelAnimationFrame(frame);
    lastTime = undefined;
    const playing = requested && inView && !document.hidden;
    const action = playing ? 'Pause' : (position === duration ? 'Replay' : 'Play');
    play.title = action + ' animation';
    play.setAttribute('aria-label',play.title);
    root.dataset.playing = String(playing);
    if (playing) frame = requestAnimationFrame(tick);
  }

  play.onclick = () => {
    if (position === duration) seek(0);
    setPlayback(root.dataset.playing !== 'true');
  };
  find('[data-restart]').onclick = () => { seek(0); setPlayback(true); };
  slider.oninput = () => { seek(slider.valueAsNumber); setPlayback(false); };
  tabs.forEach((button, i) => {
    button.onclick = () => { seek((i + .72) * seconds); setPlayback(false); };
    button.onkeydown = event => {
      if (!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(event.key)) return;
      event.preventDefault();
      const dir = ['ArrowRight','ArrowDown'].includes(event.key) ? 1 : -1;
      const next = tabs[(i + dir + tabs.length) % tabs.length];
      next.focus({preventScroll:true});
      next.click();
    };
  });
  document.addEventListener('visibilitychange', () => setPlayback(requested));
  reduced.addEventListener('change', () => { if (reduced.matches) setPlayback(false); });
  const familyButtons = all('[data-family]');
  function chooseFamily(id) {
    family = id;
    const config = families[id];
    familyButtons.forEach(button => button.setAttribute('aria-pressed',button.dataset.family === id));
    find('.fd-family span').textContent = config.order;
    find('.fd-model').textContent = config.example;
    find('.fd-mask-note').hidden = id !== 'titok';
    all('.fd-image image').forEach(img => {
      const file = './media/pairs/' + config.figureKey + '-' + img.dataset.topic + '-fd.jpg';
      img.setAttribute('href', window.assetURL(file));
    });
    find('.fd-order').textContent = config.heading;
    find('.fd-history').textContent = config.history;
    const copy = [config.rollout,config.replay + ' The straight-through estimator decodes hard tokens and sends gradients through soft probabilities.'];
    copy.forEach((text,i) => {
      stages[i].alt = text;
      tabs[i].querySelector('.fd-copy').textContent = descriptions[i].textContent = text;
    });
    // Changing family preserves the selected stage, scrub position and playback state.
    active = -1;
    seek(position);
  }
  familyButtons.forEach(button => button.onclick = () => chooseFamily(button.dataset.family));
  chooseFamily(family);
  setPlayback(requested);
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= .3;
    setPlayback(requested);
  }, {threshold:[0,.3]});
  observer.observe(find('.fd-card'));
})();
