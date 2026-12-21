(() => {
  const chart = document.getElementById('benchmark');
  const rows = window.configurations;
  const metrics = [
    {
      label: 'FID',
      max: 6,
      note: 'Recall rose in six of the eight comparisons, while precision fell in six. Inception Score increased in all eight.'
    },
    {
      label: 'FD<sub>r6</sub>',
      max: 18,
      note: 'FD<sub>r6</sub> averages normalized Fréchet distances across six feature spaces. Training uses Inception-v3, MAE and SigLIP. Only ConvNeXt-v2, DINOv2 and CLIP are held out.'
    }
  ];

  chart.innerHTML = `
    <div class="metric-bar">
      <div class="metric-switch" role="group" aria-label="Evaluation metric, lower is better">
        ${metrics.map(m => `<button type="button" aria-controls="score-table">${m.label} ↓</button>`).join('')}
      </div>
      <p role="status" class="mean-reduction"></p>
    </div>
    <table id="score-table">
      <thead>
        <tr>
          <th scope="col">Model</th>
          <td aria-hidden="true" class="scale"><div>${'<span></span>'.repeat(7)}</div></td>
          <th scope="col" class="base"><span>Pretrained</span><span>Base</span></th>
          <th scope="col" class="post"><span>FDPT-AR</span><span>+FD</span></th>
          <th scope="col"><span>Reduction</span><span>Drop</span></th>
        </tr>
      </thead>
      <tbody>
        ${rows.map(([model], index) => `
          <tr>
            <th scope="row"><a href="#gallery" data-samples="${index}" aria-label="View ${model} samples">${model}<svg class="up" aria-hidden="true"><use href="#arrow"/></svg></a></th>
            <td class="scale" aria-hidden="true"><div><i></i></div></td>
            <td class="base"></td>
            <td class="post"></td>
            <td class="reduction"></td>
          </tr>`).join('')}
      </tbody>
    </table>
    <div class="benchmark-notes">
      <p>Each checkpoint generated 50,000 images, 50 per class, with the same inference settings within each pair. We average the relative reductions across the eight pairs.</p>
      <p class="metric-note"></p>
    </div>`;

  const controls = chart.querySelectorAll('button');
  const table = chart.querySelector('table');
  function showMetric(index) {
    const metric = metrics[index];
    controls.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
    table.setAttribute('aria-label', controls[index].textContent + ' before and after post-training');
    table.querySelectorAll('.scale span').forEach((tick, i) => {
      tick.textContent = metric.max * i / 6;
    });

    let total = 0;
    rows.forEach((row, i) => {
      const [before, after] = row[index + 1];
      const drop = (1 - after / before) * 100;
      total += drop;
      const cells = table.tBodies[0].rows[i].cells;
      const interval = cells[1].querySelector('i');
      interval.style.left = 100 * after / metric.max + '%';
      interval.style.right = 100 * (1 - before / metric.max) + '%';
      cells[2].textContent = before.toFixed(2);
      cells[3].textContent = after.toFixed(2);
      cells[4].textContent = drop.toFixed(1) + '%';
    });
    chart.querySelector('.mean-reduction').innerHTML =
      `<strong>${(total / rows.length).toFixed(1)}%</strong> mean reduction in ${metric.label}`;
    chart.querySelector('.metric-note').innerHTML = metric.note;
  }

  controls.forEach((button, index) => button.addEventListener('click', () => showMetric(index)));
  showMetric(0);
})();
