/* Limpa dados vindos de ficheiros importados ou da nuvem antes de os mostrar. */
(() => {
  const OK = /^(B|I|U|S|STRIKE|STRONG|EM|BR|DIV|P|UL|OL|LI|H[1-6]|SPAN|BLOCKQUOTE|MARK|FONT|HR|PRE|CODE|SUB|SUP)$/;
  function html(s) {
    const doc = new DOMParser().parseFromString(String(s), 'text/html');
    doc.body.querySelectorAll('script,style,iframe,object,template,svg,math').forEach(e => e.remove());
    [...doc.body.querySelectorAll('*')].reverse().forEach(e => {
      if (!OK.test(e.tagName)) return e.replaceWith(...e.childNodes);
      [...e.attributes].forEach(a => {
        if (!['style', 'color', 'size', 'face', 'class'].includes(a.name) || /url\s*\(|\\/i.test(a.value)) e.removeAttribute(a.name);
      });
    });
    return doc.body.innerHTML;
  }
  window.glLimpar = function walk(v, k) {
    if (typeof v === 'string') return k === 'html' ? html(v) : v.replace(/[<>]/g, '').replace(/"/g, '”');
    if (Array.isArray(v)) return v.map(x => walk(x, k));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([n, x]) => [n, walk(x, n)]));
    return v;
  };
})();
