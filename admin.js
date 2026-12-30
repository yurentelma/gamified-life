/* Controlo de acesso e painel do administrador. Quem manda é o servidor (admin.sql). */
(() => {
  const LIMIT = 3 * 864e5; // dias sem internet permitidos
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const esc = s => app.escapeHtml(String(s ?? ''));
  const rpc = async (fn, body = {}) => {
    const r = await glSync.api('/rest/v1/rpc/' + fn, { method: 'POST', body });
    const t = await r.text();
    let data = null;
    try { data = t ? JSON.parse(t) : null; } catch { data = t; }
    if (!r.ok) {
      const detail = data && typeof data === 'object'
        ? (data.message || data.details || data.hint || data.code)
        : data;
      throw new Error((detail ? String(detail) : 'Erro ' + r.status) + ' (HTTP ' + r.status + ')');
    }
    return data;
  };
  const screen = (id, z) => {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('div'); el.id = id;
      el.style.cssText = `position:fixed;inset:0;z-index:${z};overflow:auto;padding:max(24px,env(safe-area-inset-top)) 20px;background:#12121a;color:#fff`;
      document.body.appendChild(el);
    }
    return el;
  };
  const close = id => document.getElementById(id)?.remove();
  let shown = '', adminBtn = null;

  function gate(kind, message) {
    if (!kind) { shown = ''; close('gate'); return; }
    if (shown === kind + message) return; // não apaga o que se está a escrever
    shown = kind + message; close('admin');
    const text = { login: 'Entra ou cria uma conta. O administrador vê o teu nome, email, nível e último acesso.',
      off: message || 'A aplicação está temporariamente desativada.', blocked: 'Esta conta não tem acesso.',
      name: 'Escolhe o teu nome de utilizador (3 a 30 letras).', stale: 'Liga-te à internet para confirmar o acesso.' }[kind];
    screen('gate', 6000).innerHTML = `<div style="max-width:360px;margin:10vh auto"><h2>Gamified Life</h2><p>${esc(text)}</p>` +
      (kind === 'login' ? `<input id="g-mail" class="input-field" type="email" placeholder="Email" style="margin:8px 0">
        <input id="g-pass" class="input-field" type="password" placeholder="Senha" style="margin-bottom:8px"><p id="g-msg"></p>
        <button class="btn btn-primary btn-block" data-g="in">Entrar</button><button class="btn btn-block" data-g="up" style="margin-top:8px">Criar conta</button>`
      : kind === 'name' ? `<input id="g-name" class="input-field" maxlength="30" placeholder="Nome de utilizador" style="margin:8px 0"><p id="g-msg"></p><button class="btn btn-primary btn-block" data-g="name">Guardar</button>`
      : `<button class="btn btn-primary btn-block" data-g="retry">Tentar novamente</button><button class="btn btn-block" data-g="out" style="margin-top:8px">Entrar com outra conta</button>`) + '</div>';
  }

  function apply() {
    const user = glSync.user(), s = read('gl_access');
    if (!user) { adminBtn?.remove(); adminBtn = null; return gate('login'); }
    if (!s || s.uid !== user.id) return gate('stale');
    if (s.admin && !adminBtn) {
      adminBtn = document.createElement('button'); adminBtn.className = 'sidebar-link'; adminBtn.textContent = '🛡️ Administração';
      adminBtn.setAttribute('aria-label', 'Administração'); adminBtn.onclick = panel;
      document.querySelector('.sidebar-nav').prepend(adminBtn);
    }
    if (!s.admin) { adminBtn?.remove(); adminBtn = null; }
    if (s.blocked && !s.admin) return gate('blocked');
    if (!s.enabled && !s.admin) return gate('off', s.message);
    if (Date.now() - s.at > LIMIT) return gate('stale');
    if (!s.name) return gate('name');
    gate();
  }

  async function check() {
    const user = glSync.user();
    if (user && navigator.onLine) {
      try { localStorage.setItem('gl_access', JSON.stringify({ ...await rpc('check_in'), uid: user.id, at: Date.now() })); }
      catch (e) { console.warn('Verificação de acesso:', e.message); }
    }
    apply();
    if (user && navigator.onLine && !document.getElementById('gate')) welcome(user.id).catch(e => console.warn(e.message));
  }

  function popup(icon, text, by, key) {
    const el = screen('welcome', 5800);
    el.style.background = 'rgba(10,10,18,.85)';
    el.innerHTML = `<div class="card" style="max-width:360px;margin:18vh auto;padding:28px;text-align:center;background:#1c1c2a">
      <div style="font-size:40px">${icon}</div><p style="font-size:17px;line-height:1.6;white-space:pre-wrap">${esc(text)}</p>
      <p style="font-style:italic;opacity:.8">${by ? '— ' + esc(by) : ''}</p><button class="btn btn-primary btn-block">Entendi</button></div>`;
    el.querySelector('button').onclick = () => { localStorage.setItem(key, text); el.remove(); check(); };
  }

  async function welcome(uid) {
    if (!document.getElementById('fb-btn')) {
      const f = document.createElement('button'); f.id = 'fb-btn'; f.className = 'sidebar-link'; f.textContent = '💬 Enviar sugestão';
      f.onclick = async () => {
        const t = prompt('A tua sugestão ou problema (o administrador vê o teu nome):');
        if (!t?.trim()) return;
        try { await rpc('send_feedback', { texto: t }); app.showToast('Enviado. Obrigado!', 'success'); }
        catch (err) { app.showToast(err.message, 'error'); }
      };
      document.querySelector('.sidebar-nav').append(f);
    }
    const w = await rpc('hello', { nivel: app.data?.player?.level || 1 });
    if (!w || document.getElementById('welcome')) return;
    for (const [icon, text, k] of [['👋', w.text, 'gl_welcome:'], ['📣', w.notice, 'gl_notice:']])
      if (text && localStorage.getItem(k + uid) !== text) return popup(icon, text, w.by, k + uid);
  }

  async function panel() {
    const el = screen('admin', 5500);
    el.innerHTML = '<p>A carregar…</p><button class="btn" data-g="close">Fechar</button>';
    try {
      const d = await rpc('admin_stats');
      const levels = await rpc('admin_levels');
      const ideas = await rpc('admin_feedback');
      const stat = (n, t) => `<div class="card" style="padding:14px;text-align:center"><div style="font-size:26px;font-weight:800">${n}</div><small>${t}</small></div>`;
      el.innerHTML = `<div style="max-width:480px;margin:auto">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px"><h2 style="margin:0">🛡️ Administração</h2><button class="icon-btn" data-g="close" aria-label="Fechar" style="color:#fff">✕</button></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px">${stat(d.total, 'Contas')}${stat(d.novos7, 'Novas em 7 dias')}${stat(d.hoje, 'Ativas em 24 h')}${stat(d.ativos7, 'Ativas em 7 dias')}</div>
        <button class="btn btn-block" data-g="aikey" style="margin-bottom:8px">🤖 Chave da IA partilhada</button>
        <button class="btn btn-block" data-g="welcome">✉️ Mudar boas-vindas</button>
        <button class="btn btn-primary btn-block" data-g="${d.enabled ? 'off' : 'on'}" style="margin-top:8px">${d.enabled ? 'Desativar a app' : 'Ativar a app'}</button>
        <button class="btn btn-block" data-g="notice" style="margin-top:8px">📣 Enviar aviso a todos</button>
        <h3 style="margin-top:20px">Sugestões (${ideas.length})</h3>
        ${ideas.map(i => `<div class="card" style="padding:12px;margin:8px 0;overflow-wrap:anywhere"><b>${esc(i.name || 'Sem nome')}</b><p>${esc(i.body)}</p><button class="btn" data-g="idea" data-id="${i.id}">Apagar</button></div>`).join('') || '<small>Ainda não há mensagens.</small>'}
        <h3 style="margin-top:20px">Utilizadores</h3>
        <input class="input-field" placeholder="Procurar por nome ou email" oninput="for (const c of this.parentNode.querySelectorAll('[data-user]')) c.hidden = !c.textContent.toLowerCase().includes(this.value.toLowerCase())">
        ${d.users.map(u => `<div data-user class="card" style="padding:14px;margin:10px 0;overflow-wrap:anywhere">
          <div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(u.name || 'Sem nome')}</b><b>${levels[u.id] ? 'Nível ' + levels[u.id] : '—'}</b></div>
          <small>${esc(u.email)}<br>Último acesso: ${u.seen ? new Date(u.seen).toLocaleString() : 'nunca'}</small>
          <div style="margin-top:8px">${u.id === glSync.user().id ? '<small>A tua conta</small>' : `<button class="btn" data-g="${u.blocked ? 'unblock' : 'block'}" data-id="${u.id}">${u.blocked ? 'Desbloquear' : 'Bloquear'}</button> <button class="btn" data-g="delete" data-id="${u.id}">Excluir</button>`}</div></div>`).join('')}
      </div>`;
    } catch (e) { el.innerHTML = `<p>${esc(e.message)}. Verifica a internet e o admin.sql.</p><button class="btn" data-g="close">Fechar</button>`; }
  }

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-g]'); if (!b) return;
    const a = b.dataset.g;
    if (a === 'close') return close('admin');
    if (a === 'retry') return check();
    if (a === 'out') { glSync.logout(); return apply(); }
    if (a === 'in' || a === 'up') {
      const msg = document.getElementById('g-msg'); msg.textContent = 'A ligar…';
      try { await glSync.signIn(document.getElementById('g-mail').value.trim(), document.getElementById('g-pass').value, a === 'up'); await check(); glSync.sync(); }
      catch (err) { msg.textContent = err.message; }
      return;
    }
    if (a === 'name') {
      const nome = document.getElementById('g-name').value.trim(), msg = document.getElementById('g-msg');
      if (nome.length < 3) return msg.textContent = 'Escreve pelo menos 3 letras.';
      const button = b;
      button.disabled = true;
      msg.style.color = '';
      msg.textContent = 'A guardar…';
      try {
        await rpc('set_username', { nome });
        await check();
        const saved = read('gl_access');
        if (saved?.uid === glSync.user()?.id && saved?.name) {
          msg.style.color = '#55d98b';
          msg.textContent = 'Nome guardado com sucesso.';
        } else {
          throw new Error('O servidor recebeu o pedido, mas ainda não confirmou o nome. Tenta novamente.');
        }
      } catch (err) {
        msg.style.color = '#ff7675';
        msg.textContent = err.message || 'Não foi possível guardar o nome.';
      } finally {
        button.disabled = false;
      }
      return;
    }
    if (a === 'welcome') {
      const t = prompt('Mensagem de boas-vindas (assinada com o teu nome):');
      if (!t?.trim()) return;
      try { await rpc('set_welcome', { texto: t }); app.showToast('Mensagem guardada.', 'success'); }
      catch (err) { app.showToast(err.message, 'error'); }
      return;
    }
    if (a === 'notice' || a === 'idea') {
      const t = a === 'notice' ? prompt('Aviso para todos (deixa vazio para retirar o aviso):') : null;
      if (a === 'notice' && t === null) return;
      try {
        if (a === 'idea') { await rpc('admin_feedback', { apagar: Number(b.dataset.id) }); panel(); }
        else { await rpc('set_notice', { texto: t }); app.showToast('Aviso atualizado.', 'success'); }
      } catch (err) { app.showToast(err.message, 'error'); }
      return;
    }
    if (a === 'aikey') {
      const k = prompt('Cola uma chave Gemini ou Groq para os teus amigos (vazio para remover):');
      if (k === null) return;
      try { await rpc('set_ai_key', { chave: k }); app.showToast(k.trim() ? 'IA partilhada ligada.' : 'Chave removida.', 'success'); }
      catch { app.showToast('Não guardou. Confirma o ia.sql e a chave.', 'error'); }
      return;
    }
    let texto = '';
    if (a === 'off') { texto = prompt('Mensagem para os utilizadores (Cancelar não desativa):', 'Em manutenção.'); if (texto === null) return; }
    if (a === 'delete' && !confirm('Excluir esta conta e os dados dela na nuvem? Não há como desfazer.')) return;
    try { await rpc('admin_action', { acao: a, alvo: b.dataset.id || null, texto }); panel(); }
    catch (err) { app.showToast(err.message, 'error'); }
  });

  document.addEventListener('DOMContentLoaded', () => { apply(); check(); });
  addEventListener('online', check);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  setInterval(() => { if (!document.hidden) check(); }, 60000);

  // Aviso de nova versão
  const sw = navigator.serviceWorker;
  if (sw?.controller) sw.addEventListener('controllerchange', () => {
    const b = document.createElement('button'); b.className = 'btn btn-primary'; b.textContent = 'Nova versão, tocar para atualizar';
    b.style.cssText = 'position:fixed;left:16px;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));z-index:7000';
    b.onclick = () => location.reload(); document.body.appendChild(b);
  });
  sw?.ready.then(r => setInterval(() => r.update().catch(() => {}), 15 * 60000));
})();
