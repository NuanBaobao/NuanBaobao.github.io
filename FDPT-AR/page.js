// The offline edition supplies a local data URL resolver before this script runs.
if (!window.assetURL) window.assetURL = path => path;

// Table 1 in paper order. Figure S1 corresponds to the first row, S2 to the second, etc.
window.configurations = [
  // Name           Pretrained and post-trained FID, then FD_r6
  ['LlamaGen-B',    [5.30, 2.58], [16.76,  6.46]],
  ['LlamaGen-L',    [4.41, 1.45], [10.21,  4.07]],
  ['TiTok-L-32',    [2.76, 2.22], [15.31, 10.77]],
  ['TiTok-B-64',    [2.42, 1.43], [14.56,  9.32]],
  ['GigaTok-S-S',   [4.46, 2.56], [12.51,  5.41]],
  ['VAR-d16',       [3.32, 1.88], [11.16,  3.64]],
  ['VAR-d20',       [2.57, 1.63], [ 8.42,  4.77]],
  ['VAR-d24',       [2.15, 1.51], [ 6.80,  2.65]]
];

(() => {
  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));

  // Overlapping density curves echo the two curves in the project mark.
  const wave = $('#waves g');
  for (let i = 0; i < 52; i++) {
    const t = i / 51;
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const ridge = 1030 + 460 * t;
    path.setAttribute('d', [
      'M 380 ' + (700 - 150 * t),
      'C 740 ' + (700 + 360 * t) + ', ' + (ridge - 265) + ' ' + (65 - 79*t) + ', ' + ridge + ' ' + (65 - 20*t),
      'S ' + (ridge + 300) + ' ' + (680 + 210 * t) + ', 1880 ' + (638 - 160*t)
    ].join(' '));
    path.setAttribute('opacity', 0.47 + 0.45 * t);
    wave.append(path);
  }

  const menu = $('#menu');
  function toggleMenu(open) {
    menu.setAttribute('aria-expanded', open);
    $('header').classList.toggle('open', open);
  }
  menu.onclick = () => toggleMenu(menu.getAttribute('aria-expanded') === 'false');
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) toggleMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && $('header').classList.contains('open')) {
      toggleMenu(false);
      menu.focus();
    }
  });
  const links = $$('nav a');
  function markSection() {
    const end = window.innerHeight + window.scrollY + 3 >= document.documentElement.scrollHeight;
    const current = end ? links.at(-1) :
      links.filter(a => $(a.hash).getBoundingClientRect().top < window.innerHeight * 0.32).at(-1);
    links.forEach(a => {
      if (a === current) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll', markSection, {passive:true});
  addEventListener('load', markSection);

  const picker = $('#weight');
  function setCommands() {
    const variant = picker.value;
    const family = variant.split('-')[0];
    $('#commands').textContent = 'bash scripts/download_assets.sh ' + family +
      '\nhf download CVLUESTC/FDPT-AR ' + variant + '.pt --local-dir checkpoints/fdpt-ar';
  }
  picker.onchange = setCommands;
  setCommands();

  $$('[data-copy]').forEach(button => {
    let timer;
    button.onclick = async () => {
      const source = document.getElementById(button.dataset.copy);
      const status = button.querySelector('span');
      let copied = false;
      try {
        await navigator.clipboard.writeText(source.textContent);
        copied = true;
      } catch {
        const selection = getSelection();
        const range = document.createRange();
        range.selectNodeContents(source);
        selection.removeAllRanges();
        selection.addRange(range);
        copied = document.execCommand('copy');
        if (copied) selection.removeAllRanges();
      }
      status.textContent = copied ? 'Copied' : 'Select and copy';
      clearTimeout(timer);
      timer = setTimeout(() => status.textContent = 'Copy', 2200);
    };
  });
})();
