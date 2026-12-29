/* Rede social: Início, Pessoas, Clubes, Desafios */
(() => {
  const esc = s => app.escapeHtml(String(s ?? ''));
  const rpc = async (fn, body = {}) => {
    const r = await glSync.api('/rest/v1/rpc/' + fn, { method: 'POST', body });
    if (!r.ok) throw new Error('Não foi possível (erro ' + r.status + ')');
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  let tab = 'home', query = '';
  const btn = (a, label, id = '', main) => `<button class="btn ${main ? 'btn-primary' : ''}" data-s="${a}" data-id="${id}">${label}</button>`;
  const card = h => `<div style="padding:14px;margin:10px 0;border-radius:18px;background:#1a1a2e;overflow-wrap:anywhere">${h}</div>`;
  const face = u => `<span style="display:inline-grid;place-items:center;width:40px;height:40px;border-radius:50%;background:#6c5ce7;font-size:20px">${esc(u.avatar || '🙂')}</span>`;
  const person = u => card(`<div data-perfil="${u.id}" style="display:flex;gap:10px;align-items:center;cursor:pointer">${face(u)}<div><b>${esc(u.name)}</b><br><small>Nível ${esc(u.level || 1)}</small></div></div><div style="margin-top:8px">${
    u.status === 'none' ? btn('add', '➕ Adicionar', u.id, true) : u.status === 'sent' ? '<small>Pedido enviado </small>' + btn('remove', 'Cancelar', u.id)
    : u.status === 'received' ? btn('accept', 'Aceitar', u.id, true) + ' ' + btn('remove', 'Recusar', u.id) : '<small>✅ Amigos </small>' + btn('remove', 'Remover', u.id)}</div>`);

  async function views() {
    if (tab === 'home') {
      const [posts, people] = [await rpc('feed'), (await rpc('discover')).people];
      const asks = people.filter(u => u.status === 'received'), tips = people.filter(u => u.status === 'none').slice(0, 3);
      return card(`<textarea id="s-text" class="input-field" maxlength="140" placeholder="O que conquistaste hoje?"></textarea>${btn('publish', 'Publicar', '', true)}`) +
        (asks.length ? '<h3>Pedidos de amizade</h3>' + asks.map(person).join('') : '') +
        (posts.map(p => card(`<div data-perfil="${p.uid}" style="display:flex;gap:10px;align-items:center;cursor:pointer">${face(p)}<div><b>${esc(p.name)}</b><br><small>${new Date(p.created_at).toLocaleDateString()}</small></div></div><p style="white-space:pre-wrap">${esc(p.title)}</p>${btn('like', '👏 ' + p.likes, p.id)} ${p.pode_apagar ? btn('delpost', 'Apagar', p.id) : ''}`)).join('') || card('O teu feed está vazio. Publica algo ou adiciona amigos.')) +
        (tips.length ? '<h3>Pessoas para conhecer</h3>' + tips.map(person).join('') : '');
    }
    if (tab === 'people') {
      const d = await rpc('discover', { busca: query });
      return `<input id="s-q" class="input-field" placeholder="Procurar por nome">${btn('search', 'Procurar')}` +
        (d.people.map(person).join('') || card('Ninguém encontrado. Convida um amigo para a app.')) + btn('invite', '📤 Convidar amigos') + ' ' + btn('hide', d.me ? 'Ocultar-me desta lista' : 'Aparecer nesta lista');
    }
    if (tab === 'clubs') {
      const list = await rpc('guild_list'), boss = JSON.parse(localStorage.getItem('gl_access'))?.admin;
      return btn('newclub', '+ Criar guilda') + list.map(g => card(`<b style="font-size:17px">${esc(g.name)}</b><br><small>${g.total} membros</small><p>${esc(g.about)}</p>` +
        (g.role === 'pending' ? '<small>Pedido enviado</small>' : g.role ? btn('open', 'Abrir', g.id, true) : btn('join', 'Entrar', g.id, true)) + (boss ? ' ' + btn('delclub', 'Apagar', g.id) : ''))).join('');
    }
    return btn('newch', '+ Criar desafio') + (await rpc('challenge_list')).filter(c => !c.ended).map(c => card(`<small>${c.official ? '🎉 Evento' : esc(c.guild || '🔥 Desafio')} · até ${esc(c.ends)}</small><br><b>${esc(c.title)}</b><p>${esc(c.about)}</p><small>${c.members.length} participantes${c.joined ? ` · tu: ${c.progress} de ${c.days} dias` : ''}</small><br>` +
      (!c.joined ? btn('chjoin', 'Participar', c.id, true) : c.done ? '✅ Hoje já está' : btn('chdone', 'Cumpri hoje', c.id, true)) + (c.pode_apagar ? ' ' + btn('chdel', 'Apagar', c.id) : ''))).join('');
  }

  async function draw() {
    let el = document.getElementById('rede');
    if (!el) {
      el = document.createElement('div'); el.id = 'rede';
      el.style.cssText = 'position:fixed;inset:0;z-index:5350;overflow:auto;padding:max(16px,env(safe-area-inset-top)) 16px 100px;background:#0f0f1a;color:#fff';
      document.body.appendChild(el);
    }
    let body;
    try { body = await views(); } catch (e) { body = card(esc(e.message)); }
    if (!el.isConnected) return;
    el.innerHTML = `<div style="max-width:480px;margin:auto"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-family:Cinzel,serif">Social</h2><div><button class="btn" data-perfil="">👤</button> ${btn('more', '☰ Mais')} ${btn('close', '✕')}</div></div>${body}</div>
      <nav style="position:fixed;left:0;right:0;bottom:0;display:flex;background:#1a1a2e;padding:8px 4px calc(8px + env(safe-area-inset-bottom))">${[['home', '🏠', 'Início'], ['people', '👥', 'Pessoas'], ['clubs', '🛡️', 'Guildas'], ['ch', '🔥', 'Desafios']].map(([k, i, n]) => `<button data-s="tab" data-id="${k}" style="flex:1;background:none;border:0;color:${tab === k ? '#00cec9' : '#aaa'};font-size:12px"><div style="font-size:20px">${i}</div>${n}</button>`).join('')}</nav>`;
  }
  window.glRede = draw;
  document.addEventListener('DOMContentLoaded', () => {
    const nav = document.querySelector('.bottom-nav'), modelo = nav?.querySelector('button');
    if (!modelo) return;
    const b = document.createElement('button'); b.className = modelo.className.replace(/\bactive\b/, ''); b.innerHTML = '<span style="font-size:20px">🌐</span><span>Social</span>';
    b.onclick = draw; nav.appendChild(b);
  });

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    const a = b.dataset.s, id = b.dataset.id;
    try {
      if (a === 'close') return document.getElementById('rede').remove();
      if (a === 'more') return glMais();
      if (a === 'open') return glAbrirGuilda(id);
      if (a === 'invite') {
        const d = { title: 'Gamified Life', text: 'Entra comigo na Gamified Life!', url: location.origin + location.pathname };
        if (navigator.share) return await navigator.share(d).catch(() => {});
        await navigator.clipboard.writeText(d.url); return app.showToast('Link copiado.', 'success');
      }
      if (a === 'tab') tab = id;
      else if (a === 'search') query = document.getElementById('s-q').value;
      else if (a === 'hide') await rpc('discover', { mudar: true });
      else if (['add', 'accept', 'remove'].includes(a)) await rpc('friend_action', { alvo: id, acao: a });
      else if (a === 'publish') { const t = document.getElementById('s-text').value.trim(); if (!t) return; await rpc('post_action', { acao: 'new', texto: t }); }
      else if (a === 'like') await rpc('post_action', { acao: 'like', pid: Number(id) });
      else if (a === 'join') await rpc('guild_action', { acao: 'join', gid: Number(id) });
      else if (a === 'newclub') { const n = prompt('Nome da guilda:'); if (!n) return; await rpc('guild_action', { acao: 'create', texto: n, sobre: prompt('Descrição:') || '' }); }
      else if (a === 'newch') { const t = prompt('Nome do desafio:'); if (!t) return; await rpc('challenge_action', { acao: 'new', titulo: t, dias: parseInt(prompt('Quantos dias?', '7'), 10) || 7 }); }
      else if (a === 'chjoin' || a === 'chdone') await rpc('challenge_action', { acao: a.slice(2), cid: Number(id) });
      else {
        if (!confirm('Apagar para todos?')) return;
        if (a === 'delpost') await rpc('post_action', { acao: 'delete', pid: Number(id) });
        if (a === 'delclub') await rpc('guild_action', { acao: 'destroy', gid: Number(id) });
        if (a === 'chdel') await rpc('challenge_action', { acao: 'delete', cid: Number(id) });
      }
      draw();
    } catch (err) { app.showToast(err.message, 'error'); }
  });
})();
