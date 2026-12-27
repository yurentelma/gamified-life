/* GL Systems — sistemas pessoais configuráveis e versionados.
   Os sistemas organizam metas, tarefas e sessões sem duplicar os registos originais. */
(() => {
  const clone = value => JSON.parse(JSON.stringify(value));
  const dayNames = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
  const esc = value => app.escapeHtml(String(value ?? ''));
  const uid = () => app.generateId();
  const ensure = () => {
    if (!app.data.systems) app.data.systems = [];
  };
  const snapshot = (system, reason) => {
    system.versions ||= [];
    system.versions.push({
      version: system.version || 1,
      date: new Date().toISOString(),
      reason: reason || 'Alteração do sistema',
      snapshot: {
        name: system.name, description: system.description, areaId: system.areaId,
        goalIds: [...(system.goalIds || [])], taskIds: [...(system.taskIds || [])],
        schedule: clone(system.schedule || []), milestones: clone(system.milestones || []), rules: clone(system.rules || {}),
        status: system.status
      }
    });
    system.version = (system.version || 1) + 1;
    system.updatedAt = new Date().toISOString();
  };
  const activeItems = (list, ids) => (list || []).filter(x => (ids || []).includes(x.id));

  app.renderSystems = function() {
    ensure();
    const systems = app.data.systems;
    const main = document.getElementById('main-content');
    const active = systems.filter(s => s.status !== 'paused').length;
    const sessions = systems.reduce((n,s) => n + (s.schedule || []).filter(x => x.active !== false).length, 0);
    main.innerHTML = `
      <div class="page-header">
        <div><h1 class="page-title">GL Systems</h1><p class="page-subtitle">Cria sistemas de funcionamento para transformar objetivos em execução adaptável.</p></div>
        <button class="btn btn-primary" id="gl-system-new">＋ Novo sistema</button>
      </div>
      <div class="gl-system-overview">
        <div class="gl-system-stat"><span>Sistemas ativos</span><strong>${active}</strong></div>
        <div class="gl-system-stat"><span>Sessões semanais</span><strong>${sessions}</strong></div>
        <div class="gl-system-stat"><span>Total de sistemas</span><strong>${systems.length}</strong></div>
      </div>
      <div class="gl-system-guidance"><strong>Princípio:</strong> um sistema organiza o trabalho; não é mais uma lista para alimentar. Mantém poucos sistemas ativos e revê-os semanalmente.</div>
      ${systems.length ? `<div class="gl-systems-grid">${systems.map(s => {
        const goals = activeItems(app.data.goals, s.goalIds);
        const tasks = activeItems(app.data.tasks, s.taskIds);
        const schedule = (s.schedule || []).filter(x => x.active !== false);
        const done = tasks.filter(t => t.status === 'completed').length;
        return `<article class="card gl-system-card">
          <div class="gl-system-card-top"><div><span class="gl-system-status ${s.status === 'paused' ? 'paused' : ''}">${s.status === 'paused' ? 'Pausado' : 'Ativo'}</span><h3>${esc(s.name)}</h3></div><span class="gl-system-version">v${s.version || 1}</span></div>
          <p class="gl-system-description">${esc(s.description || 'Sem descrição.')}</p>
          <div class="gl-system-metrics"><span>🎯 ${goals.length} metas</span><span>✅ ${tasks.length} tarefas (${done} concluídas)</span><span>🗓️ ${schedule.length} sessões/semana</span></div>
          <div class="gl-system-schedule">${schedule.slice(0,4).map(x => `<div><b>${dayNames[x.day] || 'Dia'}</b><span>${esc(x.label || 'Sessão')} · ${esc(x.time || 'Sem hora')} · ${Number(x.duration)||0} min</span></div>`).join('')}${schedule.length > 4 ? `<small>+ ${schedule.length - 4} sessões</small>` : ''}${schedule.length === 0 ? '<small>Sem sessões definidas.</small>' : ''}</div>
          <div class="gl-system-actions"><button class="btn btn-primary btn-sm" data-system-open="${s.id}">Gerir sistema</button><button class="btn btn-outline btn-sm" data-system-toggle="${s.id}">${s.status === 'paused' ? 'Reativar' : 'Pausar'}</button></div>
        </article>`;
      }).join('')}</div>` : `<div class="empty-state"><div class="empty-icon">⚙️</div><h3>Ainda não tens sistemas</h3><p>Cria o primeiro para organizar uma área importante da tua vida.</p><button class="btn btn-primary" id="gl-system-empty-new">Criar primeiro sistema</button></div>`}`;
    const create = () => this.openSystemEditor();
    document.getElementById('gl-system-new')?.addEventListener('click', create);
    document.getElementById('gl-system-empty-new')?.addEventListener('click', create);
    document.querySelectorAll('[data-system-open]').forEach(b => b.addEventListener('click', () => this.renderSystemDetail(b.dataset.systemOpen)));
    document.querySelectorAll('[data-system-toggle]').forEach(b => b.addEventListener('click', () => {
      const s = app.data.systems.find(x => x.id === b.dataset.systemToggle); if (!s) return;
      snapshot(s, s.status === 'paused' ? 'Sistema reativado' : 'Sistema pausado');
      s.status = s.status === 'paused' ? 'active' : 'paused';
      app.saveData(); app.renderSystems();
    }));
  };

  app.openSystemEditor = function(systemId) {
    ensure();
    const existing = app.data.systems.find(s => s.id === systemId);
    const editing = !!existing;
    const s = existing || { name:'', description:'', areaId:'', goalIds:[], taskIds:[], schedule:[], milestones:[], rules:{ missed:'reschedule' } };
    const areas = app.data.areas || [];
    const goals = app.data.goals || [];
    const tasks = app.data.tasks || [];
    this.openModal('gl-system', editing ? 'Editar sistema' : 'Criar sistema', `
      <form id="gl-system-form">
        <div class="form-group"><label class="field-label">Nome</label><input class="input-field" id="gl-sys-name" maxlength="70" required value="${esc(s.name)}" placeholder="Ex.: Desenvolvimento tecnológico"></div>
        <div class="form-group"><label class="field-label">Finalidade</label><textarea class="input-field" id="gl-sys-description" rows="3" placeholder="Que resultado este sistema pretende produzir?">${esc(s.description)}</textarea></div>
        <div class="form-group"><label class="field-label">Área associada</label><select class="input-field" id="gl-sys-area"><option value="">Sem área</option>${areas.map(a => `<option value="${a.id}" ${s.areaId === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>
        <div class="form-group"><label class="field-label">Metas associadas</label><div class="gl-system-checklist">${goals.length ? goals.map(g => `<label><input type="checkbox" name="gl-sys-goal" value="${g.id}" ${(s.goalIds||[]).includes(g.id) ? 'checked' : ''}> ${esc(g.name)}</label>`).join('') : '<small>Cria metas na página Metas para as associar aqui.</small>'}</div></div>
        <div class="form-group"><label class="field-label">Tarefas associadas</label><div class="gl-system-checklist">${tasks.length ? tasks.map(t => `<label><input type="checkbox" name="gl-sys-task" value="${t.id}" ${(s.taskIds||[]).includes(t.id) ? 'checked' : ''}> ${esc(t.title)}</label>`).join('') : '<small>Não existem tarefas para associar.</small>'}</div></div>
        <div class="form-group"><label class="field-label">Quando uma sessão é perdida</label><select class="input-field" id="gl-sys-missed"><option value="reschedule" ${(s.rules?.missed||'reschedule')==='reschedule'?'selected':''}>Sugerir reagendamento</option><option value="skip" ${s.rules?.missed==='skip'?'selected':''}>Registar como não realizada</option><option value="review" ${s.rules?.missed==='review'?'selected':''}>Enviar para revisão semanal</option></select></div>
        <div class="form-actions"><button type="button" class="btn btn-outline" id="gl-sys-cancel">Cancelar</button><button type="submit" class="btn btn-primary">${editing?'Guardar alterações':'Criar sistema'}</button></div>
      </form>`);
    document.getElementById('gl-sys-cancel').onclick = () => this.closeModal();
    document.getElementById('gl-system-form').onsubmit = e => {
      e.preventDefault();
      const data = {
        name: document.getElementById('gl-sys-name').value.trim(),
        description: document.getElementById('gl-sys-description').value.trim(),
        areaId: document.getElementById('gl-sys-area').value || null,
        goalIds: [...document.querySelectorAll('[name="gl-sys-goal"]:checked')].map(x=>x.value),
        taskIds: [...document.querySelectorAll('[name="gl-sys-task"]:checked')].map(x=>x.value),
        rules: { missed: document.getElementById('gl-sys-missed').value }
      };
      if (!data.name) return;
      if (editing) { snapshot(existing, 'Configuração geral alterada'); Object.assign(existing, data); }
      else app.data.systems.unshift({ id:uid(), ...data, schedule:[], milestones:[], status:'active', version:1, versions:[], createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() });
      app.saveData(); this.closeModal(); this.renderSystems();
      this.showToast(editing ? 'Sistema atualizado.' : 'Sistema criado.', 'success');
    };
  };

  app.renderSystemDetail = function(systemId) {
    ensure();
    const s = app.data.systems.find(x=>x.id===systemId); if (!s) return this.renderSystems();
    const goals = activeItems(app.data.goals,s.goalIds), tasks = activeItems(app.data.tasks,s.taskIds);
    const schedule = s.schedule || [], milestones = s.milestones || [];
    const versions = (s.versions || []).slice().reverse();
    document.getElementById('main-content').innerHTML = `
      <div class="page-header"><div><button class="btn btn-outline btn-sm" id="gl-sys-back">← Sistemas</button><h1 class="page-title">${esc(s.name)}</h1><p class="page-subtitle">${esc(s.description)}</p></div><button class="btn btn-outline" id="gl-sys-edit">Editar</button></div>
      <div class="gl-system-detail-grid">
        <section class="card"><h3>Estrutura e resultados</h3><p class="field-hint">As ligações apontam para registos existentes, sem duplicar metas ou tarefas.</p><h4>Metas (${goals.length})</h4>${goals.length?goals.map(g=>`<div class="gl-system-linked">🎯 ${esc(g.name)}</div>`).join(''):'<p class="field-hint">Nenhuma meta associada.</p>'}<h4>Tarefas (${tasks.length})</h4>${tasks.length?tasks.map(t=>`<div class="gl-system-linked">☐ ${esc(t.title)} <small>${t.status==='completed'?'Concluída':'Pendente'}</small></div>`).join(''):'<p class="field-hint">Nenhuma tarefa associada.</p>'}<button class="btn btn-outline btn-sm" id="gl-sys-task-add">＋ Criar tarefa neste sistema</button></section>
        <section class="card"><div class="page-header-row"><h3>Agenda semanal</h3><button class="btn btn-primary btn-sm" id="gl-sys-session-add">＋ Sessão</button></div>
          ${schedule.length ? `<div class="gl-system-schedule">${schedule.slice().sort((a,b)=>a.day-b.day || (a.time||'').localeCompare(b.time||'')).map(x=>`<div><b>${dayNames[x.day]}</b><span>${esc(x.label)} · ${esc(x.time || 'Sem hora')} · ${x.duration} min</span><button class="item-delete-btn" data-sys-session-edit="${x.id}" aria-label="Editar sessão">✎</button><button class="item-delete-btn" data-sys-session-delete="${x.id}" aria-label="Remover sessão">×</button></div>`).join('')}</div>` : '<p class="field-hint">Define sessões flexíveis para distribuir o trabalho durante a semana.</p>'}
        </section>
        <section class="card"><div class="page-header-row"><h3>Etapas e marcos</h3><button class="btn btn-primary btn-sm" id="gl-sys-milestone-add">＋ Etapa</button></div>
          ${milestones.length ? milestones.map(m=>`<div class="gl-system-linked"><label><input type="checkbox" data-sys-milestone-toggle="${m.id}" ${m.status==='completed'?'checked':''}> ${esc(m.title)}</label><small>${m.dueDate ? esc(m.dueDate) : 'Sem prazo'}</small></div>`).join('') : '<p class="field-hint">Divide um resultado grande em etapas verificáveis.</p>'}
        </section>
      </div>
      <section class="card gl-system-history"><h3>Histórico de alterações</h3><p class="field-hint">As alterações estruturais ficam registadas para poderes acompanhar a evolução do sistema.</p>${versions.length?versions.map(v=>`<div class="gl-system-version-row"><b>v${v.version}</b><span>${esc(v.reason)}</span><small>${new Date(v.date).toLocaleString()}</small></div>`).join(''):'<p class="field-hint">Ainda não existem alterações registadas.</p>'}</section>`;
    document.getElementById('gl-sys-back').onclick=()=>this.renderSystems();
    document.getElementById('gl-sys-edit').onclick=()=>this.openSystemEditor(systemId);
    document.getElementById('gl-sys-session-add').onclick=()=>this.openSystemSessionEditor(systemId);
    document.getElementById('gl-sys-task-add').onclick=()=>this.openSystemTaskEditor(systemId);
    document.getElementById('gl-sys-milestone-add').onclick=()=>this.openSystemMilestoneEditor(systemId);
    document.querySelectorAll('[data-sys-session-edit]').forEach(b=>b.onclick=()=>this.openSystemSessionEditor(systemId,b.dataset.sysSessionEdit));
    document.querySelectorAll('[data-sys-milestone-toggle]').forEach(b=>b.onchange=()=>{
      const m=milestones.find(x=>x.id===b.dataset.sysMilestoneToggle); if(!m)return;
      snapshot(s,'Estado de uma etapa alterado'); m.status=b.checked?'completed':'pending'; app.saveData(); this.renderSystemDetail(systemId);
    });
    document.querySelectorAll('[data-sys-session-delete]').forEach(b=>b.onclick=()=>{
      const idx=schedule.findIndex(x=>x.id===b.dataset.sysSessionDelete); if(idx<0)return;
      snapshot(s,'Sessão semanal removida'); schedule.splice(idx,1); app.saveData(); this.renderSystemDetail(systemId);
    });
  };

  app.openSystemSessionEditor = function(systemId, sessionId) {
    const s=app.data.systems.find(x=>x.id===systemId); if(!s)return;
    const existing=(s.schedule||[]).find(x=>x.id===sessionId), editing=!!existing;
    this.openModal('gl-system-session',editing?'Editar sessão semanal':'Nova sessão semanal',`
      <form id="gl-system-session-form">
        <div class="form-group"><label class="field-label">Nome da sessão</label><input id="gl-session-label" class="input-field" required maxlength="60" value="${esc(existing?.label || '')}" placeholder="Ex.: Prática de programação"></div>
        <div class="form-group"><label class="field-label">Dia</label><select id="gl-session-day" class="input-field">${dayNames.map((d,i)=>`<option value="${i}" ${Number(existing?.day)===i?'selected':''}>${d}</option>`).join('')}</select></div>
        <div class="form-group"><label class="field-label">Hora de início (opcional)</label><input id="gl-session-time" class="input-field" type="time" value="${esc(existing?.time || '')}"></div>
        <div class="form-group"><label class="field-label">Duração prevista (minutos)</label><input id="gl-session-duration" class="input-field" type="number" min="5" max="480" value="${Number(existing?.duration)||60}" required></div>
        <div class="form-actions"><button type="button" class="btn btn-outline" id="gl-session-cancel">Cancelar</button><button type="submit" class="btn btn-primary">${editing?'Guardar sessão':'Adicionar sessão'}</button></div>
      </form>`);
    document.getElementById('gl-session-cancel').onclick=()=>this.closeModal();
    document.getElementById('gl-system-session-form').onsubmit=e=>{
      e.preventDefault();
      const duration=Number(document.getElementById('gl-session-duration').value);
      if(!Number.isFinite(duration)||duration<5||duration>480)return this.showToast('A duração deve estar entre 5 e 480 minutos.','error');
      snapshot(s,editing?'Sessão semanal editada':'Sessão semanal adicionada');
      const data={label:document.getElementById('gl-session-label').value.trim(),day:Number(document.getElementById('gl-session-day').value),time:document.getElementById('gl-session-time').value,duration,active:true};
      if(editing) Object.assign(existing,data); else s.schedule.push({id:uid(),...data});
      app.saveData(); this.closeModal(); this.renderSystemDetail(systemId);
    };
  };

  app.openSystemMilestoneEditor = function(systemId) {
    const s=app.data.systems.find(x=>x.id===systemId); if(!s)return;
    this.openModal('gl-system-milestone','Nova etapa ou marco',`
      <form id="gl-system-milestone-form">
        <div class="form-group"><label class="field-label">Resultado verificável</label><input id="gl-milestone-title" class="input-field" required maxlength="100" placeholder="Ex.: Protótipo do sensor a funcionar"></div>
        <div class="form-group"><label class="field-label">Data-alvo (opcional)</label><input id="gl-milestone-date" class="input-field" type="date"></div>
        <div class="form-group"><label class="field-label">Critério de conclusão</label><textarea id="gl-milestone-notes" class="input-field" rows="2" placeholder="Como saberei que esta etapa está realmente concluída?"></textarea></div>
        <div class="form-actions"><button type="button" class="btn btn-outline" id="gl-milestone-cancel">Cancelar</button><button type="submit" class="btn btn-primary">Adicionar etapa</button></div>
      </form>`);
    document.getElementById('gl-milestone-cancel').onclick=()=>this.closeModal();
    document.getElementById('gl-system-milestone-form').onsubmit=e=>{
      e.preventDefault(); snapshot(s,'Etapa adicionada'); s.milestones||=[];
      s.milestones.push({id:uid(),title:document.getElementById('gl-milestone-title').value.trim(),dueDate:document.getElementById('gl-milestone-date').value||null,notes:document.getElementById('gl-milestone-notes').value.trim(),status:'pending',createdAt:new Date().toISOString()});
      app.saveData(); this.closeModal(); this.renderSystemDetail(systemId);
    };
  };

  app.openSystemTaskEditor = function(systemId) {
    const s=app.data.systems.find(x=>x.id===systemId); if(!s)return;
    this.openModal('gl-system-task','Nova tarefa do sistema',`
      <form id="gl-system-task-form">
        <div class="form-group"><label class="field-label">Tarefa</label><input id="gl-task-title" class="input-field" required maxlength="100" placeholder="Resultado ou próxima ação concreta"></div>
        <div class="form-group"><label class="field-label">Prazo</label><input id="gl-task-date" class="input-field" type="date"></div>
        <div class="form-group"><label class="field-label">Prioridade</label><select id="gl-task-priority" class="input-field"><option value="alta">Alta</option><option value="media" selected>Média</option><option value="baixa">Baixa</option></select></div>
        <div class="form-actions"><button type="button" class="btn btn-outline" id="gl-task-cancel">Cancelar</button><button type="submit" class="btn btn-primary">Criar tarefa</button></div>
      </form>`);
    document.getElementById('gl-task-cancel').onclick=()=>this.closeModal();
    document.getElementById('gl-system-task-form').onsubmit=e=>{
      e.preventDefault();
      const task={id:uid(),title:document.getElementById('gl-task-title').value.trim(),description:'Criada a partir do sistema '+s.name,areaId:s.areaId||null,subjectId:null,priority:document.getElementById('gl-task-priority').value,dueDate:document.getElementById('gl-task-date').value||null,status:'pending',completedAt:null,systemId:s.id};
      app.data.tasks.unshift(task); s.taskIds||=[]; s.taskIds.push(task.id); snapshot(s,'Tarefa adicionada ao sistema');
      app.saveData(); this.closeModal(); this.renderSystemDetail(systemId); this.showToast('Tarefa criada e associada.','success');
    };
  };

  // Migração não destrutiva: mantém todos os dados antigos.
  const originalLoadData=app.loadData;
  app.loadData=function(){ originalLoadData.call(this); ensure(); };
  const originalEmptyData=app.emptyData;
  app.emptyData=function(){ const data=originalEmptyData.call(this); data.systems=[]; return data; };
  const originalNavigate=app.navigate;
  app.navigate=function(page){ if(page==='systems'){ this.currentPage=page; document.querySelectorAll('.nav-item,.sidebar-link').forEach(el=>el.classList.toggle('active',el.dataset.page===page)); this.renderSystems(); return; } return originalNavigate.call(this,page); };
})();
