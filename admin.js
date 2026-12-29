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
    const text = { login: 'Entra ou cria uma conta. O administrador vê o teu email e o último acesso.',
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
      adminBtn = document.createElement('button'); adminBtn.className = 'icon-btn'; adminBtn.textContent = '🛡️';
      adminBtn.setAttribute('aria-label', 'Administração'); adminBtn.onclick = panel;
      const bell = document.getElementById('btn-notifications'); bell.parentNode.insertBefore(adminBtn, bell);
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
  }

  async function panel() {
    const el = screen('admin', 5500);
    el.innerHTML = '<p>A carregar…</p><button class="btn" data-g="close">Fechar</button>';
    try {
      const d = await rpc('admin_stats');
      el.innerHTML = `<h2>Administração</h2>
        <p>Contas: <b>${d.total}</b><br>Novas em 7 dias: <b>${d.novos7}</b><br>Ativas em 24 h: <b>${d.hoje}</b><br>Ativas em 7 dias: <b>${d.ativos7}</b></p>
        <button class="btn btn-primary btn-block" data-g="${d.enabled ? 'off' : 'on'}">${d.enabled ? 'Desativar a app' : 'Ativar a app'}</button>
        ${d.users.map(u => `<div class="card" style="padding:12px;margin:10px 0;overflow-wrap:anywhere"><b>${esc(u.name || 'Sem nome')}</b><br>${esc(u.email)}<br>
          <small>Último acesso: ${u.seen ? new Date(u.seen).toLocaleString() : 'nunca'}</small><br>
          ${u.id === glSync.user().id ? '<small>A tua conta</small>' : `<button class="btn" data-g="${u.blocked ? 'unblock' : 'block'}" data-id="${u.id}">${u.blocked ? 'Desbloquear' : 'Bloquear'}</button> <button class="btn" data-g="delete" data-id="${u.id}">Excluir</button>`}</div>`).join('')}
        <button class="btn btn-block" data-g="close">Fechar</button>`;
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
