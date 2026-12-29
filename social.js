/* Fase 1 social: ranking semanal */
(() => {
  const esc = s => app.escapeHtml(String(s ?? ''));
  const rpc = async (fn, body = {}) => {
    const r = await glSync.api('/rest/v1/rpc/' + fn, { method: 'POST', body });
    if (!r.ok) throw new Error('Erro ' + r.status);
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  let last = '', tab = 'week', data;
  const report = async () => {
    const p = app.data?.player, id = glSync.user()?.id;
    if (!p || !id || !navigator.onLine) return;
    const key = id + p.totalXp + p.avatar; if (key === last) return;
    try { await rpc('report_xp', { total: p.totalXp || 0, emoji: p.avatar || '' }); last = key; } catch (e) { console.warn(e.message); }
  };
  const row = (u, i) => `<div style="display:flex;gap:12px;align-items:center;padding:12px;margin:8px 0;border-radius:16px;background:#1a1a2e;border:1px solid ${i < 3 ? '#8b7cf6' : 'transparent'}">
    <b style="width:28px">${['🥇', '🥈', '🥉'][i] || i + 1}</b><span style="font-size:24px">${esc(u.avatar || '🙂')}</span>
    <div style="flex:1;min-width:0;overflow-wrap:anywhere"><b>${esc(u.name)}</b><br><small>Nível ${esc(u.level || 1)}</small></div><b style="color:#00cec9">${u.xp} XP</b></div>`;
  function draw(error) {
    let el = document.getElementById('ranking');
    if (!el) {
      el = document.createElement('div'); el.id = 'ranking';
      el.style.cssText = 'position:fixed;inset:0;z-index:5400;overflow:auto;padding:max(24px,env(safe-area-inset-top)) 16px 32px;background:#0f0f1a;color:#fff';
      document.body.appendChild(el);
    }
    const list = !data ? '' : tab === 'winners'
      ? data.winners.map(w => `<p>🏆 Semana de ${esc(w.week)}: <b>${esc(w.name)}</b>, ${w.xp} XP</p>`).join('')
      : data[tab].map(row).join('');
    el.innerHTML = `<div style="max-width:480px;margin:auto"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-family:Cinzel,serif">🏆 Ranking</h2><button class="icon-btn" data-r="close" aria-label="Fechar" style="color:#fff">✕</button></div>
      <div style="display:flex;gap:6px">${[['week', 'Semana'], ['all', 'Geral'], ['winners', 'Vencedores']].map(([k, n]) => `<button class="btn ${tab === k ? 'btn-primary' : ''}" data-r="${k}" style="flex:1">${n}</button>`).join('')}</div>
      ${error ? `<p>${esc(error)}</p>` : !data ? '<p>A carregar…</p>' : list || '<p>Ainda não há resultados.</p>'}
      ${data ? `<button class="btn btn-block" data-r="join" style="margin-top:16px">${data.joined ? 'Sair do ranking' : 'Participar no ranking'}</button><small>Ao participar, os outros vêem o teu nome, avatar, nível e XP.</small>` : ''}</div>`;
  }
  async function open() {
    data = null; draw();
    try { await report(); data = await rpc('get_ranking'); draw(); }
    catch { draw('Não foi possível carregar. Verifica a internet.'); }
  }
  document.addEventListener('click', async e => {
    const a = e.target.closest('[data-r]')?.dataset.r; if (!a) return;
    if (a === 'close') return document.getElementById('ranking').remove();
    if (a === 'join') { try { await rpc('set_ranking', { entrar: !data.joined }); open(); } catch { draw('Não foi possível guardar.'); } return; }
    tab = a; draw();
  });
  document.addEventListener('DOMContentLoaded', () => {
    const b = document.createElement('button'); b.className = 'sidebar-link'; b.textContent = '🏆 Ranking'; b.onclick = open;
    document.querySelector('.sidebar-nav').prepend(b);
    setTimeout(report, 3000); setInterval(report, 30000);
  });
})();
