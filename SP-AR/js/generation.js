"use strict";
(() => {
  const tabs = $("#trace-subjects"), rail = $("#trace-rail"), play = $("#trace-play");
  const canvas = $("#codes"), ctx = canvas.getContext("2d");
  const image = $("#trace-image"), caption = $("#trace-caption"), expand = $("#trace-expand");
  const prefixes = $("#prefixes");
  let subject = 0, round = -1, rounds = [], frames = [];
  let timer, playing = !reduced.matches, visible = false;

  function currentRound() {
    // Show the complete global grid before the first round.
    if (round < 0) return {level: 0, end: samplingRuns[subject].trace.stage_lengths[0], complete: false};
    return rounds[round];
  }

  function draw() {
    const {trace}=samplingRuns[subject];
    const {level, end}=currentRound();
    const grid=trace.grids[level];
    const length=trace.stage_lengths[level];
    const c=levelColors[level];
    const dpr=Math.max(1,Math.min(2,devicePixelRatio*canvas.clientWidth/560));
    canvas.width=Math.round(560*dpr);
    canvas.height=Math.round(190*dpr);
    ctx.scale(dpr,dpr);
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    if(level===0) {
      // These are codebook IDs in causal order, not 4 × 4 image regions.
      const cols=4, w=560/cols, h=190/Math.ceil(length/cols);
      ctx.font="500 21px Plex,monospace";
      for(let i=0;i<length;i++){
        const x=(i%cols)*w,y=Math.floor(i/cols)*h;
        ctx.fillStyle=i===end-1?c:i<end?c+"26":"#182331";
        ctx.beginPath();
        ctx.roundRect(x+2,y+2,w-5,h-5,5);
        ctx.fill();
        ctx.fillStyle=i===end-1?"#061713":i<end?c:"#64798c";
        ctx.fillText(i<end?trace.codes[i]:"·",x+w/2,y+h/2);
      }
      canvas.setAttribute("aria-label","Sampled codebook IDs in order: "+trace.codes.slice(0,end).join(", "));
    } else {
      // Map cells back to the parent-major order used by the spatial mask.
      const start=end-length;
      const perCell=length/(grid*grid), w=180/grid;
      const cols=perCell>=8?4:Math.min(2,perCell), rows=perCell/cols;
      for(let y=0;y<grid;y++)for(let x=0;x<grid;x++){
        const parent=Math.floor(y/2)*(grid/2)+Math.floor(x/2);
        const cell=parent*4+2*(y%2)+x%2;
        const px=4+x*w,py=5+y*w;
        ctx.fillStyle=c+"17";
        ctx.strokeStyle=c+"a0";
        ctx.fillRect(px+1,py+1,w-2,w-2);
        ctx.strokeRect(px+1,py+1,w-2,w-2);
        for(let k=0;k<perCell;k++){
          const id=trace.codes[start+cell*perCell+k];
          const dx=px+w*((k%cols+.5)/cols),dy=py+w*((Math.floor(k/cols)+.5)/rows);
          ctx.fillStyle=c;
          ctx.beginPath();
          ctx.arc(dx,dy,Math.max(2,w/cols*.21),0,Math.PI*2);
          ctx.fill();
          // A small cross highlights a repeated index within this cell.
          if(k>0 && id===trace.codes[start+cell*perCell+k-1]){
            ctx.fillStyle="#0c1821";
            ctx.fillRect(dx-1,dy-1,2,2);
          }
        }
      }
      ctx.textAlign="left";
      ctx.font="500 14px Plex, monospace";
      ctx.fillStyle="#abc0d3";
      ctx.fillText("SAMPLED IDS  /  EXCERPT",224,24);
      ctx.font="500 19px Plex, monospace";
      ctx.fillStyle=c;
      trace.codes.slice(start,start+16).forEach((id,i)=>ctx.fillText(id,224+i%4*84,60+Math.floor(i/4)*35));
      canvas.setAttribute("aria-label","Regional cells predicted together. First codebook IDs: "+trace.codes.slice(start,start+16).join(", "));
    }
  }

  function showFrame() {
    const {level, complete} = currentRound();
    // The first prefix exists only after the last sequential global token.
    const frame = complete ? frames[level] : frames.at(-1);
    if (image.getAttribute("src") !== frame.src) {
      image.src = frame.src;
      caption.textContent = frame.label;
    }
    image.alt = samplingRuns[subject].name + " · " + frame.label;
    expand.setAttribute("aria-label", "Inspect " + image.alt);
    [...prefixes.children].forEach((button, i) => {
      button.setAttribute("aria-current", complete && i === level);
    });
  }

  function paint() {
    const {level}=currentRound();
    showFrame();
    const final=round===rounds.length-1;
    $(".track").style.setProperty("--stage",levelColors[level]);
    $("#trace-status").textContent=level===0?"Global  /  Sequential":"Regional  /  Parallel";
    $("#trace-heading").textContent=level===0?"One token at a time":final?"The finest details":"One level at a time";
    $("#trace-description").textContent=level===0
      ?"Each number is a codebook ID. The generator reads the preceding IDs before sampling the next one."
      :final?"All regions in the finest grid are predicted together. The decoder now turns the full sequence into the image."
      :"All regions in the highlighted level share the same coarser context. Their tokens are sampled together.";
    [...rail.children].forEach((button,i)=>{
      button.classList.toggle("filled",i<=level);
      button.setAttribute("aria-pressed",level===i);
    });
    $("#trace-prev").disabled=round<0;
    $("#trace-next").disabled=final;
    const state=playing?"pause":final?"replay":"play";
    play.innerHTML=icon(state)+({pause:"Pause",play:"Play sampling",replay:"Replay"})[state];
    draw();
  }

  function schedule(){
    clearTimeout(timer);
    paint();
    if(!playing||!visible)return;
    previews();
    const final = round === rounds.length - 1;
    // Leave the selected image on screen briefly before sampling or looping.
    const delay = round < 0 ? 1200 : final ? 3500 : rounds[round].complete ? 1850 : 360;
    timer = setTimeout(() => {
      round = final ? 0 : round + 1;
      if (reduced.matches && round === rounds.length - 1) playing = false;
      schedule();
    }, delay);
  }
  function jump(index){
    playing=false;
    round=index;
    schedule();
  }
  function previews() {
    // Loading these thumbnails ahead of playback also warms the main image cache.
    if (prefixes.childElementCount) return;
    for (const [level, {src, label, index}] of frames.entries()) {
      const button = document.createElement("button");
      button.style.setProperty("--stage-color", levelColors[level]);
      button.innerHTML = '<img width="256" height="256" alt="" src="'+src+'">'+label;
      button.onclick = () => {
        jump(index);
        openFigure(src, samplingRuns[subject].name + " · " + label);
      };
      prefixes.append(button);
    }
    showFrame();
  }
  function choose(i){
    const s=samplingRuns[i];
    subject=i;
    [...tabs.children].forEach((tab,n)=>tab.setAttribute("aria-pressed",i===n));
    $("#trace-name").textContent=s.name;
    $("#trace-count").textContent=(i+1)+" / "+samplingRuns.length;
    $("#trace-model").textContent=model(s)+" / CFG "+s.cfg;
    rounds=[];
    frames=[];
    prefixes.replaceChildren();
    rail.replaceChildren();
    let end=0;
    s.trace.stage_lengths.forEach((count,level)=>{
      const button=document.createElement("button");
      button.setAttribute("aria-label",level?"Regional level "+level:"Global tokens");
      button.textContent = level ? "Level " + level : "Global";
      button.style.setProperty("--stage-color",levelColors[level]);
      const final = level === s.trace.stage_lengths.length - 1;
      const num=level===0?count:1;
      for(let n=0;n<num;n++){
        end+=count/num;
        rounds.push({level, end, complete: n === num-1});
      }
      const index=rounds.length-1;
      frames.push({
        index,
        src: final ? imageURL(s) : "./media/diagnostics/"+s.id+"-"+level+".png",
        label: final ? "Final output" : level === 0 ? "Global only" : "Through level "+level,
      });
      button.onclick=()=>jump(index);
      rail.append(button);
    });
    round = -1;
    if (reduced.matches) playing = false;
    schedule();
    if ($("#diagnostics").open) previews();
  }
  samplingRuns.forEach((s,i)=>{
    const tab=document.createElement("button");
    tab.title=s.name;
    tab.setAttribute("aria-label",s.name+" · "+model(s));
    tab.innerHTML='<img width="60" height="60" loading="lazy" alt="" src="'+thumbnailURL(s)+'">';
    tab.onclick=()=>choose(i);
    tabs.append(tab);
  });
  arrowKeys(tabs);
  arrowKeys(rail);
  expand.onclick = () => {
    jump(round);
    if (image.getAttribute("src") === imageURL(samplingRuns[subject])) inspect(samplingRuns, subject);
    else openFigure(image.src, image.alt);
  };
  $("#diagnostics").ontoggle = event => {
    if (event.target.open) previews();
  };
  $("#trace-prev").onclick=()=>jump(round-1);
  $("#trace-next").onclick=()=>jump(round+1);
  play.onclick=()=>{
    playing=!playing;
    if (playing && (round<0 || round===rounds.length-1)) round=0;
    schedule();
  };
  choose(0);
  new ResizeObserver(draw).observe(canvas);
  document.fonts.ready.then(draw);
  reduced.addEventListener("change",()=>jump(round));
  observePlayback($(".experiment"), inView => {
    visible = inView;
    schedule();
  });
})();
