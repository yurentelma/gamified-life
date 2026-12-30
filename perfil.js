/* Perfis e guildas */
(() => {
  const esc = s => app.escapeHtml(String(s ?? '')).replace(/"/g, '&quot;');
  const rpc = async (fn, body = {}) => {
    const r = await glSync.api('/rest/v1/rpc/' + fn, { method: 'POST', body });
    if (!r.ok) throw new Error('Não foi possível (erro ' + r.status + ')');
    const t = await r.text(); return t ? JSON.parse(t) : null;
  };
  let view = 'me', arg = null, photo = null;
  const btn = (a, label, id = '') => `<button class="btn" data-p="${a}" data-id="${id}">${label}</button>`;
  const card = h => `<div style="padding:14px;margin:8px 0;border-radius:16px;background:#1a1a2e;overflow-wrap:anywhere">${h}</div>`;
  const $ = id => document.getElementById(id);
  const face = p => p.photo ? `<img src="${esc(p.photo)}" alt="" style="width:96px;height:96px;border-radius:50%;object-fit:cover">` : '<div style="font-size:64px">🙂</div>';
  const stats = p => card(`Nível <b>${esc(p.level || 1)}</b>${p.xp != null ? `<br>XP total <b>${p.xp}</b>` : ''}${p.days != null ? `<br>Dias de acesso <b>${p.days}</b>` : ''}`);
  const check = (id, on, label) => `<label style="display:flex;justify-content:space-between;align-items:center;padding:14px;margin:8px 0;border-radius:16px;background:#1a1a2e">${label}<input type="checkbox" id="${id}" ${on ? 'checked' : ''} style="width:22px;height:22px;accent-color:#6c5ce7"></label>`;

  async function draw() {
    let el = $('perfil');
    if (!el) {
      el = document.createElement('div'); el.id = 'perfil';
      el.style.cssText = 'position:fixed;inset:0;z-index:5400;overflow:auto;padding:max(24px,env(safe-area-inset-top)) 16px 32px;background:#0f0f1a;color:#fff';
      document.body.appendChild(el);
    }
    let h = '';
    try {
      if (view === 'me') {
        const p = await rpc('view_profile'); photo = null;
        h = `<div style="text-align:center">${face(p)}<h3>${esc(p.name)}</h3></div>${stats(p)}
          <label>Foto (máximo 1 MB)<input type="file" id="p-file" accept="image/*"></label>${p.photo ? btn('nophoto', 'Remover foto') : ''}
          <textarea id="p-bio" class="input-field" maxlength="160" placeholder="Sobre mim">${esc(p.bio)}</textarea>
          ${check('p-vis', p.visible, 'Perfil visível aos outros')}${check('p-xp', p.show_xp, 'Mostrar XP')}${check('p-days', p.show_days, 'Mostrar dias de acesso')}
          <button class="btn btn-block" data-perfil="">👁️ Ver o meu cartão</button><button class="btn btn-primary btn-block" data-p="save">Guardar</button>${btn('people', 'Ver outros perfis')}`;
      } else if (view === 'people') {
        const list = await rpc('people', { busca: arg || '' });
        h = `<input id="p-q" class="input-field" placeholder="Procurar nome">${btn('search', 'Procurar')}` + list.map(u => card(`<b>${esc(u.name)}</b> · Nível ${esc(u.level || 1)} ${btn('open', 'Ver', u.id)}`)).join('');
      } else if (view === 'open') {
        const p = await rpc('view_profile', { alvo: arg });
        h = p ? `<div style="text-align:center">${face(p)}<h3>${esc(p.name)}</h3><p>${esc(p.bio)}</p></div>${stats(p)}` + (document.querySelector('[data-p-admin]') || JSON.parse(localStorage.getItem('gl_access'))?.admin ? btn('clean', 'Remover foto e texto', p.id) : '') : '<p>Perfil privado.</p>';
      } else if (view === 'guilds') {
        const list = await rpc('guild_list');
        h = btn('create', '+ Criar guilda') + list.map(g => card(`<b>🛡️ ${esc(g.name)}</b> · ${g.total} membros<p>${esc(g.about)}</p>` +
          (g.role === 'pending' ? '<small>Pedido enviado</small> ' + btn('leave', 'Cancelar', g.id) : (g.role ? '' : btn('join', 'Pedir para entrar', g.id)) + (g.role || JSON.parse(localStorage.getItem('gl_access'))?.admin ? btn('guild', 'Abrir', g.id) : '')))).join('');
      } else {
        const g = await rpc('guild_view', { gid: arg }), boss = g.role === 'owner' || g.role === 'admin';
        const sum = g.members.filter(m => m.role !== 'pending').reduce((n, m) => n + m.xp, 0);
        h = `<h3>${esc(g.name)}</h3>${card(`Objectivo da semana: <b>${sum} / ${g.goal} XP</b><progress max="${g.goal}" value="${sum}" style="width:100%"></progress>`)}${boss ? btn('goal', 'Mudar objectivo', arg) : ''}` +
          g.members.filter(m => boss || m.role !== 'pending').map(m => card(`<b>${esc(m.name)}</b> · ${m.xp} XP · <small>${{ owner: 'criador', admin: 'administrador', member: 'membro', pending: 'pedido' }[m.role]}</small><br>` +
            (boss && m.role === 'pending' ? btn('accept', 'Aceitar', m.id) : '') + (g.role === 'owner' && m.role === 'member' ? btn('promote', 'Promover', m.id) : '') + (boss && m.role !== 'owner' ? btn('kick', 'Retirar', m.id) : ''))).join('') +
          (g.role ? btn('leave', g.role === 'owner' ? 'Apagar guilda' : 'Sair', arg) : '') + `<button class="btn" data-h="guild" data-id="${esc(arg)}">Desafios e histórico</button>` + (g.admin ? btn('destroy', 'Apagar (administrador)', arg) : '');
      }
    } catch (e) { h = `<p>${esc(e.message)}</p>`; }
    if (el.isConnected) el.innerHTML = `<div style="max-width:480px;margin:auto"><div style="display:flex;justify-content:flex-end"><button class="icon-btn" data-p="close" aria-label="Fechar" style="color:#fff">✕</button></div>${h}</div>`;
  }

  window.glAbrirGuilda = id => { view = 'guild'; arg = id; draw(); };

  // Reduz a foto para 256 px antes de enviar
  async function shrink(file) {
    if (file.size > 1048576) throw new Error('A imagem passa de 1 MB.');
    const img = await createImageBitmap(file), c = document.createElement('canvas'), side = Math.min(img.width, img.height);
    c.width = c.height = 256;
    c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
    return c.toDataURL('image/jpeg', 0.8);
  }
  document.addEventListener('change', async e => {
    if (e.target.id !== 'p-file' || !e.target.files[0]) return;
    try { photo = await shrink(e.target.files[0]); app.showToast('Foto pronta. Carrega em Guardar.', 'success'); }
    catch (err) { photo = null; e.target.value = ''; app.showToast(err.message, 'error'); }
  });

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    const a = b.dataset.p, id = b.dataset.id;
    if (a === 'close') return $('perfil').remove();
    try {
      if (a === 'people') { view = a; arg = ''; }
      else if (a === 'search') arg = $('p-q').value;
      else if (a === 'open' || a === 'guild') { view = a; arg = id; }
      else if (a === 'save' || a === 'nophoto') {
        await rpc('save_profile', { sobre: $('p-bio').value, ver: $('p-vis').checked, xp: $('p-xp').checked, dias: $('p-days').checked, foto: a === 'nophoto' ? '' : photo });
        app.showToast('Perfil guardado.', 'success');
      } else if (a === 'clean') await rpc('remove_photo', { alvo: id });
      else {
        const body = { acao: a };
        if (['join', 'leave', 'destroy', 'goal'].includes(a)) body.gid = Number(id);
        if (['accept', 'kick', 'promote'].includes(a)) { body.gid = Number(arg); body.alvo = id; }
        if (a === 'create') { body.texto = prompt('Nome da guilda (3 a 30 letras):'); if (!body.texto) return; body.sobre = prompt('Descrição:') || ''; }
        if (a === 'goal') { body.texto = String(parseInt(prompt('Objectivo de XP por semana:'), 10) || ''); if (!body.texto) return; }
        if ((a === 'leave' || a === 'destroy') && !confirm('Tens a certeza?')) return;
        await rpc('guild_action', body);
        if (a === 'leave' || a === 'destroy') view = 'guilds';
      }
      draw();
    } catch (err) { app.showToast(err.message, 'error'); }
  });

  document.addEventListener('DOMContentLoaded', () => {
    for (const [label, name] of [['🛡️ Guildas', 'guilds'], ['👤 O meu perfil', 'me']]) {
      const b = document.createElement('button'); b.className = 'sidebar-link'; b.textContent = label;
      b.onclick = () => { view = name; draw(); }; document.querySelector('.sidebar-nav').prepend(b);
    }
  });
})();
