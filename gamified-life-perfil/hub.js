/* Centro social: um só botão no menu */
(() => {
  const esc = s => app.escapeHtml(String(s ?? ''));
  const rpc = async (fn, body = {}) => {
    const r = await glSync.api('/rest/v1/rpc/' + fn, { method: 'POST', body });
    if (!r.ok) throw new Error('Não foi possível (erro ' + r.status + ')');
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  const items = ['🏆 Ranking', '🤝 Amigos', '📰 Feed', '🔥 Desafios', '🛡️ Guildas', '⭐ Comunidade', '👤 O meu perfil'];
  const found = name => [...document.querySelectorAll('.sidebar-nav > button')].find(b => b.textContent.startsWith(name));
  function screen(title, html) {
    let el = document.getElementById('hub');
    if (!el) {
      el = document.createElement('div'); el.id = 'hub';
      el.style.cssText = 'position:fixed;inset:0;z-index:5450;overflow:auto;padding:max(24px,env(safe-area-inset-top)) 16px 32px;background:#0f0f1a;color:#fff';
      document.body.appendChild(el);
    }
    el.innerHTML = `<div style="max-width:480px;margin:auto"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-family:Cinzel,serif">${title}</h2><button class="icon-btn" data-h="close" aria-label="Fechar" style="color:#fff">✕</button></div>${html}</div>`;
  }
  async function home() {
    screen('🌐 Social', `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${items.map((n, i) => `<button class="btn" data-h="go" data-id="${i}" style="min-height:76px;background:#1a1a2e;white-space:normal">${esc(found(n)?.textContent || n)}</button>`).join('')}</div><button class="btn btn-block" data-h="prefs" style="margin-top:14px">🔔 Escolher notificações</button>`);
  }
  const prefs = async change => {
    const muted = await rpc('prefs', { mudar: change || null });
    screen('🔔 Notificações', [['amigos', 'Pedidos de amizade'], ['reacoes', 'Reacções'], ['guildas', 'Guildas'], ['companheiro', 'Companheiro']]
      .map(([k, n]) => `<button class="btn btn-block" data-h="toggle" data-id="${k}" style="margin-top:8px">${muted.includes(k) ? '🔕' : '✅'} ${n}</button>`).join(''));
  };
  const guild = async (gid, extra = {}) => {
    const list = await rpc('guild_extra', { gid: Number(gid), ...extra });
    screen('📜 Guilda', `<button class="btn btn-primary btn-block" data-h="challenge" data-id="${Number(gid)}">Criar desafio da guilda</button><h3>Histórico</h3>${list.map(t => `<p>${esc(t)}</p>`).join('') || '<p>Ainda sem histórico.</p>'}`);
  };
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-h]'); if (!b) return;
    const a = b.dataset.h, id = b.dataset.id;
    try {
      if (a === 'close') document.getElementById('hub').remove();
      else if (a === 'go') { document.getElementById('hub').remove(); found(items[id])?.click(); }
      else if (a === 'prefs') await prefs();
      else if (a === 'toggle') await prefs(id);
      else if (a === 'guild') await guild(id);
      else if (a === 'challenge') {
        const titulo = prompt('Nome do desafio:'); if (!titulo) return;
        const dias = parseInt(prompt('Quantos dias?', '7'), 10); if (!dias) return;
        await guild(id, { titulo, dias }); app.showToast('Desafio criado. Vê em Desafios.', 'success');
      }
    } catch (err) { app.showToast(err.message, 'error'); }
  });
  document.addEventListener('DOMContentLoaded', () => {
    items.forEach(n => { const b = found(n); if (b) b.hidden = true, b.style.display = 'none'; });
    const b = document.createElement('button'); b.className = 'sidebar-link'; b.textContent = '🌐 Social'; b.onclick = () => glRede(); window.glMais = home;
    document.querySelector('.sidebar-nav').prepend(b);
  });
})();
