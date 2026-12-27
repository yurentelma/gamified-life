/* Adapta a app a qualquer telemóvel, mesmo quando o navegador ignora o viewport
   e desenha a página com largura de computador (ex.: "site para computador").
   Só atua nesse caso; em ecrãs normais não faz nada.
   Forçar: abrir com ?mobile=1 (desligar: ?mobile=0). */
(() => {
  const params = new URLSearchParams(location.search);
  try {
    if (params.has('mobile')) localStorage.setItem('gl_fit', params.get('mobile'));
  } catch {}
  let pref = null;
  try { pref = localStorage.getItem('gl_fit'); } catch {}

  const coarse = matchMedia('(pointer: coarse)').matches;
  const portrait = screen.height >= screen.width;
  const target = (portrait ? screen.width : screen.height) || 390;
  const forced = pref === '1' && coarse;
  const abnormal = coarse && portrait && screen.width <= 600 && innerWidth >= screen.width * 1.3;
  if (pref === '0' || !(abnormal || forced) || innerWidth <= target * 1.15) return;

  const width = Math.max(320, Math.min(target, 600));

  // Os breakpoints passam a usar a largura real do aparelho
  const fix = rules => [...rules].forEach(r => {
    if (r.media && r.conditionText !== undefined) {
      const min = /\(min-width:\s*(\d+)px\)/.exec(r.media.mediaText);
      const max = /\(max-width:\s*(\d+)px\)/.exec(r.media.mediaText);
      if (min || max) {
        const ok = (!min || width >= +min[1]) && (!max || width <= +max[1]);
        r.media.mediaText = ok ? 'all' : 'not all';
      }
    }
    if (r.cssRules) fix(r.cssRules);
  });
  [...document.styleSheets].forEach(s => { try { fix(s.cssRules); } catch {} });

  const zoom = innerWidth / width;
  document.documentElement.style.zoom = zoom;
  document.documentElement.dataset.fit = '1';
})();
