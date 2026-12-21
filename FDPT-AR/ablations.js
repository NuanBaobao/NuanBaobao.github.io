(() => {
  const root = document.getElementById('studies');
  const measures = {
    fid: { label: 'FID', name: 'Fréchet Inception Distance' },
    fd: { label: 'FD<sub>r6</sub>', name: 'Normalized FD across six feature spaces' },
    is: { label: 'IS', name: 'Inception Score', up: true },
    prec: { label: 'Precision', name: 'Precision', up: true, unitInterval: true },
    rec: { label: 'Recall', name: 'Recall', up: true, unitInterval: true },
    time: { label: 's/update', name: 'Mean seconds per training update', digits: 4 },
    memory: { label: 'GiB', name: 'Peak allocated GPU memory in GiB' },
    conv: { label: 'ConvNeXt-v2', name: 'Raw FD in ConvNeXt-v2', paired: true },
    dino: { label: 'DINOv2', name: 'Raw FD in DINOv2', paired: true },
    clip: { label: 'CLIP', name: 'Raw FD in CLIP', paired: true }
  };

  // Columns follow the printed tables, including the reversed FD/FID order in S3.
  const main = ['fd', 'fid', 'is', 'prec', 'rec'];
  const base = ['Pretrained', 16.76, 5.30, 191.24, 0.83, 0.45];
  const llama = 'LlamaGen-B';
  const studies = [
    {
      id: '2', topic: 'Replay context',
      title: 'Which history should the model replay?',
      finding: 'Both generators achieve lower FID when they replay their own samples. Using real prefixes or preceding scales raises FID, especially for VAR-d16.',
      columns: main, groups: [
        [llama, [
          base,
          ['Teacher-forced', 17.07, 14.31, 193.16, 0.84, 0.23],
          ['Model-generated', 12.30, 4.09, 238.78, 0.85, 0.45]
        ]],
        ['VAR-d16', [
          ['Pretrained', 11.16, 3.32, 274.40, 0.84, 0.51],
          ['Teacher-forced', 48.77, 43.07, 58.51, 0.39, 0.52],
          ['Model-generated', 6.08, 3.14, 297.42, 0.80, 0.53]
        ]]
      ]
    },
    {
      id: '3', topic: 'Replay temperature',
      title: 'How sharp should the backward probabilities be?',
      finding: 'Temperature changes the gradients while the sampled tokens stay fixed. At τ = 1.0, FID is lowest and recall matches the baseline. At τ = 10, the six-space score is lowest.',
      columns: main, groups: [[llama, [
        base,
        ['τ = 0.01', 14.91, 5.06, 213.98, 0.86, 0.42],
        ['τ = 0.1', 14.33, 4.44, 221.49, 0.85, 0.43],
        ['τ = 1.0', 12.30, 4.09, 238.78, 0.85, 0.45],
        ['τ = 10', 11.12, 5.08, 236.51, 0.86, 0.41],
        ['τ = 100', 11.38, 4.99, 235.71, 0.86, 0.42]
      ]]]
    },
    {
      id: '4', topic: 'Training features',
      title: 'What changes when we add feature spaces?',
      finding: 'Inception alone gives the lowest FID. Giving Inception, MAE and SigLIP equal weight yields the lowest FD<sub>r6</sub> and highest precision. All three spaces also contribute to FD<sub>r6</sub>.',
      columns: main, groups: [[llama, [
        base,
        ['Inception', 16.97, 3.06, 240.53, 0.78, 0.53],
        ['Inception + MAE', 14.15, 3.20, 239.11, 0.81, 0.45],
        ['Inception + MAE + SigLIP', 12.30, 4.09, 238.78, 0.85, 0.45]
      ]]]
    },
    {
      id: 'S1', topic: 'EMA decay',
      title: 'How much history should the statistics retain?',
      finding: 'Increasing β retains more of the earlier batches. Only β = 0.999 lowers both FID and FD<sub>r6</sub> from the pretrained baseline, with recall unchanged.',
      columns: main, groups: [[llama, [
        base,
        ['β = 0.99', 11.14, 5.60, 235.02, 0.88, 0.40],
        ['β = 0.999', 12.30, 4.09, 238.78, 0.85, 0.45],
        ['β = 0.9999', 13.76, 5.60, 246.22, 0.82, 0.42]
      ]]]
    },
    {
      id: 'S2', topic: 'Training objective',
      title: 'How does Fréchet distance compare with MMD?',
      finding: 'With identical features and replay, FD gives the lowest FID on both generators. Maximum mean discrepancy (MMD) with a radial basis kernel gives lower FD<sub>r6</sub> and takes less time per update.',
      columns: ['fd', 'fid', 'time', 'memory'], groups: [
        [llama, [
          ['FD', 12.30, 4.09, 2.8167, 13.87],
          ['Polynomial MMD', 13.51, 6.33, 2.6261, 13.51],
          ['RBF MMD', 12.16, 6.75, 2.6437, 13.52]
        ]],
        ['VAR-d16', [
          ['FD', 6.08, 3.14, 0.5080, 19.40],
          ['Polynomial MMD', 7.41, 5.95, 0.2873, 19.03],
          ['RBF MMD', 5.71, 5.63, 0.2905, 19.04]
        ]]
      ]
    },
    {
      id: 'S3', topic: 'Decoder readout',
      title: 'Which token should the decoder receive?',
      finding: 'Reusing the sampled token gives both models the lowest FID and highest Inception Score. The alternatives decode the highest-scoring token or a weighted mixture of codebook entries.',
      columns: ['fid', 'fd', 'is'], groups: [
        [llama, [
          ['Sampled-forward STE', 4.09, 12.30, 238.78],
          ['Argmax-forward STE', 12.16, 28.81, 150.32],
          ['Soft readout', 6.75, 17.50, 224.53]
        ]],
        ['VAR-d16', [
          ['Sampled-forward STE', 3.14, 6.08, 297.42],
          ['Argmax-forward STE', 4.46, 15.14, 233.69],
          ['Soft readout', 6.94, 19.03, 223.99]
        ]]
      ]
    },
    {
      id: 'S4', topic: 'Held-out features',
      title: 'Does alignment improve in unseen feature spaces?',
      finding: 'Full post-training lowers raw FD in ConvNeXt-v2, DINOv2 and CLIP for all eight configurations. We reserve these three encoders for evaluation.',
      columns: ['conv', 'dino', 'clip', 'time', 'memory'],
      groups: [['Generator', [
        [llama,        [243.45, 163.00], [246.20, 174.79], [150.82, 125.20], 2.8167, 13.87],
        ['LlamaGen-L', [125.68, 83.86],  [123.61, 59.45],  [98.22, 55.14],   5.0528, 18.64],
        ['TiTok-L-32', [189.63, 137.28], [189.82, 143.21], [158.02, 122.99], 0.5195, 15.76],
        ['TiTok-B-64', [171.39, 103.99], [196.32, 132.66], [155.53, 111.39], 0.5080, 14.85],
        ['GigaTok-S-S',[144.32, 104.48], [184.29, 84.88],  [113.78, 58.40],  2.2089, 14.79],
        ['VAR-d16',    [147.34, 117.71], [150.42, 63.71],  [104.01, 46.01],  0.5080, 19.40],
        ['VAR-d20',    [110.03, 62.37],  [100.93, 31.63],  [85.56, 30.99],   0.5915, 25.92],
        ['VAR-d24',    [95.21, 54.86],   [75.37, 26.59],   [73.93, 25.02],   0.6932, 34.81]
      ]]]
    }
  ];

  root.innerHTML = `
    <div class="study-menu">
      <div role="group" aria-label="Select an experiment">
        ${studies.map(s => `<button type="button" id="ablation-${s.id.toLowerCase()}" aria-controls="study-panel">
          <span>${s.id.padStart(2, '0')}</span>${s.topic}
        </button>`).join('')}
      </div>
      <select aria-label="Select an experiment" aria-controls="study-panel">
        ${studies.map(s => `<option value="${s.id}">${s.id} · ${s.topic}</option>`).join('')}
      </select>
    </div>
    <div id="study-panel">
      <div class="study-meta"><a></a><span></span></div>
      <h3></h3><p class="study-finding"></p>
      <div class="study-metrics" role="group" aria-label="Select a measurement"></div>
      <div id="study-chart" aria-live="polite" aria-atomic="true"></div>
      <p class="study-note"></p>
    </div>`;

  const buttons = [...root.querySelectorAll('.study-menu button')];
  const select = root.querySelector('select');
  const metricBar = root.querySelector('.study-metrics');
  const chart = root.querySelector('#study-chart');
  const source = root.querySelector('.study-meta a');
  let active;
  let metric = 'fid';

  function draw(key) {
    metric = key;
    const m = measures[key];
    const col = active.columns.indexOf(key) + 1;
    const heldOut = active.id === 'S4';
    const digits = m.digits || 2;
    const values = active.groups.flatMap(([, rows]) => rows.flatMap(row => row[col]));
    const limit = m.unitInterval ? 1 : Math.ceil(Math.max(...values));
    const format = value => value.toFixed(digits);
    const bar = value => `<i style="--value:${100 * value / limit}%"></i>`;
    const description = `${m.name} · ${m.up ? 'Higher' : 'Lower'} is better`;
    const legend = m.paired ? '<span class="legend-before">Pretrained</span> → FDPT-AR' : heldOut ? '' : 'Best per model';
    for (const button of metricBar.children) {
      button.setAttribute('aria-pressed', button.dataset.metric === key);
    }
    chart.innerHTML = `
      <div class="study-caption"><span>${description}</span><span class="${heldOut ? '' : 'study-key'}">${legend}</span></div>
      ${active.groups.map(([model, rows]) => {
        const best = (m.up ? Math.max : Math.min)(...rows.map(row => row[col]));
        return `<table class="${m.paired ? 'study-paired' : ''}" aria-label="${model}, ${description}">
          <caption>${model}<small aria-hidden="true">0 – ${limit}</small></caption>
          <tbody>${rows.map(row => {
            const value = row[col];
            const wins = !heldOut && best === value;
            return `<tr class="${wins ? 'study-best' : ''}">
              <th scope="row">${row[0]}</th>
              <td class="study-plot" aria-hidden="true"><div>${m.paired ? value.map(bar).join('') : bar(value)}</div></td>
              <td class="study-score">${m.paired
                ? `${format(value[0])} → <b>${format(value[1])}</b>`
                : format(value)}</td>
            </tr>`;
          }).join('')}</tbody></table>`;
      }).join('')}`;
    const notes = heldOut
      ? 'The checkpoints match Table 1.' + (m.paired ? ' Compare raw distances within the same feature space.' : '')
      : 'Each setting uses a single short run. The main experiments use 100,000 updates.';
    const hardware = ['time', 'memory'].includes(key)
      ? ' Measurements use one Pro 6000 GPU with 96 GB of memory.' : '';
    root.querySelector('.study-note').textContent = notes + hardware;
  }

  function openStudy(index) {
    active = studies[index];
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
    select.selectedIndex = index;
    const section = active.id.startsWith('S') ? 'S6.SS' + active.id.slice(1) : 'S4.T' + active.id;
    source.href = 'https://arxiv.org/html/2608.00562v2#' + section;
    source.textContent = 'Table ' + active.id + ' ↗';
    root.querySelector('.study-meta span').textContent = active.id === 'S4'
      ? '100,000 updates · Batch 16' : '3,000 updates · Batch 32';
    root.querySelector('h3').textContent = active.title;
    root.querySelector('.study-finding').innerHTML = active.finding;
    const keys = active.id === 'S4' ? active.columns : Object.keys(measures).filter(key => active.columns.includes(key));
    metricBar.innerHTML = keys.map(key => `<button type="button" data-metric="${key}"
      aria-controls="study-chart">${measures[key].label} ${measures[key].up ? '↑' : '↓'}</button>`).join('');
    const fallback = keys.includes('fid') ? 'fid' : 'conv';
    draw(keys.includes(metric) && !['time', 'memory'].includes(metric) ? metric : fallback);
  }

  buttons.forEach((button, i) => button.addEventListener('click', () => openStudy(i)));
  select.addEventListener('change', () => openStudy(select.selectedIndex));
  metricBar.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) draw(button.dataset.metric);
  });
  // Method links can jump directly to a study, including on phones.
  function readAnchor() {
    const index = buttons.findIndex(button => '#' + button.id === location.hash);
    if (index < 0) return false;
    openStudy(index);
    document.getElementById('ablations').scrollIntoView();
    return true;
  }
  document.querySelectorAll('a[href^="#ablation-"]').forEach(link => {
    link.addEventListener('click', event => {
      if (link.hash === location.hash && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        readAnchor();
      }
    });
  });
  window.addEventListener('hashchange', readAnchor);
  if (!readAnchor()) openStudy(0);
})();
