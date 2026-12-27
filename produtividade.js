/* Produtividade: Foco do dia (3 prioridades + cronómetro por tarefa),
   tarefas recorrentes e captura rápida por voz. */
(() => {
  const esc = s => app.escapeHtml(String(s ?? ''));
  const iso = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const TIMER = 'gl_focus_timer';
  const readTimer = () => { try { return JSON.parse(localStorage.getItem(TIMER)); } catch { return null; } };

  /* ---------- TAREFAS RECORRENTES ---------- */
  const getTaskForm = app.getTaskForm.bind(app);
  app.getTaskForm = () => getTaskForm().replace('<div class="form-actions">', `
        <div class="form-group">
          <label class="field-label" for="task-repeat">Repetir</label>
          <select id="task-repeat" class="input-field">
            <option value="">Não repetir</option>
            <option value="daily">Todos os dias</option>
            <option value="weekly">Todas as semanas</option>
            <option value="monthly">Todos os meses</option>
          </select>
        </div>
        <div class="form-actions">`);

  const submit = app.handleFormSubmit.bind(app);
  app.handleFormSubmit = function (type) {
    const repeat = type === 'task' ? document.getElementById('task-repeat')?.value : '';
    const before = this.data.tasks.length;
    submit(type);
    if (repeat && this.data.tasks.length > before) {
      this.data.tasks[this.data.tasks.length - 1].repeat = repeat;
      this.saveData();
    }
  };

  function nextDate(task) {
    const d = new Date((task.dueDate && task.dueDate > iso() ? task.dueDate : iso()) + 'T12:00:00');
    if (task.repeat === 'weekly') d.setDate(d.getDate() + 7);
    else if (task.repeat === 'monthly') d.setMonth(d.getMonth() + 1);
    else d.setDate(d.getDate() + 1);
    return iso(d);
  }

  const toggle = app.toggleTaskStatus.bind(app);
  app.toggleTaskStatus = function (id) {
    const t = this.data.tasks.find(x => x.id === id);
    const completing = t && t.status !== 'completed';
    toggle(id);
    if (completing && t.repeat && !t.repeatSpawned) {
      t.repeatSpawned = true;
      this.data.tasks.push({ id: this.generateId(), title: t.title, description: t.description || '', areaId: t.areaId,
        subjectId: t.subjectId || null, priority: t.priority, dueDate: nextDate(t), repeat: t.repeat,
        status: 'pending', completedAt: null });
      this.saveData();
      this.showToast('Próxima repetição criada.', 'info');
      if (this.currentPage === 'tasks') this.renderTasks();
      if (this.currentPage === 'dashboard') this.renderDashboard();
    }
  };

  /* ---------- FOCO DO DIA ---------- */
  function focus() {
    const d = app.data;
    if (!d.focus || d.focus.date !== iso()) d.focus = { date: iso(), ids: [] };
    if (!d.focusLog) d.focusLog = {};
    return d.focus;
  }

  const rank = t => ({ alta: 0, media: 1, baixa: 2 }[t.priority] ?? 1);
  function pending() {
    return app.data.tasks.filter(t => t.status !== 'completed').sort((a, b) =>
      rank(a) - rank(b) || (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  }

  function stopTimer() {
    const run = readTimer();
    if (!run) return;
    localStorage.removeItem(TIMER);
    const minutes = Math.round((Date.now() - run.start) / 6e4);
    const task = app.data.tasks.find(t => t.id === run.id);
    if (task && minutes > 0) {
      task.focusMinutes = (task.focusMinutes || 0) + minutes;
      focus();
      app.data.focusLog[iso()] = (app.data.focusLog[iso()] || 0) + minutes;
      app.showToast(`+${minutes} min de foco`, 'success');
    }
    app.saveData();
  }

  function card() {
    const f = focus(), run = readTimer();
    const items = f.ids.map(id => app.data.tasks.find(t => t.id === id)).filter(Boolean);
    const rows = items.map(t => {
      const done = t.status === 'completed', running = run && run.id === t.id;
      return `<div style="display:flex;align-items:center;gap:6px;padding:8px 0;border-top:1px solid var(--border-subtle)">
        <button class="icon-btn" data-focus="done" data-id="${t.id}" aria-label="Concluir">${done ? '✅' : '⬜'}</button>
        <div style="flex:1;min-width:0">
          <div style="overflow-wrap:anywhere;${done ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(t.title)}</div>
          <small style="color:var(--text-muted)">⏱ ${t.focusMinutes || 0} min${running ? ' · <b data-focus-clock></b>' : ''}</small>
        </div>
        ${done ? '' : `<button class="icon-btn" data-focus="${running ? 'stop' : 'play'}" data-id="${t.id}" aria-label="${running ? 'Parar' : 'Iniciar'}">${running ? '⏹' : '▶'}</button>`}
        <button class="icon-btn" data-focus="remove" data-id="${t.id}" aria-label="Remover">✕</button>
      </div>`;
    }).join('');
    const full = items.length >= 3;
    return `<div id="focus-card" style="background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:16px;padding:14px;margin:0 0 14px">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <h3 style="margin:0">🎯 Foco de hoje</h3><small style="color:var(--text-muted)">${items.filter(t => t.status === 'completed').length}/${items.length || 3}</small>
      </div>
      ${rows || '<p style="color:var(--text-secondary);margin:8px 0">Escolhe até 3 tarefas que fazem o teu dia valer a pena.</p>'}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
        ${full ? '' : '<button class="btn btn-outline" data-focus="pick-open">+ Escolher</button><button class="btn btn-outline" data-focus="suggest">✨ Sugerir</button>'}
        <button class="btn btn-outline" data-focus="review">📊 Revisão semanal</button>
      </div></div>`;
  }

  const dashboard = app.renderDashboard.bind(app);
  app.renderDashboard = function () {
    dashboard();
    const head = document.querySelector('#main-content .page-header');
    if (head) head.insertAdjacentHTML('afterend', card());
    tick();
  };

  function tick() {
    const run = readTimer();
    document.querySelectorAll('[data-focus-clock]').forEach(el => {
      const s = run ? Math.floor((Date.now() - run.start) / 1000) : 0;
      el.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    });
  }
  setInterval(tick, 1000);

  const refresh = () => { app.saveData(); if (app.currentPage === 'dashboard') app.renderDashboard(); };

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-focus]');
    if (!b) return;
    const a = b.dataset.focus, id = b.dataset.id, f = focus();
    if (a === 'done') app.toggleTaskStatus(id);
    else if (a === 'play') { stopTimer(); localStorage.setItem(TIMER, JSON.stringify({ id, start: Date.now() })); refresh(); }
    else if (a === 'stop') { stopTimer(); refresh(); }
    else if (a === 'remove') { if (readTimer()?.id === id) stopTimer(); f.ids = f.ids.filter(x => x !== id); refresh(); }
    else if (a === 'suggest') {
      pending().filter(t => !f.ids.includes(t.id)).slice(0, 3 - f.ids.length).forEach(t => f.ids.push(t.id));
      refresh();
    } else if (a === 'pick-open') {
      const list = pending().filter(t => !f.ids.includes(t.id)).slice(0, 30);
      app.openModal('focus-pick', 'Escolher tarefa', list.length
        ? list.map(t => `<button class="btn btn-outline btn-block" style="margin-bottom:8px;text-align:left" data-focus="pick" data-id="${t.id}">${esc(t.title)}</button>`).join('')
        : '<p>Não há tarefas pendentes. Cria uma primeiro.</p>');
    } else if (a === 'pick') {
      if (f.ids.length < 3 && !f.ids.includes(id)) f.ids.push(id);
      app.closeModal(); refresh();
    } else if (a === 'review') window.glAI?.review();
  });

  /* ---------- CAPTURA POR VOZ ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const send = document.getElementById('btn-assistant-send');
    const input = document.getElementById('assistant-input');
    if (!Rec || !send || !input) return; // navegador sem reconhecimento de voz: usa o microfone do teclado
    const mic = document.createElement('button');
    mic.type = 'button';
    mic.className = 'icon-btn';
    mic.setAttribute('aria-label', 'Falar');
    mic.textContent = '🎙️';
    send.before(mic);
    let rec = null;
    mic.onclick = () => {
      if (rec) { rec.stop(); return; }
      rec = new Rec();
      rec.lang = 'pt-PT';
      rec.interimResults = true;
      let text = '';
      rec.onresult = ev => { text = [...ev.results].map(r => r[0].transcript).join(' '); input.value = text; };
      rec.onerror = ev => { if (ev.error === 'not-allowed') app.showToast('Permite o microfone no navegador.', 'error'); };
      rec.onend = () => { rec = null; mic.textContent = '🎙️'; if (text.trim()) send.click(); };
      mic.textContent = '⏹️';
      rec.start();
    };
  });
})();
