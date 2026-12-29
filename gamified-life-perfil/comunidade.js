/* Fase 7: títulos, notificações, companheiro e mural */
(() => {
  const esc = s => app.escapeHtml(String(s ?? ''));
  const rpc = async (fn, body = {}) => {
    const r = await glSync.api('/rest/v1/rpc/' + fn, { method: 'POST', body });
    if (!r.ok) throw new Error('Não foi possível (erro ' + r.status + ')');
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  const btn = (a, label, id = '') => `<button class="btn" data-c="${a}" data-id="${id}">${label}</button>`;
  const card = h => `<div style="padding:12px;margin:8px 0;border-radius:16px;background:#1a1a2e;overflow-wrap:anywhere">${h}</div>`;
  let link;
  async function draw() {
    let el = document.getElementById('comunidade');
    if (!el) {
      el = document.createElement('div'); el.id = 'comunidade';
      el.style.cssText = 'position:fixed;inset:0;z-index:5400;overflow:auto;padding:max(24px,env(safe-area-inset-top)) 16px 32px;background:#0f0f1a;color:#fff';
      document.body.appendChild(el);
    }
    let h;
    try {
      const d = await rpc('community'), c = d.companion;
      h = '<h3>Notificações</h3>' + (d.notes.map(n => card((n.seen ? '' : '🔵 ') + esc(n.body))).join('') || '<p>Nada de novo.</p>') +
        btn('seen', 'Marcar como lidas') + btn('notify', d.notify ? 'Desligar' : 'Ligar') +
        '<h3>Companheiro</h3>' + (c ? card(`<b>${esc(c.name)}</b><br>` + (c.accepted ? btn('cheer', 'Enviar incentivo', c.id) : c.incoming ? btn('accept', 'Aceitar', c.id) : '<small>Convite enviado</small> ') + btn('end', 'Terminar'))
          : d.friends.map(f => card(`${esc(f.name)} ${btn('invite', 'Convidar', f.id)}`)).join('') || '<p>Adiciona um amigo primeiro.</p>') +
        '<h3>Títulos</h3>' + d.titles.map(t => card(`${t.ok ? '🏅' : '🔒'} <b>${t.name}</b><br><small>${t.how}</small>`)).join('') +
        '<h3>Mural de motivação</h3><small>Visível a todos. Escreve com respeito.</small>' + btn('post', 'Escrever') +
        d.wall.map(w => card(`<b>${esc(w.name)}</b><p>${esc(w.body)}</p>${w.reports ? `<small>${w.reports} denúncia(s)</small> ` : ''}${w.pode_apagar ? btn('delete', 'Apagar', w.id) : btn('report', 'Denunciar', w.id)}`)).join('');
    } catch (e) { h = `<p>${esc(e.message)}</p>`; }
    if (el.isConnected) el.innerHTML = `<div style="max-width:480px;margin:auto"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-family:Cinzel,serif">⭐ Comunidade</h2><button class="icon-btn" data-c="close" aria-label="Fechar" style="color:#fff">✕</button></div>${h}</div>`;
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-c]'); if (!b) return;
    const a = b.dataset.c, id = b.dataset.id;
    if (a === 'close') return document.getElementById('comunidade').remove();
    const body = { acao: a };
    if (['invite', 'accept', 'cheer'].includes(a)) body.alvo = id;
    if (['delete', 'report'].includes(a)) body.pid = Number(id);
    if (a === 'post') { body.texto = prompt('A tua reflexão:'); if (!body.texto) return; }
    try { await rpc('community_action', body); if (a === 'cheer') app.showToast('Enviado!', 'success'); if (a === 'report') app.showToast('Denúncia enviada.', 'success'); draw(); badge(); }
    catch (err) { app.showToast(err.message, 'error'); }
  });
  async function badge() {
    if (!glSync.user() || !navigator.onLine) return;
    try { const n = (await rpc('community')).notes.filter(x => !x.seen).length; link.textContent = '⭐ Comunidade' + (n ? ` (${n})` : ''); } catch {}
  }
  document.addEventListener('DOMContentLoaded', () => {
    link = document.createElement('button'); link.className = 'sidebar-link'; link.textContent = '⭐ Comunidade'; link.onclick = draw;
    document.querySelector('.sidebar-nav').prepend(link);
    setTimeout(badge, 3000); setInterval(badge, 60000);
  });
})();
