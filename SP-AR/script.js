"use strict";
// The data file and the samples ship with the page. No request goes to a model service.
const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const levelColors = ["#a7df94", "#e996d4", "#febd9a", "#a1c8e7", "#beabff"];
const imageURL = sample => "./media/samples/" + sample.id + ".png";
const thumbnailURL = sample => "./media/thumbs/" + sample.id + ".webp";
const shape = sample => sample.image_size + " × " + sample.image_size;
const model = sample => sample.model.replace("SPAR", "SP-AR");
const icon = id => '<svg aria-hidden="true" class="icon"><use href="#i-' + id + '"/></svg>';
const cyclic = (index, length) => (index + length) % length;

// Keep full-resolution images out of the initial request until their rows approach.
const imageLoader = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting) continue;
    target.src = target.dataset.src;
    imageLoader.unobserve(target);
  }
}, {rootMargin: "160px 0px"});

function arrowKeys(container) {
  container.addEventListener("keydown", e => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    const options = [...container.querySelectorAll("button")];
    const index = options.indexOf(e.target);
    if (index < 0) return;
    e.preventDefault();
    const next = e.key === "Home" ? 0 : e.key === "End" ? -1 : index + (e.key === "ArrowRight" ? 1 : -1);
    const target = options[cyclic(next, options.length)];
    target.focus({preventScroll:true});
    target.click();
  });
}

// Keep the user's play/pause choice when the demo or tab is out of view.
function observePlayback(element, update) {
  let inView = false;
  const sync = () => update(inView && !document.hidden);
  new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= .25;
    sync();
  }, {threshold: .25}).observe(element);
  document.addEventListener("visibilitychange", sync);
}

function setupNav() {
  const header = $("#header");
  const links = all("#nav-links a");
  const sections = links.map(a => $(a.hash));
  const menu = $(".menu");
  function toggle(open) {
    header.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", open);
    if (open) links[0].focus();
  }
  menu.onclick = () => toggle(!header.classList.contains("open"));
  document.addEventListener("focusin", e => {
    if (header.classList.contains("open") && !e.target.closest("#nav-links, .menu")) toggle(false);
  });
  document.addEventListener("click", e => {
    if (!menu.contains(e.target)) toggle(false);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && header.classList.contains("open")) {
      toggle(false);
      menu.focus();
    }
  });
  function update() {
    header.classList.toggle("scrolled", scrollY > 25);
    const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 5;
    const current = end ? links.length - 1 : sections.filter(s => s.getBoundingClientRect().top < innerHeight * .36).length - 1;
    links.forEach((a,i) => {
      if (i === current) a.setAttribute("aria-current","location");
      else a.removeAttribute("aria-current");
    });
  }
  update();
  addEventListener("scroll", update, {passive:true});
  addEventListener("resize", update);
  if (location.hash) {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.tagName === "DETAILS") target.open = true;
  }
}

function setupThroughput() {
  const speeds = all(".bars tbody td:nth-child(2)");
  const peak = Math.max(...speeds.map(cell => Number(cell.textContent)));
  for (const cell of speeds) {
    const bar = document.createElement("span");
    bar.className = "bar";
    bar.style.setProperty("--amount", 100 * Number(cell.textContent) / peak + "%");
    cell.prepend(bar);
  }

  const more = $("#speed-more");
  const extra = $("#speed-extra");
  more.onclick = () => {
    extra.hidden = !extra.hidden;
    more.setAttribute("aria-expanded", !extra.hidden);
    more.querySelector("span").textContent = extra.hidden ? "Show all 18 methods" : "Show top 7 only";
    if (extra.hidden) $("#throughput").scrollIntoView({block:"nearest"});
  };
  const reveal = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("seen");
      reveal.disconnect();
    }
  });
  reveal.observe($(".bars"));
}

// Topographic lines recall the contours of the volcano.
function contours(){
  let lines = "";
  for(let i=0;i<28;i++) {
    const d=i*13;
    lines+='<path d="M '+(44+d)+' -50 C '+(-130+d)+' 140 '+(290+d)+' 120 '+(138+d)+' 372 S '+(110+d)+' 694 '+(-42+d*2)+' 877"/>';
  }
  $(".contours").innerHTML=lines;
}

async function copyText(button) {
  const code = button.parentElement.querySelector("code");
  try {
    await navigator.clipboard.writeText(code.textContent);
    button.textContent="Copied";
  } catch {
    const range=document.createRange();
    range.selectNodeContents(code);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    button.textContent="Selected";
  }
  setTimeout(()=>button.innerHTML=icon("copy")+"Copy",1500);
}

function setupViewer() {
  document.addEventListener("click", e=>{
    const copy=e.target.closest(".copy");
    if(copy) copyText(copy);
  });
  all("dialog").forEach(modal=>{
    modal.querySelector(".dismiss").onclick=()=>modal.close();
    modal.addEventListener("click", e=>{
      if(e.target === modal) modal.close();
    });
  });
  const modal = $("#figure");
  const wrap = modal.querySelector("div");
  wrap.querySelector("button").onclick=()=>wrap.classList.toggle("zoom");
  all("[data-figure]").forEach(button=>{
    button.onclick=()=>openFigure(button.querySelector("img").src,button.dataset.figure);
  });
  window.openFigure=(source,label)=>{
    const image = wrap.querySelector("img");
    image.src=source;
    image.alt=label;
    wrap.classList.remove("zoom");
    modal.showModal();
    wrap.scrollTo(0,0);
  };
}

function setupVideo() {
  const modal = $("#video");
  const player = modal.querySelector("video");
  const film = $(".film");
  const play = $("#film-play"), seek = $("#film-seek");
  const sound = $("#film-sound"), volume = $("#film-volume");
  const full = $("#film-full");
  const stamp = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");

  // Keep controls below the image so paused frames still show the English captions.
  function toggle() {
    if (player.paused) player.play().catch(() => {
      if (player.error) player.controls = true;
    });
    else player.pause();
  }
  play.onclick = player.onclick = toggle;
  player.onplay = player.onpause = () => {
    play.innerHTML = icon(player.paused ? "play" : "pause");
    play.setAttribute("aria-label", player.paused ? "Play" : "Pause");
  };
  player.onloadedmetadata = () => { seek.max = player.duration; };
  player.ontimeupdate = () => {
    seek.value = player.currentTime;
    seek.setAttribute("aria-valuetext", stamp(player.currentTime));
    $("#film-time").textContent = stamp(player.currentTime) + " / " + stamp(seek.max);
  };
  seek.oninput = () => { player.currentTime = seek.valueAsNumber; };
  volume.oninput = () => {
    player.volume = volume.valueAsNumber;
    player.muted = false;
  };
  sound.onclick = () => {
    const silent = player.muted || !player.volume;
    if (!player.volume) player.volume = 1;
    player.muted = !silent;
  };
  player.onvolumechange = () => {
    const silent = player.muted || !player.volume;
    volume.value = player.muted ? 0 : player.volume;
    sound.innerHTML = icon(silent ? "muted" : "volume");
    sound.setAttribute("aria-label", silent ? "Unmute" : "Mute");
  };
  if (document.fullscreenEnabled) {
    full.onclick = () => document.fullscreenElement ? document.exitFullscreen() : film.requestFullscreen();
    document.addEventListener("fullscreenchange", () => {
      full.setAttribute("aria-label", document.fullscreenElement ? "Exit fullscreen" : "Enter fullscreen");
    });
  } else if (player.webkitEnterFullscreen) {
    full.onclick = () => player.webkitEnterFullscreen();
  } else full.hidden = true;

  function sync() {
    if (location.hash !== "#video") {
      modal.close();
      return;
    }
    if (!player.src) player.src = player.dataset.src;
    modal.showModal();
  }

  $("#watch-video").onclick = e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    history.pushState({fromHero:true}, "", "#video");
    sync();
    toggle();
  };
  modal.onclose = () => {
    player.pause();
    if (location.hash !== "#video") return;
    if (history.state?.fromHero) history.back();
    else history.replaceState(null, "", location.href.split("#")[0]);
  };
  addEventListener("hashchange", sync);
  sync();
}

function inspect(set, index) {
  const modal = $("#viewer");
  const img = $("#inspection-image");
  const cmd = s => {
    const size=s.model==="SPAR-L-256"?"xlarge":"base";
    return 'ckpt=checkpoints/'+s.model+'\n'+
      'GPU_IDS=0 SEED='+s.seed+' AR_SIZE='+size+' BATCH_SIZE='+s.batch_size+' \\\n'+
      '  EXPERIMENT_CONFIG=configs/experiments/'+s.model+'.yaml \\\n'+
      '  TOKENIZER_CKPT="$ckpt" bash runs/ar_gen.sh "$ckpt/generator_ema.safetensors" \\\n'+
      '  --class-id '+s.class_id+' --num-samples '+s.batch_size+' cfg='+s.cfg;
  };
  function show(n) {
    index = cyclic(n,set.length);
    const s=set[index];
    img.src=imageURL(s);
    img.alt=s.name+" generated by "+model(s);
    $("#inspection-title").textContent=s.name;
    $("#download").href=img.src;
    $("#download").download=model(s)+"-"+s.id+".png";
    const rows = [["Model",model(s)],["Resolution",shape(s)],["ImageNet class",s.class_id],["CFG",s.cfg],
      ...(s.ar_aux_sampling_weight!==1?[["AUX weight",s.ar_aux_sampling_weight]]:[]),
      ["Seed",s.seed],["Batch position",(s.index+1)+" / "+s.batch_size]];
    $("#metadata").innerHTML = "<dl>"+rows.map(([k,v])=>"<dt>"+k+"</dt><dd>"+v+"</dd>").join("")+"</dl>"+
      '<details><summary>Sample this class</summary><p>Run in the SP-AR repository. The gallery uses CPU FP32. GPU samples can differ.</p><div class="code"><pre><code></code></pre><button class="copy">'+icon("copy")+'Copy</button></div></details>';
    $("#metadata code").textContent=cmd(s);
    $(".browse span").textContent=(index+1)+" / "+set.length;
    modal.querySelector(".inspection").scrollTop=0;
  }
  $(".browse button").onclick=()=>show(index-1);
  $(".browse button:last-child").onclick=()=>show(index+1);
  modal.onkeydown=e=>{
    if(e.target.closest("pre"))return;
    if (e.key==="ArrowLeft") show(index-1);
    if (e.key==="ArrowRight") show(index+1);
  };
  show(index);
  modal.showModal();
}

function setupHero(){
  const features = ["volcano","fox","macaw","alp","beacon"].map(key=>samples.find(s=>s.id===key));
  let index=0;
  const photo=$("#hero-image");
  const buttons=features.map((s,i)=>{
    const control=document.createElement("button");
    control.setAttribute("aria-label",s.name);
    control.innerHTML='<img width="60" height="60" alt="" src="'+thumbnailURL(s)+'">';
    control.onclick=()=>select(i);
    $("#thumbnails").append(control);
    return control;
  });
  function select(n){
    const next=cyclic(n,features.length);
    const s=features[next];
    if(index!==next && !reduced.matches){
      photo.animate([{opacity:.38},{opacity:1}],{duration:430,easing:"ease-out"});
    }
    index=next;
    photo.src=imageURL(s);
    photo.alt=s.name+" generated by "+model(s);
    $("#feature-title").textContent=s.name;
    $("#feature-model").textContent=model(s).replace(/-\d+$/, "")+"  /  "+shape(s);
    buttons.forEach((b,i)=>b.setAttribute("aria-pressed",i===index));
  }
  select(0);
  arrowKeys($("#thumbnails"));
  $("#feature-prev").onclick=()=>select(index-1);
  $("#feature-next").onclick=()=>select(index+1);
  $("#feature-expand").onclick=()=>inspect(features,index);
}

function setupGallery(){
  const grid=$("#grid"),more=$("#more");
  let limit=12,filtered=samples;
  function draw(){
    grid.querySelectorAll("img").forEach(img => imageLoader.unobserve(img));
    grid.replaceChildren(...filtered.slice(0,limit).map((s,i)=>{
      const button=document.createElement("button");
      button.className="tile";
      button.setAttribute("aria-label","Inspect "+s.name+" · "+model(s));
      button.innerHTML='<img data-src="'+imageURL(s)+'" alt="" width="'+s.image_size+'" height="'+s.image_size+'"><span>'+s.name+icon("expand")+'</span>';
      imageLoader.observe(button.querySelector("img"));
      button.onclick=()=>inspect(filtered,i);
      return button;
    }));
    more.hidden=limit>=filtered.length;
    $("#gallery-count").textContent="Showing "+grid.childElementCount+" of "+filtered.length+" samples";
  }
  more.onclick=()=>{
    const first=limit;
    limit+=12;
    draw();
    grid.children[first]?.focus({preventScroll:true});
  };
  all("#filter button").forEach(button=>{
    button.onclick=()=>{
      all("#filter button").forEach(b=>b.setAttribute("aria-pressed",b===button));
      const key=button.dataset.model;
      filtered=samples.filter(s=>!key||key===s.model);
      limit=12;
      draw();
    };
  });
  draw();
  arrowKeys($("#filter"));
}

setupNav();
contours();
setupViewer();
setupVideo();
setupHero();
setupGallery();
setupThroughput();
