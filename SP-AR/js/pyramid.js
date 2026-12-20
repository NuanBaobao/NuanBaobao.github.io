"use strict";
(() => {
  const canvas = $("#pyramid");
  const ctx = canvas.getContext("2d");
  const buttons = all(".chapters button");
  const cycle = $("#cycle");
  const colors = ["#5ce8c1", "#64baff", "#b69bff", "#ffb964"];
  const {grids, stage_lengths: counts} = pyramidExamples[0];
  const sizes = [190, 248, 311, 380];
  const regionalMs = 2150, tokenMs = 300;
  const duration = [1500, tokenMs*counts[0]+1450, regionalMs*(grids.length-1)];
  let step = 0, elapsed = 0, playing = !reduced.matches, visible = false;
  let angle = 0, target = 0, raf, previous = 0;
  const matrix = $("#level-matrix");
  const dialog = $("#decode-viewer"), strip = $("#decode-strip");
  const stacked = matchMedia("(max-width: 650px)");
  const labels = grids.map(grid => grid === 1 ? "Global" : grid+" × "+grid);
  const source = (sample, level) => "./media/pyramid/"+sample.id+"-"+level+".png";

  function pause() {
    playing = false;
    run();
  }

  // Use the same four cumulative decodes for the matrix and the enlarged view.
  function openDecode(sample, level) {
    pause();
    $("#decode-model").textContent = model(sample)+" · CFG "+sample.cfg;
    $("#decode-title").textContent = sample.name;
    strip.replaceChildren();
    labels.forEach((label, i) => {
      const select = document.createElement("button");
      select.style.setProperty("--c", colors[i]);
      select.innerHTML = '<img src="'+source(sample,i)+'" alt="">'+label;
      select.onclick = () => {
        const large = $("#decode-large");
        large.src = source(sample,i);
        large.alt = sample.name+" · "+label;
        [...strip.children].forEach(b => b.setAttribute("aria-pressed", b === select));
      };
      strip.append(select);
    });
    strip.children[level].click();
    dialog.showModal();
    strip.children[level].focus({preventScroll:true});
  }
  arrowKeys(strip);

  const rows = labels.map((label, level) => {
    const row = document.createElement("div");
    row.className = "decode-row";
    row.style.setProperty("--c", colors[level]);
    const select = document.createElement("button");
    select.className = "level-select";
    select.textContent = label;
    select.setAttribute("aria-label", "Show decodes through "+label);
    select.onclick = () => selectLevel(level);
    row.append(select);
    for (const sample of pyramidExamples) {
      const tile = document.createElement("button");
      tile.className = "decode-tile";
      tile.setAttribute("aria-label", "Enlarge "+sample.name+" · "+label+" · "+model(sample));
      tile.innerHTML = '<img data-src="'+source(sample,level)+'" width="256" height="256" alt="">';
      imageLoader.observe(tile.querySelector("img"));
      tile.onclick = () => openDecode(sample, level);
      row.append(tile);
    }
    matrix.append(row);
    return row;
  });

  // A regional plane completes in one round. The global plane needs every token.
  let lastStage, lastReady;
  function syncDecodes(stage, ready) {
    if (stage === lastStage && ready === lastReady) return;
    lastStage = stage;
    lastReady = ready;
    rows.forEach((row, i) => {
      const pending = stage >= 0 && (i > stage || (i === stage && !ready));
      row.classList.toggle("pending", pending);
      row.classList.toggle("past", i < stage);
      row.classList.toggle("active", i === stage);
      row.firstElementChild.setAttribute("aria-pressed", i === stage);
      row.querySelectorAll(".decode-tile").forEach(tile => tile.disabled = pending);
    });
    $("#phase").textContent = stage < 0 ? "Spatial pyramid" :
      stage === 0 ? (ready ? "Global complete" : "One token at a time") : "Parallel · "+labels[stage];
    $(".timer i").style.backgroundColor = colors[stage] || colors[0];
  }

  const ease = n => {
    n = Math.min(1, Math.max(0,n));
    return n*n*(3-2*n);
  };
  const alpha = (hex, a) => hex + Math.round(255*a).toString(16).padStart(2,"0");
  function stroke(points, color, width = 1, fill) {
    ctx.beginPath();
    points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function light(x,y,r,c) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(x,y,r,r*.78,0,0,Math.PI*2);
    ctx.fill();
  }
  function paint() {
    const progress = elapsed / duration[step];
    const phase = [0,1,2.4][step] + progress * [1,1.4,1.5][step];
    const yaw = .77 + Math.sin(phase*1.61) * .12 + angle;
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const stage = step === 0 ? -1 : step === 1 ? 0 : 1+Math.floor(elapsed/regionalMs);
    const units = elapsed/(step === 1 ? tokenMs : regionalMs);
    const revealed = Math.min(counts[0], 1+Math.floor(units));
    const pulse = stage === 0 && revealed === counts[0] ? 0 : Math.pow(1-units%1,3);
    syncDecodes(stage, stage !== 0 || revealed === counts[0]);
    const sequence = [], flying = [];
    const pitch=534/counts.reduce((a,b)=>a+b,0);
    const folding=step===0 && (playing || elapsed>0) && !reduced.matches;
    ctx.clearRect(0,0,720,704);
    for(let i=0;i<32;i++)for(let j=0;j<32;j++){
      ctx.fillStyle="#67b2ed20";
      ctx.fillRect(24+i*20,20+j*20,1.5,1.5);
    }
    const planes = sizes.map((width,l)=>{
      const y0=80+l*160;
      const project=(x,y)=>[288+width*(x*cs-y*sn),y0+.256*width*(x*sn+y*cs)];
      const points=[project(-.5,-.5),project(.5,-.5),project(.5,.5),project(-.5,.5)];
      return {points,project};
    });
    ctx.setLineDash([4,6]);
    for (const side of [1,3]) stroke(planes.map(p=>p.points[side]), "#a7c8ec66");
    ctx.setLineDash([]);
    for(let l=3;l>=0;l--){
      const {points,project}=planes[l];
      const color=colors[l], grid=grids[l], active=stage===l;
      const n=counts[l]/(grid*grid), cols=n>=8?4:2, rows=n/cols;
      const opacity = stage<0 || active ? 1 : l<stage ? .58 : .26;
      const offset=counts.slice(0,l).reduce((sum,v)=>sum+v,0);
      const bottom=[points[1],points[2],points[3]];
      ctx.globalAlpha = opacity;
      stroke([...bottom,...bottom.slice().reverse().map(([x,y])=>[x,y+6])],alpha(color,.65),1,alpha(color,.32));
      stroke(points,"transparent",0,"#091622");
      stroke(points,color,1.65,alpha(color,active?.15+.09*pulse:.11));
      for(let i=1;i<grid;i++){
        const k=i/grid-.5;
        stroke([project(k,-.5),project(k,.5)],alpha(color,.7),1.3);
        stroke([project(-.5,k),project(.5,k)],alpha(color,.7),1.3);
      }
      for(let k=0;k<counts[l];k++){
        const group=Math.floor(k/n), parent=Math.floor(group/4);
        const column=grid===1 ? 0 : 2*(parent%(grid/2))+group%2;
        const row=grid===1 ? 0 : 2*Math.floor(parent/(grid/2))+Math.floor(group%4/2);
        const cell=row*grid+column;
        const x=(cell%grid+.5+.78*((k%cols+.5)/cols-.5))/grid-.5;
        const y=(Math.floor(cell/grid)+.5+.78*((Math.floor(k%n/cols)+.5)/rows-.5))/grid-.5;
        const [px,py]=project(x,y);
        const on=stage<0||l<stage||active&&(l!==0||k<revealed);
        const current=active&&(l>0||k===revealed-1);
        const r=[5.5,4.55,3.5,2.8][l]*(current?1+.34*pulse:1);
        if(on)light(px,py,r*(current?2.25:1.7),alpha(color,current?.25:.15));
        light(px,py,r,on?color:"#526279");
        if(folding){
          const u=ease((progress-.4-l*.081-.065*k/counts[l])/.25);
          if(u>0 && u<1){
            const tx=12+l*6+(offset+k)*pitch;
            flying.push([px+(tx-px)*u,py+(671-py)*u,r*(1-.6*u),color]);
          }
        }
      }
      const filled=folding ? Math.floor(counts[l]*ease((progress-.65-.081*l)/.065)) : counts[l];
      sequence[l]=active&&l===0?revealed:stage<0||l<=stage?filled:0;
      ctx.globalAlpha=1;
      const [px,py]=points[1];
      const center=80+l*160;
      stroke([[px+5,py],[px+18,center],[577,center]],alpha(color,.55*opacity));
      if (stacked.matches) {
        ctx.fillStyle=alpha(color,Math.max(.6,opacity));
        ctx.font="500 23px Plex, monospace";
        ctx.fillText(labels[l].toUpperCase(),592,center+7);
      }
    }
    // The strip follows the same level order as the one-dimensional representation.
    for (const particle of flying) light(...particle);
    let x=12;
    for(const [l,n] of counts.entries()){
      for(let k=0;k<n;k++){
        ctx.fillStyle=k<sequence[l]?colors[l]:"#344456";
        ctx.fillRect(x,663,pitch*.68,k<sequence[l]?17:11);
        x+=pitch;
      }
      x+=6;
    }
    $(".timer i").style.transform="scaleX("+progress+")";
  }
  function update() {
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", step === i));
    cycle.innerHTML = icon(playing ? "pause" : "play");
    cycle.setAttribute("aria-label", (playing ? "Pause" : "Play")+" walkthrough");
    paint();
  }
  function frame(now) {
    if (!visible || !playing) return;
    if (now-previous >= 32) {
      elapsed += previous ? Math.min(100,now-previous) : 0;
      previous = now;
      angle += (target-angle)*.09;
      if (elapsed >= duration[step]) {
        elapsed = 0;
        step = (step+1) % duration.length;
        if (step === 0 && reduced.matches) playing = false;
        update();
        if (!playing) return;
      } else {
        paint();
      }
    }
    raf = requestAnimationFrame(frame);
  }
  function run() {
    cancelAnimationFrame(raf);
    previous = 0;
    update();
    if (visible && playing) raf = requestAnimationFrame(frame);
  }
  function resize() {
    const ratio = Math.max(1,Math.min(2,canvas.clientWidth/720*devicePixelRatio));
    canvas.width = Math.round(720*ratio);
    canvas.height = Math.round(704*ratio);
    ctx.scale(ratio,ratio);
    paint();
  }
  function selectLevel(level) {
    playing = false;
    step = level === 0 ? 1 : 2;
    elapsed = level === 0 ? duration[1]-1200 : (level-1)*regionalMs + 300;
    run();
  }
  canvas.onclick = e => {
    const level = Math.floor(e.offsetY/canvas.clientHeight*704/160);
    if (level < rows.length) selectLevel(level);
  };
  canvas.onpointermove = e => {
    if (!reduced.matches) target = (e.offsetX/canvas.clientWidth-.5)*.52;
  };
  canvas.onpointerleave = () => target = 0;
  buttons.forEach((button,i) => button.onclick = () => {
    if (!playing && i > 0) {
      selectLevel(i-1);
      return;
    }
    step = i;
    elapsed = 0;
    run();
  });
  arrowKeys($(".chapters"));
  cycle.onclick = () => {
    playing = !playing;
    run();
  };
  // Keep the next round from disabling a preview while it has keyboard focus.
  matrix.addEventListener("focusin", e => {
    if (playing && e.target.matches(".decode-tile:focus-visible")) pause();
  });
  reduced.addEventListener("change", pause);
  new ResizeObserver(resize).observe(canvas);
  observePlayback($(".scene"), inView => {
    visible = inView;
    run();
  });
  document.fonts.ready.then(resize);
  resize();
  update();
})();
