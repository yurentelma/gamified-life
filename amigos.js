/* Fases 2 e 3: amigos e feed */
(() => {
  const esc = s => app.escapeHtml(String(s ?? ''));
  const rpc = async (fn, body = {}) => {
    const r = await glSync.api('/rest/v1/rpc/' + fn, { method: 'POST', body });
    if (!r.ok) throw new Error('Não foi possível (erro ' + r.status + ')');
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  let page = 'friends', query = '', link;
  const btn = (act, id, label) => `<button class="btn" data-f="${act}" data-id="${id}">${label}</button>`;
  const card = html => `<div style="padding:14px;margin:8px 0;border-radius:16px;background:#1a1a2e;overflow-wrap:anywhere">${html}</div>`;
  const who = u => `<b>${esc(u.avatar || '🙂')} ${esc(u.name)}</b>`;

  async function draw() {
    let el = document.getElementById('social');
    if (!el) {
      el = document.createElement('div'); el.id = 'social';
      el.style.cssText = 'position:fixed;inset:0;z-index:5400;overflow:auto;padding:max(24px,env(safe-area-inset-top)) 16px 32px;background:#0f0f1a;color:#fff';
      document.body.appendChild(el);
    }
    const head = `<div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-family:Cinzel,serif">${page === 'friends' ? '🤝 Amigos' : '📰 Feed'}</h2><button class="icon-btn" data-f="close" aria-label="Fechar" style="color:#fff">✕</button></div>`;
    let body;
    try {
      if (page === 'friends') {
        const d = await rpc('friends', { busca: query });
        const known = new Set(d.list.map(u => u.id));
        body = `<input id="f-q" class="input-field" placeholder="Nome (3 letras ou mais)" value="${esc(query).replace(/"/g, '&quot;')}"><button class="btn btn-block" data-f="search">Procurar</button>` +
          d.found.filter(u => !known.has(u.id)).map(u => card(`${who(u)}<br>${btn('add', u.id, 'Enviar pedido')}`)).join('') + '<h3>A tua lista</h3>' +
          (d.list.map(u => card(`${who(u)} · Nível ${esc(u.level || 1)}<br>` + (u.accepted ? btn('remove', u.id, 'Remover') : u.incoming ? btn('accept', u.id, 'Aceitar') + ' ' + btn('remove', u.id, 'Rejeitar') : '<small>Pedido enviado</small> ' + btn('remove', u.id, 'Cancelar')))).join('') || '<p>Ainda não tens amigos aqui.</p>');
      } else {
        const posts = await rpc('feed');
        body = `<button class="btn btn-primary btn-block" data-f="level">Partilhar o meu nível</button><button class="btn btn-block" data-f="write" style="margin-top:8px">Escrever conquista</button><small>Visível aos teus amigos e ao administrador.</small>` +
          (posts.map(p => card(`${who(p)} <small>${new Date(p.created_at).toLocaleDateString()}</small><p>${esc(p.title)}</p>${btn('like', p.id, '👏 ' + p.likes)} ${p.pode_apagar ? btn('delete', p.id, 'Apagar') : ''}`)).join('') || '<p>Ainda não há publicações.</p>');
      }
    } catch (e) { body = `<p>${esc(e.message)}</p>`; }
    if (el.isConnected) el.innerHTML = `<div style="max-width:480px;margin:auto">${head}${body}</div>`;
  }

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    const a = b.dataset.f, id = b.dataset.id;
    if (a === 'close') return document.getElementById('social').remove();
    if (a === 'search') { query = document.getElementById('f-q').value; return draw(); }
    try {
      if (['add', 'accept', 'remove'].includes(a)) await rpc('friend_action', { alvo: id, acao: a });
      else if (a === 'like') await rpc('post_action', { acao: 'like', pid: Number(id) });
      else if (a === 'delete') { if (!confirm('Apagar esta publicação?')) return; await rpc('post_action', { acao: 'delete', pid: Number(id) }); }
      else {
        const text = a === 'level' ? `Alcancei o nível ${app.data.player.level}!` : prompt('Qual foi a tua conquista?');
        if (!text?.trim() || (a === 'level' && !confirm('Publicar: ' + text))) return;
        await rpc('post_action', { acao: 'new', texto: text });
      }
      draw(); badge();
    } catch (err) { app.showToast(err.message, 'error'); }
  });

  async function badge() {
    if (!glSync.user() || !navigator.onLine) return;
    try { const n = (await rpc('friends')).list.filter(u => u.incoming && !u.accepted).length; link.textContent = '🤝 Amigos' + (n ? ` (${n} pedido${n > 1 ? 's' : ''})` : ''); } catch {}
  }

  document.addEventListener('DOMContentLoaded', () => {
    const make = (label, name) => { const b = document.createElement('button'); b.className = 'sidebar-link'; b.textContent = label; b.onclick = () => { page = name; draw(); }; document.querySelector('.sidebar-nav').prepend(b); return b; };
    make('📰 Feed', 'feed'); link = make('🤝 Amigos', 'friends');
    setTimeout(badge, 3000); setInterval(badge, 60000);
  });
})();
