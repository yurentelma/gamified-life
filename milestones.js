/* GL Milestones — registo de resultados verificáveis e evidências.
   Dados guardados no objeto principal da aplicação e sincronizados com a conta. */
(() => {
  // app.js declara `app` como const global. Em scripts clássicos essa
  // variável é partilhada, mas não é publicada automaticamente em window.
  // Usamos diretamente a variável global, tal como systems.js faz.
  if (typeof app === 'undefined' || !app) return;

  const esc = value => app.escapeHtml(value ?? '');
  const dateLabel = value => {
    if (!value) return 'Sem prazo';
    const d = new Date(value + 'T12:00:00');
    return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('pt-PT');
  };
  const safeUrl = value => {
    const url = String(value || '').trim();
    return /^https?:\/\/[^\s]+$/i.test(url) ? url : '';
  };
  const statusLabel = status => ({
    pending: 'Por começar',
    'in-progress': 'Em progresso',
    completed: 'Concluído'
  }[status] || 'Por começar');

  const ensure = () => {
    if (!Array.isArray(app.data.milestones)) app.data.milestones = [];
  };

  app.renderMilestones = function() {
    ensure();
    const list = app.data.milestones;
    const completed = list.filter(x => x.status === 'completed').length;
    const active = list.filter(x => x.status === 'in-progress').length;
    const today = new Date().toISOString().slice(0, 10);
    const overdue = list.filter(x => x.status !== 'completed' && x.targetDate && x.targetDate < today).length;
    const filter = this.milestoneFilter || 'all';
    const visible = list.filter(x => filter === 'all' || x.status === filter);
    const main = document.getElementById('main-content');

    main.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Marcos</h1>
          <p class="page-subtitle">Regista resultados concretos, acompanha o progresso e guarda provas do que realmente concluíste.</p>
        </div>
        <button class="btn btn-primary" id="gl-milestone-new">＋ Novo marco</button>
      </div>

      <div class="gl-milestone-stats">
        <div class="gl-milestone-stat"><span>Total</span><strong>${list.length}</strong></div>
        <div class="gl-milestone-stat"><span>Em progresso</span><strong>${active}</strong></div>
        <div class="gl-milestone-stat"><span>Concluídos</span><strong>${completed}</strong></div>
        <div class="gl-milestone-stat"><span>Atrasados</span><strong>${overdue}</strong></div>
      </div>

      <div class="gl-milestone-guidance"><strong>Regra:</strong> um marco descreve um resultado que pode ser demonstrado. “Estudar programação” é uma atividade; “publicar uma aplicação funcional” é um marco.</div>

      <div class="gl-milestone-filters" role="group" aria-label="Filtrar marcos">
        <button class="btn btn-sm ${filter === 'all' ? 'btn-primary' : 'btn-outline'}" data-milestone-filter="all">Todos</button>
        <button class="btn btn-sm ${filter === 'pending' ? 'btn-primary' : 'btn-outline'}" data-milestone-filter="pending">Por começar</button>
        <button class="btn btn-sm ${filter === 'in-progress' ? 'btn-primary' : 'btn-outline'}" data-milestone-filter="in-progress">Em progresso</button>
        <button class="btn btn-sm ${filter === 'completed' ? 'btn-primary' : 'btn-outline'}" data-milestone-filter="completed">Concluídos</button>
      </div>

      ${visible.length ? `<div class="gl-milestones-list">${visible.map(m => {
        const area = (app.data.areas || []).find(x => x.id === m.areaId);
        const goal = (app.data.goals || []).find(x => x.id === m.goalId);
        const system = (app.data.systems || []).find(x => x.id === m.systemId);
        const link = safeUrl(m.evidenceUrl);
        const late = m.status !== 'completed' && m.targetDate && m.targetDate < today;
        const pct = m.status === 'completed' ? 100 : m.status === 'in-progress' ? 50 : 0;
        return `<article class="card gl-milestone-card">
          <div class="gl-milestone-card-top">
            <span class="gl-milestone-status ${esc(m.status)}">${statusLabel(m.status)}</span>
            <span class="gl-milestone-date ${late ? 'late' : ''}">${late ? 'Atrasado · ' : ''}${dateLabel(m.targetDate)}</span>
          </div>
          <h3>${esc(m.title)}</h3>
          ${m.description ? `<p class="gl-milestone-description">${esc(m.description)}</p>` : ''}
          ${m.criteria ? `<div class="gl-milestone-criteria"><strong>Critério de conclusão</strong><p>${esc(m.criteria)}</p></div>` : ''}
          <div class="gl-milestone-relations">
            ${area ? `<span>🗺️ ${esc(area.name)}</span>` : ''}
            ${goal ? `<span>🎯 ${esc(goal.name)}</span>` : ''}
            ${system ? `<span>⚙️ ${esc(system.name)}</span>` : ''}
          </div>
          ${m.evidenceNote ? `<div class="gl-milestone-evidence-note">📎 ${esc(m.evidenceNote)}</div>` : ''}
          ${link ? `<a class="gl-milestone-evidence-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Abrir evidência ↗</a>` : ''}
          ${m.status === 'completed' ? `<div class="gl-milestone-completed">Concluído${m.completedAt ? ' em ' + dateLabel(m.completedAt.slice(0,10)) : ''}</div>` : ''}
          <div class="gl-milestone-progress"><span style="width:${pct}%"></span></div>
          <div class="gl-milestone-actions">
            <button class="btn btn-outline btn-sm" data-milestone-edit="${esc(m.id)}">Editar</button>
            ${m.status !== 'completed'
              ? `<button class="btn btn-primary btn-sm" data-milestone-complete="${esc(m.id)}">Marcar concluído</button>`
              : `<button class="btn btn-outline btn-sm" data-milestone-reopen="${esc(m.id)}">Reabrir</button>`}
          </div>
        </article>`;
      }).join('')}</div>` : `<div class="empty-state">
        <div class="empty-icon">🚩</div>
        <h3>${list.length ? 'Nenhum marco neste filtro' : 'Ainda não registaste marcos'}</h3>
        <p>${list.length ? 'Experimenta outro filtro.' : 'Começa por registar um resultado concreto que queres alcançar.'}</p>
        ${list.length ? '' : '<button class="btn btn-primary" id="gl-milestone-empty-new">Criar primeiro marco</button>'}
      </div>`}`;

    const create = () => this.openMilestoneEditor();
    document.getElementById('gl-milestone-new')?.addEventListener('click', create);
    document.getElementById('gl-milestone-empty-new')?.addEventListener('click', create);
    document.querySelectorAll('[data-milestone-filter]').forEach(btn => btn.addEventListener('click', () => {
      this.milestoneFilter = btn.dataset.milestoneFilter;
      this.renderMilestones();
    }));
    document.querySelectorAll('[data-milestone-edit]').forEach(btn => btn.addEventListener('click', () => this.openMilestoneEditor(btn.dataset.milestoneEdit)));
    document.querySelectorAll('[data-milestone-complete]').forEach(btn => btn.addEventListener('click', () => this.setMilestoneStatus(btn.dataset.milestoneComplete, 'completed')));
    document.querySelectorAll('[data-milestone-reopen]').forEach(btn => btn.addEventListener('click', () => this.setMilestoneStatus(btn.dataset.milestoneReopen, 'in-progress')));
  };

  app.setMilestoneStatus = function(id, status) {
    ensure();
    const item = this.data.milestones.find(x => x.id === id);
    if (!item) return;
    item.status = status;
    item.completedAt = status === 'completed' ? new Date().toISOString() : null;
    this.saveData();
    if (status === 'completed') this.showToast('Marco concluído. Resultado registado!', 'success');
    this.renderMilestones();
  };

  app.openMilestoneEditor = function(id) {
    ensure();
    const existing = this.data.milestones.find(x => x.id === id);
    const editing = !!existing;
    const m = existing || {
      title: '', description: '', criteria: '', targetDate: '', status: 'pending',
      areaId: '', goalId: '', systemId: '', evidenceUrl: '', evidenceNote: ''
    };
    const areas = this.data.areas || [];
    const goals = this.data.goals || [];
    const systems = this.data.systems || [];
    this.openModal('gl-milestone-editor', editing ? 'Editar marco' : 'Criar marco', `
      <form id="gl-milestone-form">
        <div class="form-group">
          <label class="field-label" for="gl-milestone-title-input">Resultado que queres alcançar</label>
          <input class="input-field" id="gl-milestone-title-input" maxlength="110" required value="${esc(m.title)}" placeholder="Ex.: Publicar uma aplicação funcional">
        </div>
        <div class="form-group">
          <label class="field-label" for="gl-milestone-description-input">Descrição (opcional)</label>
          <textarea class="input-field" id="gl-milestone-description-input" rows="2" maxlength="500" placeholder="Contexto e importância deste resultado">${esc(m.description)}</textarea>
        </div>
        <div class="form-group">
          <label class="field-label" for="gl-milestone-criteria-input">Critério objetivo de conclusão</label>
          <textarea class="input-field" id="gl-milestone-criteria-input" rows="3" maxlength="700" placeholder="Que prova demonstra que o resultado foi alcançado?">${esc(m.criteria)}</textarea>
        </div>
        <div class="form-group">
          <label class="field-label" for="gl-milestone-date-input">Prazo (opcional)</label>
          <input class="input-field" id="gl-milestone-date-input" type="date" value="${esc(m.targetDate)}">
        </div>
        <div class="form-group">
          <label class="field-label" for="gl-milestone-status-input">Estado</label>
          <select class="input-field" id="gl-milestone-status-input">
            <option value="pending" ${m.status === 'pending' ? 'selected' : ''}>Por começar</option>
            <option value="in-progress" ${m.status === 'in-progress' ? 'selected' : ''}>Em progresso</option>
            <option value="completed" ${m.status === 'completed' ? 'selected' : ''}>Concluído</option>
          </select>
        </div>
        <div class="form-group">
          <label class="field-label" for="gl-milestone-area-input">Área associada</label>
          <select class="input-field" id="gl-milestone-area-input"><option value="">Sem área</option>${areas.map(x => `<option value="${esc(x.id)}" ${m.areaId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
        </div>
        <div class="form-group">
          <label class="field-label" for="gl-milestone-goal-input">Meta associada</label>
          <select class="input-field" id="gl-milestone-goal-input"><option value="">Sem meta</option>${goals.map(x => `<option value="${esc(x.id)}" ${m.goalId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
        </div>
        <div class="form-group">
          <label class="field-label" for="gl-milestone-system-input">Sistema associado</label>
          <select class="input-field" id="gl-milestone-system-input"><option value="">Sem sistema</option>${systems.map(x => `<option value="${esc(x.id)}" ${m.systemId === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
        </div>
        <div class="gl-milestone-evidence-form">
          <h4>Prova do resultado</h4>
          <div class="form-group"><label class="field-label" for="gl-milestone-evidence-url">Link da evidência (opcional)</label><input class="input-field" id="gl-milestone-evidence-url" type="url" value="${esc(m.evidenceUrl)}" placeholder="https://..."></div>
          <div class="form-group"><label class="field-label" for="gl-milestone-evidence-note">Nota ou descrição da evidência</label><textarea class="input-field" id="gl-milestone-evidence-note" rows="2" maxlength="500" placeholder="Ex.: Repositório publicado e demonstração testada.">${esc(m.evidenceNote)}</textarea></div>
        </div>
        <div class="form-actions">
          ${editing ? '<button type="button" class="btn btn-danger" id="gl-milestone-delete">Eliminar</button>' : ''}
          <button type="button" class="btn btn-outline" id="gl-milestone-cancel">Cancelar</button>
          <button type="submit" class="btn btn-primary">${editing ? 'Guardar alterações' : 'Criar marco'}</button>
        </div>
      </form>`);

    document.getElementById('gl-milestone-cancel').onclick = () => this.closeModal();
    const deleteButton = document.getElementById('gl-milestone-delete');
    if (deleteButton) deleteButton.onclick = () => {
      if (!window.confirm('Eliminar este marco? Esta ação não pode ser desfeita.')) return;
      this.data.milestones = this.data.milestones.filter(x => x.id !== id);
      this.saveData(); this.closeModal(); this.renderMilestones();
      this.showToast('Marco eliminado.', 'info');
    };

    document.getElementById('gl-milestone-form').onsubmit = event => {
      event.preventDefault();
      const status = document.getElementById('gl-milestone-status-input').value;
      const evidenceUrl = document.getElementById('gl-milestone-evidence-url').value.trim();
      if (evidenceUrl && !safeUrl(evidenceUrl)) {
        this.showToast('O link deve começar por http:// ou https://.', 'error');
        return;
      }
      const data = {
        title: document.getElementById('gl-milestone-title-input').value.trim(),
        description: document.getElementById('gl-milestone-description-input').value.trim(),
        criteria: document.getElementById('gl-milestone-criteria-input').value.trim(),
        targetDate: document.getElementById('gl-milestone-date-input').value || null,
        status,
        areaId: document.getElementById('gl-milestone-area-input').value || null,
        goalId: document.getElementById('gl-milestone-goal-input').value || null,
        systemId: document.getElementById('gl-milestone-system-input').value || null,
        evidenceUrl,
        evidenceNote: document.getElementById('gl-milestone-evidence-note').value.trim(),
        completedAt: status === 'completed' ? (existing?.completedAt || new Date().toISOString()) : null
      };
      if (!data.title) return;
      if (editing) Object.assign(existing, data, { updatedAt: new Date().toISOString() });
      else this.data.milestones.unshift({ id: this.generateId(), ...data, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
      this.saveData();
      this.closeModal();
      this.renderMilestones();
      this.showToast(editing ? 'Marco atualizado.' : 'Marco criado.', 'success');
    };
  };

  const originalEmptyData = app.emptyData;
  app.emptyData = function() {
    const data = originalEmptyData.call(this);
    if (!Array.isArray(data.milestones)) data.milestones = [];
    return data;
  };
})();
