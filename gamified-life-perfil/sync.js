/* Conta e sincronização (Supabase). Offline primeiro: a app guarda tudo no aparelho
   e só envia/recebe quando há internet. A chave abaixo é pública (publishable):
   quem protege os dados são as regras da tabela (cada utilizador vê só os seus). */
(() => {
  const URL_BASE = 'https://cvmtchuguhbobldtvzrl.supabase.co';
  const KEY = 'sb_publishable_koH6zRTlRLq8reLGod_d5g_OZRe8rDg';
  const DATA_KEY = 'gamifiedLifeData';
  const VOLATILE = ['pomodoro', 'dailyMission', 'contextualEventsLog', 'pendingAssistantMessage', 'lastRandomEventDate'];

  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  let auth = read('gl_auth', null);          // { access_token, refresh_token, user: {id, email} }
  let state = read('gl_sync', {});           // { uid, rev, hash, at, rebase }
  let busy = false, blocked = false, timer = null, status = 'off', lastError = '';

  const device = (() => {
    let d = localStorage.getItem('gl_device');
    if (!d) { d = (navigator.userAgentData?.platform || navigator.platform || 'Aparelho') + '-' + Math.random().toString(36).slice(2, 6); localStorage.setItem('gl_device', d); }
    return d;
  })();

  // Hash do conteúdo que importa (ignora estados temporários como o Pomodoro)
  function hashOf(data) {
    const copy = { ...data };
    VOLATILE.forEach(k => delete copy[k]);
    const s = JSON.stringify(copy);
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return s.length + ':' + h;
  }

  /* ---------- REDE ---------- */
  async function raw(path, { method = 'GET', body, headers = {}, token = true } = {}) {
    const h = { apikey: KEY, 'Content-Type': 'application/json', ...headers };
    if (token && auth) h.Authorization = 'Bearer ' + auth.access_token;
    else h.Authorization = 'Bearer ' + KEY;
    return fetch(URL_BASE + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
  }

  async function refresh() {
    if (!auth?.refresh_token) throw new Error('Sessão expirada. Entra outra vez.');
    const res = await raw('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: auth.refresh_token }, token: false });
    if (!res.ok) { auth = null; write('gl_auth', null); throw new Error('Sessão expirada. Entra outra vez.'); }
    setSession(await res.json());
  }

  function setSession(j) {
    auth = { access_token: j.access_token, refresh_token: j.refresh_token, user: { id: j.user.id, email: j.user.email } };
    write('gl_auth', auth);
  }

  async function api(path, opts) {
    let res = await raw(path, opts);
    if (res.status === 401 && auth) { await refresh(); res = await raw(path, opts); }
    return res;
  }

  async function signIn(email, password, create) {
    const res = await raw(create ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password }, token: false });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      const m = j.msg || j.error_description || j.message || '';
      if (/invalid login/i.test(m)) throw new Error('Email ou senha incorretos.');
      if (/already registered|already exists/i.test(m)) throw new Error('Este email já tem conta. Usa "Entrar".');
      if (/password/i.test(m)) throw new Error('A senha precisa de pelo menos 6 caracteres.');
      if (/not confirmed/i.test(m)) throw new Error('Confirma o teu email primeiro (vê a caixa de entrada).');
      throw new Error(m || 'Não foi possível entrar (' + res.status + ').');
    }
    if (!j.access_token) throw new Error('Conta criada. Confirma o email que recebeste e depois toca em "Entrar".');
    // Cada conta tem os seus dados neste aparelho
    const owner = localStorage.getItem('gl_owner') || state.uid;
    const swap = owner && owner !== j.user.id;
    if (swap) {
      const keys = [DATA_KEY, 'gamifiedLifeBackups', 'gl_ai_key', 'gl_chat'];
      try { keys.forEach(k => { const v = localStorage.getItem(k); if (v !== null) localStorage.setItem(k + ':' + owner, v); }); }
      catch { throw new Error('Armazenamento cheio: não consegui separar os dados das contas.'); }
      keys.forEach(k => {
        const v = localStorage.getItem(k + ':' + j.user.id);
        localStorage.removeItem(k);
        if (v !== null) { localStorage.setItem(k, v); localStorage.removeItem(k + ':' + j.user.id); }
      });
    }
    localStorage.setItem('gl_owner', j.user.id);
    setSession(j);
    if (state.uid !== auth.user.id) state = { uid: auth.user.id };
    write('gl_sync', state);
    if (swap) { location.reload(); await new Promise(() => {}); }
  }

  /* ---------- SINCRONIZAÇÃO ---------- */
  const localData = () => { try { return JSON.parse(localStorage.getItem(DATA_KEY)); } catch { return null; } };

  function applyRemote(remote) {
    app.createBackupSnapshot('Antes de sincronizar');
    localStorage.setItem(DATA_KEY, JSON.stringify(glLimpar(remote.data)));
    state = { uid: auth.user.id, rev: remote.rev, hash: null, rebase: true, at: Date.now() };
    write('gl_sync', state);
    location.reload();
  }

  async function push(data, rev, h) {
    const body = { data, rev: rev + 1, device, updated_at: new Date().toISOString() };
    const res = rev === 0
      ? await api('/rest/v1/app_data', { method: 'POST', body: { user_id: auth.user.id, ...body }, headers: { Prefer: 'return=representation' } })
      : await api(`/rest/v1/app_data?user_id=eq.${auth.user.id}&rev=eq.${rev}`, { method: 'PATCH', body, headers: { Prefer: 'return=representation' } });
    if (res.status === 409) return false;
    if (!res.ok) throw new Error(res.status === 403 ? 'Sem permissão na tabela. Corre as linhas "grant" do schema.sql.' : 'Erro ao enviar (' + res.status + ').');
    const rows = await res.json();
    if (!rows.length) return false; // alguém alterou entretanto
    state = { uid: auth.user.id, rev: rows[0].rev, hash: h, at: Date.now() };
    write('gl_sync', state);
    return true;
  }

  const summary = (d, when, who) => {
    const lvl = d?.player ? `nível ${d.player.level}, ${d.player.totalXp || 0} XP` : 'sem jogador';
    return `${lvl}; ${(d?.tasks || []).length} tarefas, ${(d?.habits || []).length} hábitos` + (when ? `<br><small>${when}${who ? ' · ' + app.escapeHtml(who) : ''}</small>` : '');
  };

  function askConflict(remote, data) {
    blocked = true;
    setStatus('conflict');
    conflictHtml = `
      <p>Os dados deste aparelho e os da nuvem são diferentes.</p>
      <div class="card" style="padding:10px;margin:8px 0"><b>☁️ Nuvem</b><br>${summary(remote.data, new Date(remote.updated_at).toLocaleString(), remote.device)}</div>
      <div class="card" style="padding:10px;margin:8px 0"><b>📱 Este aparelho</b><br>${summary(data)}</div>
      <p><small>Guardo um backup antes de substituir. Podes restaurá-lo nas Configurações.</small></p>
      <button class="btn btn-primary btn-block" data-sync="use-cloud">Usar a nuvem</button>
      <button class="btn btn-block" style="margin-top:8px" data-sync="keep-local">Manter este aparelho</button>`;
    openSheet('Escolhe que dados manter', conflictHtml);
    return new Promise(resolve => { conflictResolve = resolve; });
  }
  let conflictResolve = null, conflictHtml = '';

  async function sync(manual) {
    if (busy || !auth || !navigator.onLine || (blocked && !manual)) return;
    busy = true; setStatus('syncing');
    try {
      const data = localData() || { player: null }; // aparelho novo, ainda sem dados
      if (state.rebase) { state.hash = hashOf(data); delete state.rebase; write('gl_sync', state); }
      const h = hashOf(data);
      const res = await api(`/rest/v1/app_data?user_id=eq.${auth.user.id}&select=rev,data,device,updated_at`);
      if (!res.ok) throw new Error(res.status === 404 ? 'Falta criar a tabela (schema.sql).' : res.status === 403 ? 'Sem permissão na tabela. Corre as linhas "grant" do schema.sql.' : 'Erro ao receber (' + res.status + ').');
      const remote = (await res.json())[0];
      const hasLocal = !!data.player;
      if (!remote) {
        if (hasLocal) await push(data, 0, h);
      } else if (state.uid === auth.user.id && state.rev === remote.rev) {
        if (h !== state.hash && hasLocal && !(await push(data, remote.rev, h))) { busy = false; return sync(manual); }
      } else if (!hasLocal || (state.uid === auth.user.id && h === state.hash)) {
        return applyRemote(remote);
      } else {
        const choice = await askConflict(remote, data);
        blocked = false; closeSheet();
        if (choice === 'cloud') return applyRemote(remote);
        if (!(await push(data, remote.rev, h))) { busy = false; return sync(manual); }
      }
      lastError = ''; setStatus('ok');
    } catch (e) {
      lastError = e.name === 'TimeoutError' ? 'Ligação lenta. Tenta mais tarde.' : e.message || 'Erro de sincronização.';
      setStatus(navigator.onLine ? 'error' : 'offline');
    } finally { busy = false; }
  }

  function schedule(ms = 4000) {
    if (!auth) return;
    clearTimeout(timer);
    timer = setTimeout(() => sync(false), ms);
    if (status === 'ok') setStatus('pending');
  }

  /* ---------- INTERFACE ---------- */
  let sheet = null;
  function ensureSheet() {
    if (sheet) return sheet;
    sheet = document.createElement('div');
    sheet.className = 'modal-overlay hidden';
    sheet.style.zIndex = 5000;
    sheet.innerHTML = '<div class="modal-box"><div class="modal-header"><h3 id="sync-title"></h3><button class="icon-btn" aria-label="Fechar" data-sync="close">✕</button></div><div class="modal-body" id="sync-body"></div></div>';
    document.body.appendChild(sheet);
    return sheet;
  }
  const openSheet = (title, html) => { ensureSheet().classList.remove('hidden'); document.getElementById('sync-title').textContent = title; document.getElementById('sync-body').innerHTML = html; };
  const closeSheet = () => sheet && sheet.classList.add('hidden');
  const sheetOpen = () => sheet && !sheet.classList.contains('hidden');
  let btn = null;
  function setStatus(s) {
    status = s;
    if (!btn) return;
    const dot = { ok: '🟢', syncing: '🔄', pending: '🟠', offline: '⚪', error: '🔴', conflict: '🟡', off: '' }[s] || '';
    btn.querySelector('.sync-dot').textContent = dot;
    btn.title = { ok: 'Sincronizado', syncing: 'A sincronizar…', pending: 'Alterações por enviar', offline: 'Sem internet', error: lastError, conflict: 'Escolhe que dados manter', off: 'Entrar na conta' }[s] || '';
    if (document.getElementById('sync-status')) renderPanel();
  }

  const esc = s => app.escapeHtml(String(s ?? ''));
  function panelHtml() {
    if (!auth) return `
      <p>Entra para sincronizar os teus dados em todos os aparelhos. Sem internet, a app continua a funcionar.</p>
      <input id="sync-email" type="email" class="input-field" placeholder="Email" autocomplete="email" style="margin-bottom:8px">
      <input id="sync-pass" type="password" class="input-field" placeholder="Senha (mín. 6 caracteres)" autocomplete="current-password" style="margin-bottom:8px">
      <p id="sync-msg" style="color:#ff7675;min-height:1.2em"></p>
      <button class="btn btn-primary btn-block" data-sync="login">Entrar</button>
      <button class="btn btn-block" style="margin-top:8px" data-sync="signup">Criar conta</button>`;
    const label = { ok: '✅ Sincronizado', syncing: '🔄 A sincronizar…', pending: '🟠 Alterações por enviar', offline: '⚪ Sem internet', error: '🔴 ' + esc(lastError), conflict: '🟡 À espera da tua escolha', off: '' }[status] || '';
    return `
      <p>Conta: <b>${esc(auth.user.email)}</b></p>
      <p id="sync-status">${label}${state.at ? '<br><small>Última sincronização: ' + new Date(state.at).toLocaleString() + '</small>' : ''}</p>
      <button class="btn btn-primary btn-block" data-sync="now">Sincronizar agora</button>
      <button class="btn btn-block" style="margin-top:8px" data-sync="logout">Sair da conta</button>
      <p><small>Ao sair, os dados continuam neste aparelho.</small></p>`;
  }
  function renderPanel() {
    if (!sheetOpen() || blocked) return;
    if (!document.getElementById('sync-email')) document.getElementById('sync-body').innerHTML = panelHtml();
  }
  const openPanel = () => blocked
    ? openSheet('Escolhe que dados manter', conflictHtml)
    : openSheet('☁️ Conta e sincronização', panelHtml());

  async function doLogin(create) {
    const email = document.getElementById('sync-email').value.trim();
    const pass = document.getElementById('sync-pass').value;
    const msg = document.getElementById('sync-msg');
    if (!email || !pass) { msg.textContent = 'Preenche o email e a senha.'; return; }
    msg.style.color = ''; msg.textContent = 'A ligar…';
    try {
      await signIn(email, pass, create);
      closeSheet();
      await sync(true);
      if (sheetOpen()) return;
      app.showToast('Conta ligada.', 'success');
    } catch (e) { msg.style.color = '#ff7675'; msg.textContent = navigator.onLine ? e.message : 'Precisas de internet para entrar.'; }
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-sync]');
    if (!t) return;
    const a = t.dataset.sync;
    if (a === 'login') doLogin(false);
    else if (a === 'signup') doLogin(true);
    else if (a === 'now') sync(true);
    else if (a === 'logout') { auth = null; write('gl_auth', null); setStatus('off'); closeSheet(); }
    else if (a === 'close') closeSheet();
    else if (a === 'open') openPanel();
    else if (a === 'use-cloud') conflictResolve?.('cloud');
    else if (a === 'keep-local') conflictResolve?.('local');
  });

  // Cada gravação da app agenda um envio
  const originalSave = app.saveData.bind(app);
  app.saveData = function () { originalSave(); schedule(); };

  document.addEventListener('DOMContentLoaded', () => {
    const bell = document.getElementById('btn-notifications');
    btn = document.createElement('button');
    btn.className = 'icon-btn';
    btn.setAttribute('aria-label', 'Conta e sincronização');
    btn.innerHTML = '<span class="notif-icon">☁️</span><span class="sync-dot" style="position:absolute;right:2px;top:2px;font-size:9px"></span>';
    btn.style.position = 'relative';
    btn.onclick = openPanel;
    bell.parentNode.insertBefore(btn, bell);
    const start = document.getElementById('btn-start-journey');
    if (start) {
      const link = document.createElement('button');
      link.type = 'button';
      link.className = 'btn btn-block';
      link.style.marginTop = '10px';
      link.textContent = '☁️ Já tenho conta';
      link.dataset.sync = 'open';
      start.after(link);
    }
    setStatus(auth ? (navigator.onLine ? 'pending' : 'offline') : 'off');
    setTimeout(() => sync(false), 1500);
  });
  addEventListener('online', () => sync(false));
  addEventListener('offline', () => setStatus(auth ? 'offline' : 'off'));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(false); });
  setInterval(() => { if (!document.hidden) sync(false); }, 60000);
  if (auth && !localStorage.getItem('gl_owner')) localStorage.setItem('gl_owner', auth.user.id);
  window.glSync = { sync: () => sync(true), api, signIn, user: () => auth?.user,
    logout: () => { auth = null; write('gl_auth', null); setStatus('off'); } };
})();
