/* Desafios e eventos */
(() => {
  const esc = s => app.escapeHtml(String(s ?? ''));
  const rpc = async (fn, body = {}) => {
    const r = await glSync.api('/rest/v1/rpc/' + fn, { method: 'POST', body });
    if (!r.ok) throw new Error('Não foi possível (erro ' + r.status + ')');
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  const btn = (a, label, id = '') => `<button class="btn" data-d="${a}" data-id="${id}">${label}</button>`;
  async function draw() {
    let el = document.getElementById('desafios');
    if (!el) {
      el = document.createElement('div'); el.id = 'desafios';
      el.style.cssText = 'position:fixed;inset:0;z-index:5400;overflow:auto;padding:max(24px,env(safe-area-inset-top)) 16px 32px;background:#0f0f1a;color:#fff';
      document.body.appendChild(el);
    }
    let h;
    try {
      h = btn('new', '+ Criar desafio') + (await rpc('challenge_list')).map(c => {
        const total = c.members.reduce((n, m) => n + m.n, 0), max = c.days * (c.members.length || 1);
        return `<div style="padding:14px;margin:10px 0;border-radius:16px;background:#1a1a2e;overflow-wrap:anywhere;border:1px solid ${c.official ? '#00cec9' : 'transparent'}">
          <b>${c.official ? '🎉 Evento: ' : c.guild ? '🛡️ ' + esc(c.guild) + ': ' : '🔥 '}${esc(c.title)}</b><p>${esc(c.about)}</p><small>${esc(c.starts)} a ${esc(c.ends)} · ${c.ended ? 'terminado' : 'a decorrer'}</small>
          <p>Grupo: ${total} / ${max}<progress max="${max}" value="${total}" style="width:100%"></progress></p>
          ${c.members.map(m => `<div>${esc(m.name)}: ${m.n} de ${c.days} dias</div>`).join('')}
          ${c.ended ? '' : !c.joined ? btn('join', 'Participar', c.id) : (c.done ? '<p>✅ Hoje já está</p>' : btn('done', 'Cumpri hoje', c.id)) + btn('leave', 'Sair', c.id)}
          ${c.pode_apagar ? btn('delete', 'Apagar', c.id) : ''}</div>`;
      }).join('');
    } catch (e) { h = `<p>${esc(e.message)}</p>`; }
    if (el.isConnected) el.innerHTML = `<div style="max-width:480px;margin:auto"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-family:Cinzel,serif">🔥 Desafios</h2><button class="icon-btn" data-d="close" aria-label="Fechar" style="color:#fff">✕</button></div>${h}</div>`;
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-d]'); if (!b) return;
    const a = b.dataset.d;
    if (a === 'close') return document.getElementById('desafios').remove();
    const body = { acao: a, cid: Number(b.dataset.id) || null };
    if (a === 'new') {
      body.titulo = prompt('Nome do desafio:'); if (!body.titulo) return;
      body.sobre = prompt('O que fazer em cada dia?') || '';
      body.dias = parseInt(prompt('Quantos dias? (1 a 90)', '7'), 10); if (!body.dias) return;
    }
    if (a === 'delete' && !confirm('Apagar este desafio para todos?')) return;
    try { await rpc('challenge_action', body); draw(); } catch (err) { app.showToast(err.message, 'error'); }
  });
  document.addEventListener('DOMContentLoaded', () => {
    const b = document.createElement('button'); b.className = 'sidebar-link'; b.textContent = '🔥 Desafios e eventos'; b.onclick = draw;
    document.querySelector('.sidebar-nav').prepend(b);
  });
})();
