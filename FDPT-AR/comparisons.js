(() => {
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const models = window.configurations;
  const url = window.assetURL;
  const wrap = (i, n) => (i + n) % n;
  const pad = n => String(n).padStart(2, '0');
  const subjects = ['Koalas', 'Balloons', 'Cranes', 'Fountains'];
  const paperSubjects = ['Huskies', 'Architecture', 'Transport'];
  const subjectNames = ['Koala', 'Balloon', 'Crane', 'Fountain'];
  const main = [
    [0, 'llamagen'], [2, 'titok'], [7, 'var'], [4, 'gigatok']
  ];

  // A paper figure has four subjects. Each subject is two rows of three pairs.
  const extra = models.map(([name], model) => Array.from({length:24}, (_, index) => ({
    model, name, figure: 'S' + (model + 1), topic: Math.floor(index/6),
    subject: subjectNames[Math.floor(index/6)], index,
    path: './media/gallery/s' + (model+1) + '/' + pad(index+1)
  })));
  const original = main.flatMap(([model, key]) => paperSubjects.map((_, topic) => ({
    model, name:models[model][0], figure:'3', topic,
    subject:['Husky', 'Architecture', model===7 ? 'Bus' : 'Train'][topic],
    path:'./media/pairs/' + key + '-' + topic
  })));
  function source(sample, side) { return url(sample.path + '-' + side + '.jpg'); }
  function label(sample) {
    return sample.name + ' · ' + sample.subject +
      (sample.figure === '3' ? '' : ' ' + (sample.index%6 + 1));
  }
  function image(sample, side, lazy = true) {
    const img = new Image(256,256);
    img.alt = (side==='base' ? 'Pretrained ' : 'Post-trained ') + label(sample);
    if (lazy) img.loading = 'lazy';
    img.src = source(sample, side);
    return img;
  }
  function listenArrows(container, move) {
    container.addEventListener('keydown', event => {
      if (event.target.matches('select') || event.altKey || event.ctrlKey || event.metaKey) return;
      if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      move(event.key==='ArrowRight' ? 1 : -1);
    });
  }
  function directions(container, move) {
    container.querySelectorAll('[data-delta]').forEach(btn => {
      btn.onclick = () => move(Number(btn.dataset.delta));
    });
    listenArrows(container, move);
  }

  // The viewer moves through the current selection without changing the gallery behind it.
  const dialog = $('#viewer');
  const body = $('#viewer-body');
  const title = $('#viewer-title');
  const controls = $('#viewer .controls');
  let selection = [], position = 0;
  function inspect(samples, at) {
    selection = samples;
    position = wrap(at, samples.length);
    const sample = selection[position];
    dialog.classList.remove('figure-mode');
    controls.hidden = false;
    title.textContent = label(sample);
    const panels = ['base','fd'].map((side,i) => {
      const span = document.createElement('span');
      const tag = document.createElement('b');
      const sideName = i === 0 ? 'Pretrained' : 'FDPT-AR';
      tag.textContent = sideName;
      const download = document.createElement('a');
      download.href = source(sample, side);
      // Chromium treats adjacent file: resources as distinct origins. A local
      // source checkout opens the unmodified JPEG in its own tab for saving.
      if (download.protocol === 'file:') {
        download.target = '_blank';
        download.rel = 'noopener';
        download.title = 'Open original ' + sideName + ' JPEG';
        download.innerHTML = '<svg class="out"><use href="#up-right"/></svg>';
      } else {
        download.download = sample.name + '-' + sample.figure + '-' + sample.path.split('/').pop() + '-' + side + '.jpg';
        download.title = 'Download ' + sideName + ' JPEG';
        download.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>';
      }
      download.setAttribute('aria-label', download.title);
      tag.append(download);
      span.append(tag, image(sample, side, false));
      return span;
    });
    body.replaceChildren(...panels);
    $('#count').textContent = 'Fig. ' + sample.figure + ' · ' + (position+1) + ' / ' + selection.length;
    if (!dialog.open) dialog.showModal();
  }
  function moveViewer(delta) {
    if (!controls.hidden) inspect(selection, position + delta);
  }
  directions(dialog, moveViewer);
  let touch;
  body.addEventListener('touchstart', e => { touch = e.touches.length === 1 ? e.touches[0] : null; }, {passive:true});
  body.addEventListener('touchend', e => {
    if (!touch || e.touches.length) return;
    const dx = touch.clientX - e.changedTouches[0].clientX;
    const dy = touch.clientY - e.changedTouches[0].clientY;
    if (Math.abs(dx)>50 && Math.abs(dx)>2*Math.abs(dy)) moveViewer(Math.sign(dx));
    touch = null;
  }, {passive:true});
  $('#dismiss').onclick = () => dialog.close();
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const {top,right,bottom,left} = dialog.getBoundingClientRect();
    if (event.clientX<left || event.clientX>right || event.clientY<top || event.clientY>bottom) dialog.close();
  };
  $$('[data-figure]').forEach(btn => btn.onclick = () => {
    const type = btn.dataset.figure;
    const img = new Image();
    img.dataset.kind = type;
    img.src = url('./media/' + type + '.png');
    img.alt = type === 'framework'
      ? 'Detached rollout tokens enter a differentiable replay pass. Image features supply the gradient through a frozen decoder and codebook.'
      : 'Token cross-entropy uses real prefixes. Fréchet post-training uses model-generated contexts.';
    title.textContent = type === 'framework' ? 'Figure 2 · FDPT-AR framework' : 'Figure 1 · Training objectives';
    dialog.classList.add('figure-mode');
    controls.hidden = true;
    body.replaceChildren(img);
    dialog.showModal();
  });

  // Keep the compact three-thumbnail layout in the hero. All examples are in the gallery.
  const featured = models.flatMap((_, i) => {
    const mainRow = original.filter(sample => sample.model===i);
    return mainRow.length ? mainRow : [extra[i][2], extra[i][7], extra[i][20]];
  });
  const modelPicker = $('#model');
  modelPicker.replaceChildren(...models.map(([name],i) => new Option(name, String(i))));
  let current;
  const thumbs = [0,1,2].map(i => {
    const button = document.createElement('button');
    button.onclick = () => feature(modelPicker.selectedIndex * 3 + i);
    $('#thumbs').append(button);
    return button;
  });
  function feature(at) {
    current = wrap(at, featured.length);
    const sample = featured[current];
    modelPicker.selectedIndex = sample.model;
    $('#example').textContent = sample.subject + ' · 256×256';
    $('.pair').setAttribute('aria-label','Enlarge ' + label(sample));
    $$('.pair img').forEach((img,i) => {
      img.src = source(sample, i ? 'fd':'base');
      img.alt = (i ? 'Post-trained ' : 'Pretrained ') + label(sample);
    });
    thumbs.forEach((button,i) => {
      const item = featured[current-current%3+i];
      button.setAttribute('aria-label',item.subject);
      button.setAttribute('aria-pressed',i===current%3);
      const thumb = image(item,'fd',false);
      thumb.alt = '';
      button.replaceChildren(thumb);
    });
  }
  feature(4*3 + 1);
  modelPicker.onchange = () => feature(modelPicker.selectedIndex*3 + current%3);
  $('.pair').onclick = () => inspect(featured, current);
  directions($('.showcase'), delta => {
    feature(current + delta);
    if (thumbs.includes(document.activeElement)) thumbs[current%3].focus();
  });

  const grid = $('#grid');
  const variants = $('#variants');
  const subjectsBar = $('#subjects');
  let view = 'model', model = 3, topic = 1, paperTopic = 0, set = 0;
  function pressed(group, at) {
    Array.from(group.children).forEach((button,i) => button.setAttribute('aria-pressed',i===at));
  }
  function makeButtons(labels, action) {
    return labels.map((name,i) => {
      const button = document.createElement('button');
      button.textContent = name;
      button.onclick = () => action(i);
      return button;
    });
  }
  function setView(next) {
    const wasPaper = view === 'paper';
    view = next;
    $$('#views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view===view));
    if (wasPaper !== (view==='paper') || !subjectsBar.children.length) {
      subjectsBar.replaceChildren(...makeButtons(view==='paper' ? paperSubjects : subjects, i => {
        if (view==='paper') paperTopic=i;
        else topic=i;
        render();
      }));
    }
    render();
  }
  $$('#views button').forEach(b => b.onclick = () => setView(b.dataset.view));
  variants.replaceChildren(...makeButtons(models.map(row => row[0]), i => { model=i; render(); }));
  for (const group of [variants,subjectsBar,$('#views')]) {
    listenArrows(group, delta => {
      const children = [...group.children];
      const button = children[wrap(children.indexOf(document.activeElement)+delta,children.length)];
      button.focus({preventScroll:true});
      button.click();
    });
  }
  directions($('#pair-page'), delta => {set=wrap(set+delta,6); render();});
  // The table and the gallery use exactly the same configuration order.
  $('#benchmark').addEventListener('click', e => {
    const link = e.target.closest('a[data-samples]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
    model = Number(link.dataset.samples);
    setView('model');
  });

  function groupTitle(text) {
    const title = document.createElement('b');
    title.textContent = text;
    return title;
  }
  function createTile(samples, i, side) {
    const btn = document.createElement('button');
    btn.className = 'sample';
    btn.dataset.index = i;
    btn.setAttribute('aria-haspopup','dialog');
    btn.setAttribute('aria-label','Inspect ' + label(samples[i]) + (side==='fd' ? ', post-trained' : ', pretrained'));
    btn.append(image(samples[i],side));
    btn.onclick = () => inspect(samples,i);
    return btn;
  }
  function showSix(samples) {
    const sides = ['base','fd'].map((side,s) => {
      const batch = document.createElement('div');
      batch.className = 'batch';
      batch.append(groupTitle(s ? 'FDPT-AR' : 'Pretrained'));
      samples.forEach((_,i) => batch.append(createTile(samples,i,side)));
      return batch;
    });
    grid.replaceChildren(...sides);
  }
  function showModels(samples) {
    const items = samples.map((sample,i) => {
      const column = document.createElement('button');
      column.className = 'comparison';
      column.setAttribute('aria-haspopup','dialog');
      const name = document.createElement('strong');
      name.textContent = sample.name;
      column.append(name);
      ['base','fd'].forEach((side,s) => {
        const row = document.createElement('span');
        row.append(groupTitle(s ? 'FDPT-AR' : 'Pretrained'),image(sample,side));
        column.append(row);
      });
      column.onclick = () => inspect(samples, i);
      return column;
    });
    grid.replaceChildren(...items);
  }

  function render() {
    variants.hidden = view!=='model';
    $('#pair-page').hidden = view!=='all';
    $('#pair-metrics').hidden = view!=='model';
    pressed(subjectsBar, view==='paper' ? paperTopic : topic);
    pressed(variants, model);
    const context = $('#pair-context');
    const note = $('#gallery-note');
    grid.dataset.view = view;
    if (view==='model') {
      const [name, fid, fd] = models[model];
      const score = pair => pair[0].toFixed(2) + ' → <em>' + pair[1].toFixed(2) + '</em>';
      context.innerHTML = '<strong>' + name + '</strong><span>Fig. S' + (model+1) + ' · ' + subjects[topic] + '</span>';
      $('#pair-metrics').innerHTML = '<span>FID <b>' + score(fid) + '</b></span><span>FD<sub>r6</sub> <b>' + score(fd) + '</b></span>';
      showSix(extra[model].slice(topic*6,topic*6+6));
      note.textContent = 'The scores use 50,000 images per checkpoint. Each view shows six matched pairs.';
    } else if (view==='all') {
      context.innerHTML = '<strong>' + subjects[topic] + '</strong><span>Figures S1–S8</span>';
      $('#set-number').textContent = 'Set ' + (set+1) + ' / 6';
      showModels(extra.map(row => row[topic*6+set]));
      note.textContent = 'Each set uses the same position in each figure. Seeds are matched within each model pair.';
    } else {
      context.innerHTML = '<strong>' + paperSubjects[paperTopic] + '</strong><span>Figure 3 · Main paper</span>';
      showModels(original.filter(sample => sample.topic===paperTopic));
      note.textContent = 'Figure 3 shows three pairs per model.' + (paperTopic === 2 ? ' VAR-d24 shows a bus. The other three show trains.' : '');
    }
  }
  function highlight(target) {
    const button = target.closest('button[data-index]');
    grid.querySelectorAll('.sample').forEach(b => b.classList.toggle('linked',Boolean(button) && b.dataset.index===button.dataset.index));
  }
  grid.addEventListener('pointerover', e => highlight(e.target));
  grid.addEventListener('pointerleave', () => highlight(grid));
  grid.addEventListener('focusin', e => highlight(e.target));
  grid.addEventListener('focusout', () => highlight(grid));
  listenArrows(grid, delta => {
    const items = Array.from(grid.querySelectorAll('button'));
    items[wrap(items.indexOf(document.activeElement)+delta,items.length)].focus();
  });
  $$('a.data-download').forEach(a => { a.href = url(a.getAttribute('href')); });
  setView(view);
})();
