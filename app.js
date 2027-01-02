/* ═══════════════════════════════════════════════════════════
   GAMIFIED LIFE — APP.JS
   PARTE 1: Estrutura base, login, XP/nível, modais, toasts
   ═══════════════════════════════════════════════════════════ */

const app = {

  data: null,
  currentPage: 'dashboard',
  audioCtx: null,
  taskFilter: 'all',
  goalFilter: 'all',
  pendingGoalIdForMission: null,
  overdueCheckInterval: null,
  tempSelectedDays: [],
  pomodoroIntervalId: null,
  pomodoroFocusStartedAt: null,
  freeTimerSeconds: 0,
  freeTimerRunning: false,
  freeTimerInterval: null,
  freeTimerAreaId: null,
  freeTimerSubjectId: null,
  freeTimerStartedAt: null,
  pendingSubjectIdForGrade: null,
  pendingSubjectIdForWork: null,
  pendingFinanceGoalId: null,
  financeFilter: 'all',
  tempSubjectIdForTask: null,
  calendarViewDate: null,
  selectedCalendarDate: null,
  editingAreaId: null,
  editingHabitId: null,
  editingRoutineId: null,
  editingSkillNodeId: null,
  expandedSkillNodes: new Set(),
  assistantGreeted: false,
  assistantTypingTimeout: null,
  assistantFabJustDragged: false,
  editingStudyPlanBlockId: null,
  studyPlanDayFilter: new Date().getDay(),
  planningView: { level: 'years', yearId: null, seasonId: null, monthId: null, weekId: null, dayId: null },
  planningEditing: null,
  expandedLists: {},

  /* ---------- INIT ---------- */
  init() {
    this.loadData();

    if (this.data && this.data.pomodoro) {
      this.data.pomodoro.running = false;
      if (typeof this.data.pomodoro.areaId === 'undefined') this.data.pomodoro.areaId = null;
    }

    if (this.data && this.data.player) {
      this.showInitialScreen(true);

      if (this.data.settings) {
        document.body.classList.toggle('light-mode', !this.data.settings.darkMode);
      }

      if (!this.data.achievements || this.data.achievements.length === 0) {
        this.data.achievements = this.getDefaultAchievements();
      }
      if (!this.data.diaryEntries) this.data.diaryEntries = [];
      if (!this.data.reflections) this.data.reflections = [];
      if (!this.data.timelineLog) this.data.timelineLog = [];
      if (!this.data.finance) this.data.finance = { transactions: [], goals: [] };
      if (!this.data.finance.transactions) this.data.finance.transactions = [];
      if (!this.data.finance.goals) this.data.finance.goals = [];
      if (this.data.pomodoro && this.data.pomodoro.subjectId === undefined) this.data.pomodoro.subjectId = null;
      if (this.data.dailyMission === undefined) this.data.dailyMission = null;
      if (!this.data.skillTrees) this.data.skillTrees = [];
      if (!this.data.contextualEventsLog) this.data.contextualEventsLog = { date: '', shownKeys: [] };
      if (this.data.pendingAssistantMessage === undefined) this.data.pendingAssistantMessage = null;
      if (this.data.lastRandomEventDate === undefined) this.data.lastRandomEventDate = null;
      if (!this.data.studyPlan) this.data.studyPlan = { blocks: [] };
      if (!this.data.studyPlan.blocks) this.data.studyPlan.blocks = [];
      if (!this.data.planning) this.data.planning = { years: [] };
      if (!this.data.planning.years) this.data.planning.years = [];
      if (this.data.settings.showPageIntros === undefined) this.data.settings.showPageIntros = true;
      if (!this.data.dismissedPageIntros) this.data.dismissedPageIntros = [];
      if (this.data.player.xpMultiplier === undefined) this.data.player.xpMultiplier = null;
      if (this.data.player.xpMultiplierExpiry === undefined) this.data.player.xpMultiplierExpiry = null;
      if (typeof this.data.player.hp !== 'number') {
        this.data.player.hp = 100;
        this.data.player.hpMax = 100;
        this.data.player.lastActiveDate = new Date().toDateString();
      }
      this.checkHpDecay();
      if (typeof this.data.player.coins !== 'number') this.data.player.coins = 0;
      if (!this.data.player.inventory) this.data.player.inventory = [];
      if (!this.data.settings.accentColor) this.data.settings.accentColor = '#6c5ce7';

      this.applyAccentColor(this.data.settings.accentColor);

      this.checkLoginStreak();
      this.checkDailyHabits();
      this.initWeeklyData();
      if (this.data.pomodoro) this.data.pomodoro.running = false;
      this.checkAchievements();
      this.checkTitleUnlocks();
      this.maybeCreateDailyBackup();
      this.generateDailyMission();
      this.checkDailyMissionProgress();
      this.generateRandomEvent();
      this.checkContextualEvents();
      this.saveData();
      this.updateUI();
      this.navigate('dashboard');
      this.checkOverdueItems();
      this.updateAssistantBadge();
      this.overdueCheckInterval = setInterval(() => {
        this.checkOverdueItems();
        this.checkDailyHabits();
        this.checkAchievements();
        this.checkDailyMissionProgress();
        this.checkContextualEvents();
        this.updateAssistantBadge();
      }, 60000);
    } else {
      this.showInitialScreen(false);
    }

    this.setupEventListeners();
  },

  /* ---------- ESTRUTURA DE DADOS VAZIA ---------- */
  emptyData() {
    return {
      player: null,
      areas: [],
      goals: [],
      tasks: [],
      habits: [],
      subjects: [],
      studySessions: [],
      diaryEntries: [],
      reflections: [],
      routines: [],
      routineHistory: {},
      achievements: [],
      notifications: [],
      settings: { notifications: true, darkMode: true, accentColor: '#6c5ce7', assistantFabPosition: null, showPageIntros: true },
      loginStreak: { current: 0, best: 0, lastLogin: null, claimedToday: false },
      pomodoro: { mode: 'focus', workTime: 25, breakTime: 5, currentTime: 25 * 60, running: false, interval: null, cycles: 0, areaId: null, subjectId: null },
      weeklyData: [],
      timelineLog: [],
      finance: { transactions: [], goals: [] },
      dailyMission: null,
      skillTrees: [],
      contextualEventsLog: { date: '', shownKeys: [] },
      pendingAssistantMessage: null,
      lastRandomEventDate: null,
      studyPlan: { blocks: [] },
      planning: { years: [] }
    };
  },

  /* ---------- PERSISTÊNCIA ---------- */
  saveData() {
    try {
      localStorage.setItem('gamifiedLifeData', JSON.stringify(this.data));
    } catch (e) {
      console.error('Erro ao salvar dados:', e);
      this.showToast('Não foi possível salvar os dados.', 'error');
    }
  },

  loadData() {
    try {
      const raw = localStorage.getItem('gamifiedLifeData');
      this.data = raw ? JSON.parse(raw) : this.emptyData();
    } catch (e) {
      console.error('Erro ao carregar dados:', e);
      this.data = this.emptyData();
    }
  },

  /* ---------- CRIAÇÃO DE JOGADOR ---------- */
  createPlayer(name, avatar) {
    this.data = this.emptyData();
    this.data.player = {
      name: name.trim() || 'Jogador',
      avatar: avatar,
      level: 1,
      xp: 0,
      totalXp: 0,
      title: 'Novato',
      titles: ['Novato'],
      medals: [],
      badges: [],
      coins: 0,
      inventory: [],
      hp: 100,
      hpMax: 100,
      lastActiveDate: new Date().toDateString(),
      xpMultiplier: null,
      xpMultiplierExpiry: null
    };

    // Áreas iniciais pré-criadas (apenas as áreas padrão do sistema)
    this.data.areas = [
      { id: this.generateId(), name: 'Educação', icon: '📚', color: '#6c5ce7', level: 1, xp: 0, totalXp: 0 },
      { id: this.generateId(), name: 'Saúde', icon: '💪', color: '#00b894', level: 1, xp: 0, totalXp: 0 }
    ];

    this.data.loginStreak = { current: 1, best: 1, lastLogin: new Date().toDateString(), claimedToday: true };
    this.data.achievements = this.getDefaultAchievements();

    this.saveData();
    this.showInitialScreen(true);
    this.updateUI();
    this.navigate('dashboard');
    this.showToast(`Bem-vindo(a), ${this.data.player.name}! Sua jornada começa agora.`, 'success');
  },

  /* ---------- TROCA DE TELA ---------- */
  showInitialScreen(hasPlayer) {
    const loginScreen = document.getElementById('screen-login');
    const appScreen = document.getElementById('screen-app');
    if (hasPlayer) {
      loginScreen.classList.add('hidden');
      appScreen.classList.remove('hidden');
    } else {
      loginScreen.classList.remove('hidden');
      appScreen.classList.add('hidden');
    }
  },

  /* ---------- EVENT LISTENERS ---------- */
  setupEventListeners() {
    // Avatar selector
    const avatarButtons = document.querySelectorAll('.avatar-option');
    avatarButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        avatarButtons.forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        this.playSound('click');
      });
    });

    // Formulário de login
    const loginForm = document.getElementById('form-login');
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameInput = document.getElementById('input-player-name');
      const selected = document.querySelector('.avatar-option.selected');
      const avatar = selected ? selected.dataset.avatar : '🧙‍♂️';
      const name = nameInput.value.trim();
      if (!name) {
        this.showToast('Digite um nome para o seu personagem.', 'error');
        return;
      }
      this.playSound('levelup');
      this.createPlayer(name, avatar);
    });

    // Menu hamburger / sidebar
    document.getElementById('btn-menu').addEventListener('click', () => this.toggleSidebar());
    document.getElementById('sidebar-overlay').addEventListener('click', () => this.toggleSidebar(false));

    document.querySelectorAll('.sidebar-link').forEach(link => {
      link.addEventListener('click', () => {
        this.navigate(link.dataset.page);
        this.toggleSidebar(false);
      });
    });

    // Notificações
    document.getElementById('btn-notifications').addEventListener('click', () => this.toggleNotifications());
    document.getElementById('notif-overlay').addEventListener('click', () => this.toggleNotifications(false));
    document.getElementById('btn-clear-notifs').addEventListener('click', () => this.clearNotifications());

    // Bottom nav
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', () => this.navigate(item.dataset.page));
    });

    // Modal genérico
    document.getElementById('btn-modal-close').addEventListener('click', () => this.closeModal());
    document.getElementById('modal-overlay').addEventListener('click', (e) => {
      if (e.target.id === 'modal-overlay') this.closeModal();
    });

    // Level up modal
    document.getElementById('btn-levelup-close').addEventListener('click', () => this.closeLevelUp());
    document.getElementById('levelup-overlay').addEventListener('click', (e) => {
      if (e.target.id === 'levelup-overlay') this.closeLevelUp();
    });

    // Fechar modais com ESC
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeModal();
        this.closeLevelUp();
        this.toggleSidebar(false);
        this.toggleNotifications(false);
        this.toggleAssistant(false);
        this.setJournalFullscreen(false);
      }
    });

    // Assistente inteligente
    document.getElementById('btn-assistant-fab').addEventListener('click', () => {
      if (this.assistantFabJustDragged) return;
      this.toggleAssistant();
    });
    this.setupAssistantFabDrag();
    document.getElementById('btn-assistant-close').addEventListener('click', () => this.toggleAssistant(false));
    document.getElementById('assistant-overlay').addEventListener('click', () => this.toggleAssistant(false));

    document.querySelectorAll('.assistant-quick-btn').forEach(btn => {
      btn.addEventListener('click', () => this.askAssistant(btn.dataset.intent));
    });

    document.getElementById('btn-assistant-send').addEventListener('click', () => this.sendAssistantMessage());
    document.getElementById('assistant-input').addEventListener('keydown', (e) => {
      // No telemóvel o Enter muda de linha; envia-se pelo botão
      if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer: fine)').matches) {
        e.preventDefault();
        this.sendAssistantMessage();
      }
    });
  },

  closeLevelUp() {
    document.getElementById('levelup-overlay').classList.add('hidden');
    document.getElementById('confetti-container').innerHTML = '';
  },

  /* ---------- IDS E UTILITÁRIOS ---------- */
  generateId() {
    return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
  },

  escapeHtml(str) {
    if (str === null || str === undefined) return '';
    const div = document.createElement('div');
    div.textContent = String(str);
    return div.innerHTML;
  },

  capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  },

  formatDate(dateInput) {
    if (!dateInput) return '';
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return '';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  },

  /* ---------- SISTEMA DE XP E NÍVEL ---------- */
  getXpForLevel(level) {
    return Math.floor(100 * Math.pow(1.2, level - 1));
  },

  addXp(amount, areaId) {
    if (!this.data.player) return;
    const player = this.data.player;

    // Multiplicador temporário de eventos aleatórios (Assistente Vivo)
    if (player.xpMultiplier && player.xpMultiplierExpiry) {
      if (new Date(player.xpMultiplierExpiry) > new Date()) {
        amount = Math.round(amount * player.xpMultiplier);
      } else {
        player.xpMultiplier = null;
        player.xpMultiplierExpiry = null;
      }
    }

    player.xp += amount;
    player.totalXp += amount;
    player.coins = (player.coins || 0) + Math.max(1, Math.floor(amount / 10));

    let leveledUp = false;
    let xpNeeded = this.getXpForLevel(player.level);

    while (player.xp >= xpNeeded) {
      player.xp -= xpNeeded;
      player.level += 1;
      leveledUp = true;
      xpNeeded = this.getXpForLevel(player.level);
    }

    if (areaId) {
      const area = this.data.areas.find(a => a.id === areaId);
      if (area) {
        area.xp += amount;
        area.totalXp += amount;
        let areaXpNeeded = this.getXpForLevel(area.level);
        while (area.xp >= areaXpNeeded) {
          area.xp -= areaXpNeeded;
          area.level += 1;
          areaXpNeeded = this.getXpForLevel(area.level);
        }
      }
    }

    this.saveData();
    this.updateUI();

    if (leveledUp) {
      const newTitle = this.checkTitleUnlocks();
      this.showLevelUp(newTitle);
    } else {
      this.showToast(`+${amount} XP`, 'xp');
    }

    this.checkAchievements();
    this.checkDailyMissionProgress();
  },

  /* ---------- LEVEL UP MODAL + CONFETTI ---------- */
  /* ═══════════════════════════════════════════════════════════
     SISTEMA DE HP — indicador de atividade e consistência
     (independente do XP; nunca reconfigura o sistema de XP)
     ═══════════════════════════════════════════════════════════ */
  HP_DECAY_PER_DAY: 8,

  checkHpDecay() {
    const p = this.data.player;
    if (!p.lastActiveDate) {
      p.lastActiveDate = new Date().toDateString();
      return;
    }
    const lastDay = new Date(new Date(p.lastActiveDate).toDateString());
    const today = new Date(new Date().toDateString());
    const daysInactive = Math.round((today - lastDay) / 86400000);

    if (daysInactive >= 1) {
      const decay = daysInactive * this.HP_DECAY_PER_DAY;
      const before = p.hp;
      p.hp = Math.max(0, p.hp - decay);
      p.lastActiveDate = new Date().toDateString();
      this.saveData();
      if (before > p.hp && daysInactive >= 2) {
        this.addNotification('HP reduzido por inatividade', `Ficaste ${daysInactive} dias sem atividade. HP: ${p.hp}/${p.hpMax}.`);
      }
    }
  },

  /**
   * Qualquer atividade produtiva chama isto para recuperar HP atual
   * (nunca ultrapassa o HP máximo) e marcar o dia como ativo.
   */
  recoverHp(amount) {
    const p = this.data.player;
    if (!p || amount <= 0) return;
    p.hp = Math.min(p.hpMax, p.hp + amount);
    p.lastActiveDate = new Date().toDateString();
    this.saveData();
  },

  /**
   * Conquistas maiores (missões, submetas, metas, sequências) aumentam
   * permanentemente o HP máximo — nunca é reduzido pela inatividade.
   */
  growHpMax(amount) {
    const p = this.data.player;
    if (!p || amount <= 0) return;
    p.hpMax += amount;
    p.hp = Math.min(p.hpMax, p.hp + Math.round(amount / 2));
    this.saveData();
    this.showToast(`💪 HP máximo aumentou para ${p.hpMax}!`, 'success');
  },

  /**
   * Marcos de sequência (7/14/21/30/60/100 dias) concedem HP máximo.
   * Chamado sempre que uma sequência (hábito, login, rotina) sobe de valor;
   * se o novo valor bater exatamente num marco, concede o bônus.
   */
  checkStreakHpMilestone(newStreakValue) {
    const milestones = [7, 14, 21, 30, 60, 100];
    if (milestones.includes(newStreakValue)) {
      this.growHpMax(5);
    }
  },

  showLevelUp(newTitle) {
    document.getElementById('levelup-newlevel').textContent = `Nível ${this.data.player.level}`;
    const titleEl = document.getElementById('levelup-title');
    if (newTitle) {
      titleEl.textContent = `🎖️ Novo título desbloqueado: ${newTitle}`;
      titleEl.classList.remove('hidden');
    } else {
      titleEl.classList.add('hidden');
    }
    document.getElementById('levelup-overlay').classList.remove('hidden');
    this.triggerConfetti();
    this.playSound('levelup');
  },

  triggerConfetti() {
    const container = document.getElementById('confetti-container');
    container.innerHTML = '';
    const colors = ['#6c5ce7', '#00cec9', '#fdcb6e', '#00b894', '#e74c3c'];
    const pieceCount = 60;

    for (let i = 0; i < pieceCount; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      const color = colors[Math.floor(Math.random() * colors.length)];
      piece.style.background = color;
      piece.style.left = Math.random() * 100 + '%';
      piece.style.animationDuration = (2 + Math.random() * 1.8) + 's';
      piece.style.animationDelay = (Math.random() * 0.6) + 's';
      piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
      container.appendChild(piece);
    }

    setTimeout(() => { container.innerHTML = ''; }, 4200);
  },

  /* ---------- SOM (Web Audio API) ---------- */
  playSound(type) {
    if (this.data && this.data.settings && this.data.settings.notifications === false) return;
    try {
      if (!this.audioCtx) {
        this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      const ctx = this.audioCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      const now = ctx.currentTime;

      if (type === 'click') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, now);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.08);
      } else if (type === 'complete') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.2);
      } else if (type === 'levelup') {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.connect(g);
          g.connect(ctx.destination);
          o.type = 'triangle';
          o.frequency.setValueAtTime(freq, now + i * 0.1);
          g.gain.setValueAtTime(0.12, now + i * 0.1);
          g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.35);
          o.start(now + i * 0.1);
          o.stop(now + i * 0.1 + 0.35);
        });
      }
    } catch (e) {
      // Web Audio pode falhar silenciosamente (ex: sem interação do usuário ainda)
    }
  },

  /* ---------- TOASTS ---------- */
  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const icons = { success: '✅', error: '⚠️', info: 'ℹ️', xp: '✨' };
    toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span><span>${this.escapeHtml(message)}</span>`;

    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('hide');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  },

  /* ---------- NAVEGAÇÃO ---------- */
  pageIntros: {
    dashboard: { icon: '🏠', text: 'Seu painel geral: veja XP, HP, hábitos do dia e o resumo da sua jornada.' },
    areas: { icon: '🗺️', text: 'Organize sua vida em áreas (Saúde, Estudos, Trabalho...) e acompanhe o XP de cada uma.' },
    tasks: { icon: '✅', text: 'Cadastre tarefas do dia a dia. Cada uma concluída te dá XP e recupera HP.' },
    goals: { icon: '🎯', text: 'Defina metas com prazo, descrição e missões. Você só ganha a recompensa quando clicar em "Concluir Meta".' },
    skilltree: { icon: '🌳', text: 'Monte uma árvore de metas com submetas ilimitadas — cada nó pode ter prazo e suas próprias missões.' },
    missions: { icon: '🧩', text: 'Veja e conclua missões vindas das suas metas em um só lugar.' },
    planning: { icon: '🗓️', text: 'Conecte sua visão de longo prazo ao dia a dia: Ano → Temporada → Mês → Semana → Dia → Sessão de Foco.' },
    habits: { icon: '🔥', text: 'Crie hábitos saudáveis e repita-os todos os dias para ganhar XP e manter sua sequência.' },
    routine: { icon: '🔁', text: 'Crie uma rotina para não viver no automático — organize seus horários fixos do dia.' },
    study: { icon: '📖', text: 'Estude com o cronômetro Pomodoro e acompanhe seu tempo por disciplina e área.' },
    studyplan: { icon: '📘', text: 'Monte sua grade semanal de estudo e compare o que foi planejado com o que foi realmente cumprido.' },
    school: { icon: '🎓', text: 'Gerencie disciplinas, notas e trabalhos da escola ou faculdade.' },
    finance: { icon: '💰', text: 'Controle receitas, despesas e metas financeiras.' },
    calendar: { icon: '📅', text: 'Veja seus eventos e compromissos organizados por data.' },
    timeline: { icon: '🕒', text: 'Reveja sua linha do tempo de conquistas e atividades recentes.' },
    diary: { icon: '📔', text: 'Registre como foi seu dia — um espaço livre para refletir.' },
    reflection: { icon: '💭', text: 'Reflexões guiadas para entender seus padrões e evoluir.' },
    achievements: { icon: '🏆', text: 'Desbloqueie conquistas conforme progride na sua jornada.' },
    shop: { icon: '🛒', text: 'Troque suas moedas por recompensas e itens.' },
    stats: { icon: '📊', text: 'Veja gráficos e números do seu progresso geral.' },
    avatar: { icon: '🧝', text: 'Veja seu avatar, nível e status geral.' },
    customize: { icon: '🎨', text: 'Ajuste tema, cor de destaque e avatar do app.' }
  },

  /** Grade de 3–4 métricas-resumo no topo de uma página com muitos dados. */
  /** Painel de ações rápidas exibido acima de um estado vazio, para guiar o primeiro passo. */
  renderQuickActionsPanel(actions) {
    return `<div class="quick-actions-panel">${actions.map((a) => `
      <button class="quick-action-btn" data-quick-action="${a.id}"><span class="quick-action-icon">${a.icon}</span> ${this.escapeHtml(a.label)}</button>`).join('')}</div>`;
  },

  renderSummaryMetrics(metrics) {
    return `<div class="summary-metrics-grid">${metrics.map((m) => `
      <div class="summary-metric-card">
        <div class="summary-metric-value">${m.value}</div>
        <div class="summary-metric-label">${m.label}</div>
      </div>`).join('')}</div>`;
  },

  /** Cabeçalho de subseção com botão "Ver todas/Recolher" para alternar resumo↔detalhe. */
  renderSectionToggleHeader(title, listKey, expanded) {
    return `
      <div class="page-header-row" style="margin-top:18px;">
        <h3 class="section-title">${title}</h3>
        <button class="btn-text" data-toggle-list="${listKey}">${expanded ? 'Recolher ▲' : 'Ver todas ▼'}</button>
      </div>`;
  },

  attachListToggleListeners(rerenderFn) {
    document.querySelectorAll('[data-toggle-list]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.toggleList;
        this.expandedLists[key] = !this.expandedLists[key];
        rerenderFn();
      });
    });
  },

  showPageIntro(page) {
    const intro = this.pageIntros[page];
    if (!intro) return;
    if (!this.data.settings.showPageIntros) return;
    if ((this.data.dismissedPageIntros || []).includes(page)) return;
    const main = document.getElementById('main-content');
    if (!main) return;
    const banner = document.createElement('div');
    banner.className = 'page-intro-banner';
    banner.innerHTML = `
      <span class="page-intro-icon">${intro.icon}</span>
      <span class="page-intro-text">${this.escapeHtml(intro.text)}</span>
      <button class="page-intro-close" aria-label="Fechar dica">✕</button>
    `;
    main.insertBefore(banner, main.firstChild);
    banner.querySelector('.page-intro-close').addEventListener('click', () => {
      if (!this.data.dismissedPageIntros) this.data.dismissedPageIntros = [];
      this.data.dismissedPageIntros.push(page);
      this.saveData();
      banner.remove();
    });
  },

  navigate(page) {
    this.currentPage = page;

    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.page === page);
    });
    document.querySelectorAll('.sidebar-link').forEach(link => {
      link.classList.toggle('active', link.dataset.page === page);
    });

    const main = document.getElementById('main-content');
    const implementedPages = {
      dashboard: () => this.renderDashboard(),
      areas: () => this.renderAreas(),
      tasks: () => this.renderTasks(),
      goals: () => this.renderGoals(),
      skilltree: () => this.renderSkillTree(),
      missions: () => this.renderMissions(),
      habits: () => this.renderHabits(),
      routine: () => this.renderRoutine(),
      study: () => this.renderStudy(),
      studyplan: () => this.renderStudyPlan(),
      planning: () => this.renderPlanning(),
      school: () => this.renderSchool(),
      finance: () => this.renderFinance(),
      calendar: () => this.renderCalendar(),
      timeline: () => this.renderTimeline(),
      diary: () => this.renderDiary(),
      reflection: () => this.renderReflections(),
      achievements: () => this.renderAchievements(),
      shop: () => this.renderShop(),
      stats: () => this.renderStats(),
      avatar: () => this.renderAvatar(),
      customize: () => this.renderCustomize(),
      settings: () => this.renderSettings()
    };

    if (implementedPages[page]) {
      implementedPages[page]();
      this.showPageIntro(page);
    } else {
      main.innerHTML = `
        <div class="placeholder-page">
          <div class="placeholder-icon">🚧</div>
          <h2>${this.capitalize(page)}</h2>
          <p>Esta página chega em uma próxima parte do guia.</p>
        </div>`;
    }

    main.scrollTop = 0;
    window.scrollTo(0, 0);
  },

  /* ---------- ATUALIZAÇÃO DE UI ---------- */
  updateUI() {
    if (!this.data || !this.data.player) return;
    const p = this.data.player;

    document.getElementById('header-avatar').textContent = p.avatar;
    document.getElementById('header-name').textContent = p.name;
    document.getElementById('header-level').textContent = `Nível ${p.level}`;
    document.getElementById('header-xp-total').textContent = `${p.totalXp} XP`;

    document.getElementById('sidebar-avatar').textContent = p.avatar;
    document.getElementById('sidebar-name').textContent = p.name;
    document.getElementById('sidebar-title').textContent = p.title;

    this.updateNotifications();
  },

  /* ---------- SIDEBAR ---------- */
  toggleSidebar(force) {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    const open = force !== undefined ? force : !sidebar.classList.contains('open');
    sidebar.classList.toggle('open', open);
    overlay.classList.toggle('hidden', !open);
    document.body.classList.toggle('no-scroll', open);
  },

  /* ---------- NOTIFICAÇÕES ---------- */
  toggleNotifications(force) {
    const panel = document.getElementById('notif-panel');
    const overlay = document.getElementById('notif-overlay');
    const open = force !== undefined ? force : !panel.classList.contains('open');
    panel.classList.toggle('open', open);
    overlay.classList.toggle('hidden', !open);
  },

  updateNotifications() {
    const badge = document.getElementById('notif-badge');
    const list = document.getElementById('notif-list');
    const unread = this.data.notifications.filter(n => !n.read);

    if (unread.length > 0) {
      badge.textContent = unread.length > 9 ? '9+' : unread.length;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }

    if (this.data.notifications.length === 0) {
      list.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">📭</span>
          <p>Nenhuma notificação ainda</p>
        </div>`;
      return;
    }

    list.innerHTML = this.data.notifications
      .slice()
      .reverse()
      .map(n => `
        <div class="notif-item ${n.read ? '' : 'unread'}">
          <div class="notif-item-title">${this.escapeHtml(n.title)}</div>
          <div class="notif-item-text">${this.escapeHtml(n.text)}</div>
          <div class="notif-item-date">${this.formatDate(n.date)}</div>
        </div>`)
      .join('');
  },

  addNotification(title, text) {
    this.data.notifications.push({
      id: this.generateId(),
      title,
      text,
      date: new Date().toISOString(),
      read: false
    });
    this.saveData();
    this.updateNotifications();
  },

  clearNotifications() {
    this.data.notifications = [];
    this.saveData();
    this.updateNotifications();
  },

  /* ---------- MODAL GENÉRICO ---------- */
  openModal(type, title, bodyHtml) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('modal-overlay').classList.remove('hidden');
    document.getElementById('modal-overlay').dataset.type = type || '';
    document.body.classList.add('no-scroll');
    if (['area', 'area-edit', 'task', 'goal', 'mission', 'habit', 'habit-edit', 'routine', 'routine-edit', 'subject', 'grade', 'work', 'income', 'expense', 'finance-goal', 'finance-goal-add', 'skill-node', 'skill-node-edit', 'skill-mission'].includes(type)) this.attachFormListeners(type);
  },

  closeModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
    document.getElementById('modal-body').innerHTML = '';
    if (!document.getElementById('sidebar').classList.contains('open')) document.body.classList.remove('no-scroll');
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 2 — LOGIN STREAK
     ═══════════════════════════════════════════════════════════ */
  checkLoginStreak() {
    const today = new Date().toDateString();
    const streak = this.data.loginStreak;

    if (streak.lastLogin === today) return; // já processado hoje

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    if (streak.lastLogin === yesterday.toDateString()) {
      streak.current += 1;
    } else if (streak.lastLogin !== today) {
      streak.current = 1;
    }

    streak.best = Math.max(streak.best, streak.current);
    streak.lastLogin = today;
    streak.claimedToday = false;
    this.saveData();
  },

  claimDailyReward() {
    const streak = this.data.loginStreak;
    if (streak.claimedToday) {
      this.showToast('Você já resgatou a recompensa de hoje.', 'info');
      return;
    }
    const reward = 10 + Math.min(streak.current, 10) * 5;
    streak.claimedToday = true;
    this.saveData();
    this.addXp(reward);
    this.recoverHp(5);
    this.checkStreakHpMilestone(streak.current);
    this.addNotification('Recompensa diária resgatada!', `+${reward} XP por ${streak.current} dia(s) seguidos.`);
    this.renderDashboard();
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 2 — DADOS SEMANAIS
     ═══════════════════════════════════════════════════════════ */
  initWeeklyData() {
    const days = [];
    const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toDateString();

      const tasksCount = this.data.tasks.filter(t => t.completedAt && new Date(t.completedAt).toDateString() === dateStr).length;
      const habitsCount = this.data.habits.filter(h => h.lastCompleted && new Date(h.lastCompleted).toDateString() === dateStr).length;
      const studyMinutes = this.data.studySessions
        .filter(s => s.date && new Date(s.date).toDateString() === dateStr)
        .reduce((sum, s) => sum + (s.duration || 0), 0);

      days.push({
        date: dateStr,
        dayName: dayNames[d.getDay()],
        tasks: tasksCount,
        habits: habitsCount,
        study: studyMinutes
      });
    }

    this.data.weeklyData = days;
    this.saveData();
    return days;
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 2 — DASHBOARD
     ═══════════════════════════════════════════════════════════ */
  renderDashboard() {
    const main = document.getElementById('main-content');
    const today = new Date();
    const dateFormatted = today.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

    const activeGoals = this.data.goals.filter(g => g.status !== 'completed');
    const todayStr = today.toDateString();
    const todayTasks = this.data.tasks.filter(t => t.status !== 'completed' && (!t.dueDate || new Date(t.dueDate).toDateString() === todayStr || new Date(t.dueDate) < today));
    const pendingHabits = this.data.habits.filter(h => !h.completedToday);
    const totalStudyMinutes = this.data.studySessions.reduce((sum, s) => sum + (s.duration || 0), 0);
    const studyHours = (totalStudyMinutes / 60).toFixed(1);

    const streak = this.data.loginStreak;

    main.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">Início</h2>
        <p class="page-date">${this.capitalize(dateFormatted)}</p>
      </div>

      ${this.renderStatBarsCard()}
      ${this.renderDailyMissionCard()}

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon">🎯</div>
          <div class="stat-value">${activeGoals.length}</div>
          <div class="stat-label">Metas Ativas</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">✅</div>
          <div class="stat-value">${todayTasks.length}</div>
          <div class="stat-label">Tarefas Hoje</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">🔥</div>
          <div class="stat-value">${this.data.habits.length}</div>
          <div class="stat-label">Hábitos</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">📖</div>
          <div class="stat-value">${studyHours}</div>
          <div class="stat-label">Horas Estudo</div>
        </div>
      </div>

      <div class="streak-card">
        <div class="streak-info">
          <span class="streak-flame">🔥</span>
          <div>
            <div class="streak-count">${streak.current} ${streak.current === 1 ? 'dia' : 'dias'}</div>
            <div class="streak-sub">Recorde: ${streak.best} dias</div>
          </div>
        </div>
        <button id="btn-claim-streak" class="btn ${streak.claimedToday ? 'btn-outline' : 'btn-primary btn-glow'} btn-sm" ${streak.claimedToday ? 'disabled' : ''}>
          ${streak.claimedToday ? 'Resgatado' : 'Resgatar'}
        </button>
      </div>

      <div class="card chart-card">
        <div class="chart-card-title">Atividade da semana</div>
        <div id="weekly-chart" class="weekly-chart"></div>
        <div class="chart-legend">
          <div class="chart-legend-item"><span class="chart-legend-dot" style="background:var(--primary)"></span>Tarefas</div>
          <div class="chart-legend-item"><span class="chart-legend-dot" style="background:var(--secondary)"></span>Hábitos</div>
          <div class="chart-legend-item"><span class="chart-legend-dot" style="background:var(--accent)"></span>Estudo</div>
        </div>
      </div>

      <div class="content-section">
        <div class="section-header">
          <span class="section-title">✅ Tarefas de Hoje</span>
          <div style="display:flex; align-items:center; gap:10px;">
            <button class="btn-text" id="btn-quick-add-task">+ Nova</button>
            <button class="btn-text" data-nav="tasks">Ver todas</button>
          </div>
        </div>
        <div class="section-list">
          ${todayTasks.length === 0 ? this.emptyStateHtml('📭', 'Nenhuma tarefa por hoje') : todayTasks.slice(0, 4).map(t => this.renderTaskItem(t)).join('')}
        </div>
      </div>

      <div class="content-section">
        <div class="section-header">
          <span class="section-title">🎯 Metas em Andamento</span>
          <button class="btn-text" data-nav="goals">Ver todas</button>
        </div>
        <div class="section-list">
          ${activeGoals.length === 0 ? this.emptyStateHtml('🗺️', 'Nenhuma meta em andamento') : activeGoals.slice(0, 3).map(g => this.renderGoalItem(g)).join('')}
        </div>
      </div>

      <div class="content-section">
        <div class="section-header">
          <span class="section-title">🔥 Hábitos Pendentes</span>
          <button class="btn-text" data-nav="habits">Ver todas</button>
        </div>
        <div class="section-list">
          ${pendingHabits.length === 0 ? this.emptyStateHtml('🌟', 'Tudo em dia por aqui') : pendingHabits.slice(0, 4).map(h => `
            <div class="list-item">
              <div class="list-item-icon">🔥</div>
              <div class="list-item-body">
                <div class="list-item-title">${this.escapeHtml(h.name)}</div>
                <div class="list-item-sub">Sequência: ${h.streak || 0} dias</div>
              </div>
            </div>`).join('')}
        </div>
      </div>

      <div class="content-section">
        <div class="section-header">
          <span class="section-title">🏆 Conquistas Recentes</span>
          <button class="btn-text" data-nav="achievements">Ver todas</button>
        </div>
        <div class="section-list">
          ${this.data.achievements.filter(a => a.unlocked).length === 0
            ? this.emptyStateHtml('🏆', 'Nenhuma conquista desbloqueada ainda')
            : this.data.achievements.filter(a => a.unlocked).slice(-3).reverse().map(a => `
              <div class="list-item">
                <div class="list-item-icon">${a.icon}</div>
                <div class="list-item-body">
                  <div class="list-item-title">${this.escapeHtml(a.name)}</div>
                  <div class="list-item-sub">${this.escapeHtml(a.desc)}</div>
                </div>
              </div>`).join('')}
        </div>
      </div>
    `;

    this.renderWeeklyChart();
    this.attachSectionNavListeners();

    const claimBtn = document.getElementById('btn-claim-streak');
    if (claimBtn && !streak.claimedToday) {
      claimBtn.addEventListener('click', () => this.claimDailyReward());
    }

    document.getElementById('btn-quick-add-task').addEventListener('click', () => {
      this.openModal('task', 'Nova Tarefa', this.getTaskForm());
    });

    const rerollBtn = document.getElementById('btn-reroll-mission');
    if (rerollBtn) rerollBtn.addEventListener('click', () => this.rerollDailyMission());
  },

  attachSectionNavListeners() {
    document.querySelectorAll('[data-nav]').forEach(btn => {
      btn.addEventListener('click', () => this.navigate(btn.dataset.nav));
    });
  },

  emptyStateHtml(icon, text) {
    return `<div class="empty-state"><span class="empty-icon">${icon}</span><p>${this.escapeHtml(text)}</p></div>`;
  },

  renderTaskItem(t, interactive) {
    const area = this.data.areas.find(a => a.id === t.areaId);
    const priorityClass = t.priority === 'alta' ? 'badge-alta' : t.priority === 'media' ? 'badge-media' : 'badge-baixa';

    if (!interactive) {
      return `
        <div class="list-item">
          <div class="list-item-icon">${area ? area.icon : '📌'}</div>
          <div class="list-item-body">
            <div class="list-item-title">${this.escapeHtml(t.title)}</div>
            <div class="list-item-sub">${area ? this.escapeHtml(area.name) : 'Sem área'}${t.dueDate ? ' • ' + this.formatDate(t.dueDate) : ''}</div>
          </div>
          <span class="badge ${priorityClass}">${this.capitalize(t.priority || 'baixa')}</span>
        </div>`;
    }

    const isCompleted = t.status === 'completed';
    const isOverdue = !isCompleted && t.dueDate && new Date(t.dueDate) < new Date(new Date().toDateString());

    return `
      <div class="task-row ${isOverdue ? 'overdue' : ''} ${isCompleted ? 'completed' : ''}" data-task-id="${t.id}">
        <button class="task-checkbox ${isCompleted ? 'checked' : ''}" data-toggle-task="${t.id}" aria-label="Concluir tarefa">${isCompleted ? '✓' : ''}</button>
        <div class="task-content">
          <div class="task-title">${this.escapeHtml(t.title)}</div>
          ${t.description ? `<div class="task-desc">${this.escapeHtml(t.description)}</div>` : ''}
          <div class="task-meta-row">
            <span class="badge ${priorityClass}">${this.capitalize(t.priority || 'baixa')}</span>
            ${area ? `<span class="task-meta-chip">${area.icon} ${this.escapeHtml(area.name)}</span>` : ''}
            ${t.dueDate ? `<span class="task-meta-chip ${isOverdue ? 'overdue-tag' : ''}">📅 ${this.formatDate(t.dueDate)}${isOverdue ? ' • Atrasada' : ''}</span>` : ''}
          </div>
        </div>
        <div class="item-actions">
          <button class="item-delete-btn" data-delete-task="${t.id}" aria-label="Excluir tarefa">🗑️</button>
        </div>
      </div>`;
  },

  renderGoalItem(g) {
    const missions = g.missions || [];
    const done = missions.filter(m => m.status === 'completed').length;
    const pct = missions.length ? Math.round((done / missions.length) * 100) : 0;
    const area = this.data.areas.find(a => a.id === g.areaId);
    return `
      <div class="list-item" style="flex-direction:column; align-items:stretch;">
        <div style="display:flex; align-items:center; gap:12px;">
          <div class="list-item-icon">${area ? area.icon : '🎯'}</div>
          <div class="list-item-body">
            <div class="list-item-title">${this.escapeHtml(g.name)}</div>
            <div class="list-item-sub">${done}/${missions.length} missões</div>
          </div>
          <div class="list-item-meta">${g.deadline ? this.formatDate(g.deadline) : ''}</div>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
      </div>`;
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 2 — GRÁFICO SEMANAL
     ═══════════════════════════════════════════════════════════ */
  renderWeeklyChart() {
    const container = document.getElementById('weekly-chart');
    if (!container) return;

    const weekData = this.initWeeklyData();
    const today = new Date().toDateString();

    const maxTasks = Math.max(1, ...weekData.map(d => d.tasks));
    const maxHabits = Math.max(1, ...weekData.map(d => d.habits));
    const maxStudy = Math.max(1, ...weekData.map(d => d.study));

    container.innerHTML = weekData.map(d => {
      const tH = Math.max(3, Math.round((d.tasks / maxTasks) * 88));
      const hH = Math.max(3, Math.round((d.habits / maxHabits) * 88));
      const sH = Math.max(3, Math.round((d.study / maxStudy) * 88));
      const isToday = d.date === today;
      return `
        <div class="chart-day">
          <div class="chart-bars">
            <div class="chart-bar tasks" style="height:${tH}px" title="${d.tasks} tarefas"></div>
            <div class="chart-bar habits" style="height:${hH}px" title="${d.habits} hábitos"></div>
            <div class="chart-bar study" style="height:${sH}px" title="${d.study} min de estudo"></div>
          </div>
          <span class="chart-day-label ${isToday ? 'is-today' : ''}">${d.dayName}</span>
        </div>`;
    }).join('');
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 2 — ÁREAS
     ═══════════════════════════════════════════════════════════ */
  renderAreas() {
    const main = document.getElementById('main-content');
    main.innerHTML = `
      <div class="page-header-row">
        <h2 class="page-title">Áreas</h2>
        <button id="btn-new-area" class="btn btn-primary btn-sm">+ Nova Área</button>
      </div>
      <div class="areas-grid" id="areas-grid"></div>
    `;

    const grid = document.getElementById('areas-grid');
    const cardsHtml = this.data.areas.map(a => {
      const xpNeeded = this.getXpForLevel(a.level);
      return `
        <div class="area-card" data-area-id="${a.id}">
          <button class="area-card-manage-btn" data-edit-area="${a.id}" aria-label="Editar área">✎</button>
          <button class="area-card-open" data-open-area="${a.id}">
            <div class="area-card-icon" style="background:${a.color}33; color:${a.color}">${a.icon}</div>
            <div class="area-card-name">${this.escapeHtml(a.name)}</div>
            <div class="area-card-level">Nível ${a.level}</div>
            <div class="area-card-xp">${a.xp}/${xpNeeded} XP</div>
          </button>
        </div>`;
    }).join('');

    grid.innerHTML = cardsHtml + `
      <div class="new-area-card" id="btn-new-area-2">
        <span class="plus-icon">+</span>
        <span>Nova área</span>
      </div>`;

    document.querySelectorAll('[data-open-area]').forEach(btn => {
      btn.addEventListener('click', () => this.renderAreaDetail(btn.dataset.openArea));
    });

    document.querySelectorAll('[data-edit-area]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openEditAreaModal(btn.dataset.editArea);
      });
    });

    const openAreaModal = () => this.openModal('area', 'Nova Área', this.getAreaForm());
    document.getElementById('btn-new-area').addEventListener('click', openAreaModal);
    document.getElementById('btn-new-area-2').addEventListener('click', openAreaModal);
  },

  openEditAreaModal(areaId) {
    const area = this.data.areas.find(a => a.id === areaId);
    if (!area) return;
    this.editingAreaId = areaId;
    this.openModal('area-edit', `Editar Área — ${area.name}`, this.getAreaForm(area));
  },

  /* ---------- EXCLUSÃO DE ÁREA ---------- */
  areaHasRelatedData(areaId) {
    const d = this.data;
    return d.tasks.some(t => t.areaId === areaId) ||
      d.goals.some(g => g.areaId === areaId) ||
      d.studySessions.some(s => s.areaId === areaId);
  },

  deleteArea(areaId) {
    const area = this.data.areas.find(a => a.id === areaId);
    if (!area) return;

    const doDelete = () => {
      this.data.areas = this.data.areas.filter(a => a.id !== areaId);
      // Desvincula (mas não apaga) dados relacionados
      this.data.tasks.forEach(t => { if (t.areaId === areaId) t.areaId = null; });
      this.data.goals.forEach(g => { if (g.areaId === areaId) g.areaId = null; });
      this.data.studySessions.forEach(s => { if (s.areaId === areaId) s.areaId = null; });
      if (this.data.pomodoro.areaId === areaId) this.data.pomodoro.areaId = null;
      this.saveData();
      this.closeModal();
      this.showToast('Área excluída.', 'info');
      if (this.currentPage === 'areas') this.renderAreas();
    };

    if (this.areaHasRelatedData(areaId)) {
      this.openModal('confirm', 'Excluir Área', `
        <p style="margin-bottom:18px;">A área <strong>${this.escapeHtml(area.name)}</strong> possui tarefas, metas ou sessões de estudo associadas. Ao excluir, esses itens deixarão de estar vinculados a uma área. Deseja continuar?</p>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="btn-cancel-delete-area">Cancelar</button>
          <button type="button" class="btn btn-danger" id="btn-confirm-delete-area">Excluir mesmo assim</button>
        </div>
      `);
      document.getElementById('btn-cancel-delete-area').addEventListener('click', () => this.closeModal());
      document.getElementById('btn-confirm-delete-area').addEventListener('click', doDelete);
    } else {
      doDelete();
    }
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 2 — PÁGINA DETALHE DA ÁREA
     ═══════════════════════════════════════════════════════════ */
  renderAreaDetail(areaId) {
    const area = this.data.areas.find(a => a.id === areaId);
    if (!area) { this.renderAreas(); return; }

    const main = document.getElementById('main-content');
    const xpNeeded = this.getXpForLevel(area.level);
    const xpPct = Math.min(100, Math.round((area.xp / xpNeeded) * 100));

    const relatedTasks = this.data.tasks.filter(t => t.areaId === areaId);
    const pendingTasks = relatedTasks.filter(t => t.status !== 'completed');
    const completedTasks = relatedTasks.filter(t => t.status === 'completed');
    const relatedGoals = this.data.goals.filter(g => g.areaId === areaId);
    const sessions = this.data.studySessions.filter(s => s.areaId === areaId);
    const totalStudyMinutes = sessions.reduce((sum, s) => sum + (s.duration || 0), 0);
    const totalStudyHours = (totalStudyMinutes / 60).toFixed(1);

    // Gráfico dos últimos 7 dias (minutos de estudo nesta área)
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(startOfDay);
      d.setDate(d.getDate() - i);
      const next = new Date(d); next.setDate(next.getDate() + 1);
      const minutes = sessions
        .filter(s => { const sd = new Date(s.date); return sd >= d && sd < next; })
        .reduce((sum, s) => sum + (s.duration || 0), 0);
      days.push({ label: dayNames[d.getDay()], minutes, isToday: d.getTime() === startOfDay.getTime() });
    }
    const maxMinutes = Math.max(1, ...days.map(d => d.minutes));

    const recentSessions = sessions.slice(0, 10);

    main.innerHTML = `
      <div class="page-header-row">
        <button id="btn-back-to-areas" class="icon-btn" aria-label="Voltar">←</button>
        <h2 class="page-title">${area.icon} ${this.escapeHtml(area.name)}</h2>
        <button id="btn-edit-area-detail" class="btn btn-outline btn-sm">Editar</button>
      </div>

      <div class="card" style="margin-bottom:18px;">
        <div class="area-detail-level-row">
          <span class="area-detail-level" style="color:${area.color}">Nível ${area.level}</span>
          <span class="area-detail-xp">${area.xp}/${xpNeeded} XP</span>
        </div>
        <div class="xp-bar-track" style="margin-top:8px;">
          <div class="xp-bar-fill" style="width:${xpPct}%; background:${area.color}"></div>
        </div>
      </div>

      <div class="study-stats-grid" style="margin-bottom:18px;">
        <div class="study-stat-box">
          <span class="study-stat-value">${totalStudyHours}h</span>
          <span class="study-stat-label">Tempo investido</span>
        </div>
        <div class="study-stat-box">
          <span class="study-stat-value">${relatedGoals.length}</span>
          <span class="study-stat-label">Metas</span>
        </div>
        <div class="study-stat-box">
          <span class="study-stat-value">${pendingTasks.length}</span>
          <span class="study-stat-label">Tarefas pendentes</span>
        </div>
        <div class="study-stat-box">
          <span class="study-stat-value">${completedTasks.length}</span>
          <span class="study-stat-label">Concluídas</span>
        </div>
      </div>

      <div class="card" style="margin-bottom:18px;">
        <div class="chart-card-title">📈 Evolução (últimos 7 dias)</div>
        <div class="study-evolution-chart">
          ${days.map(d => `
            <div class="study-evolution-col">
              <div class="study-evolution-bar-track">
                <div class="study-evolution-bar" style="height:${Math.round((d.minutes / maxMinutes) * 60)}px; background:${area.color}" title="${d.minutes} min"></div>
              </div>
              <span class="study-evolution-label ${d.isToday ? 'is-today' : ''}">${d.label}</span>
            </div>`).join('')}
        </div>
      </div>

      <div class="content-section">
        <div class="section-header"><span class="section-title">🎯 Metas desta área</span></div>
        <div class="section-list">
          ${relatedGoals.length === 0 ? this.emptyStateHtml('🎯', 'Nenhuma meta vinculada a esta área ainda') : relatedGoals.map(g => `
            <div class="list-item">
              <div class="list-item-body">
                <div class="list-item-title">${this.escapeHtml(g.name)}</div>
                <div class="list-item-sub">${g.status === 'completed' ? '✅ Concluída' : g.status === 'in-progress' ? '🔵 Em andamento' : '⚪ Não iniciada'}</div>
              </div>
            </div>`).join('')}
        </div>
      </div>

      <div class="content-section">
        <div class="section-header"><span class="section-title">✅ Tarefas desta área</span></div>
        <div class="section-list">
          ${relatedTasks.length === 0 ? this.emptyStateHtml('✅', 'Nenhuma tarefa vinculada a esta área ainda') : relatedTasks.slice(0, 10).map(t => `
            <div class="list-item">
              <div class="list-item-body">
                <div class="list-item-title">${this.escapeHtml(t.title)}</div>
                <div class="list-item-sub">${t.status === 'completed' ? '✅ Concluída' : '⏳ Pendente'}${t.dueDate ? ' • ' + this.formatDate(t.dueDate) : ''}</div>
              </div>
            </div>`).join('')}
        </div>
      </div>

      <div class="content-section">
        <div class="section-header"><span class="section-title">📖 Histórico de estudo</span></div>
        <div class="section-list">
          ${recentSessions.length === 0 ? this.emptyStateHtml('📖', 'Nenhuma sessão de estudo registrada nesta área ainda') : recentSessions.map(s => this.renderStudySessionItem(s)).join('')}
        </div>
      </div>
    `;

    document.getElementById('btn-back-to-areas').addEventListener('click', () => this.renderAreas());
    document.getElementById('btn-edit-area-detail').addEventListener('click', () => this.openEditAreaModal(areaId));

    main.scrollTop = 0;
    window.scrollTo(0, 0);
  },

  getAreaOptions(selectedId) {
    return this.data.areas.map(a =>
      `<option value="${a.id}" ${a.id === selectedId ? 'selected' : ''}>${a.icon} ${this.escapeHtml(a.name)}</option>`
    ).join('');
  },

  /* ---------- SELETOR COMBINADO: ÁREAS + DISCIPLINAS (usado no Estudo) ---------- */
  getStudyTargetOptions(selectedAreaId, selectedSubjectId) {
    const areasHtml = this.data.areas.map(a =>
      `<option value="area:${a.id}" ${a.id === selectedAreaId ? 'selected' : ''}>${a.icon} ${this.escapeHtml(a.name)}</option>`
    ).join('');

    let html = `<optgroup label="Áreas">${areasHtml}</optgroup>`;

    if (this.data.subjects.length > 0) {
      const subjectsHtml = this.data.subjects.map(s =>
        `<option value="subject:${s.id}" ${s.id === selectedSubjectId ? 'selected' : ''}>📘 ${this.escapeHtml(s.name)}</option>`
      ).join('');
      html += `<optgroup label="Escola">${subjectsHtml}</optgroup>`;
    }

    return html;
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 2 — FORMULÁRIOS (Nova Área / Nova Tarefa rápida)
     ═══════════════════════════════════════════════════════════ */
  getAreaForm(area) {
    const emojis = ['📚', '💻', '💪', '💰', '🎨', '🎵', '🧘', '🍎', '🏃', '💼', '🌱', '✈️'];
    const colors = ['#6c5ce7', '#00cec9', '#fdcb6e', '#00b894', '#e74c3c', '#fd79a8', '#0984e3', '#e17055'];
    const selectedEmoji = area ? area.icon : emojis[0];
    const selectedColor = area ? area.color : colors[0];
    const isEdit = !!area;

    return `
      <form id="form-area" data-form="${isEdit ? 'area-edit' : 'area'}">
        <div class="form-group">
          <label class="field-label" for="area-name">Nome da área</label>
          <input type="text" id="area-name" class="input-field" placeholder="Ex: Leitura" maxlength="24" required value="${isEdit ? this.escapeHtml(area.name) : ''}">
        </div>

        <div class="form-group">
          <label class="field-label">Ícone</label>
          <div class="emoji-picker" id="area-emoji-picker">
            ${emojis.map(e => `<button type="button" class="emoji-pick-btn ${e === selectedEmoji ? 'selected' : ''}" data-emoji="${e}">${e}</button>`).join('')}
          </div>
          <input type="hidden" id="area-icon" value="${selectedEmoji}">
        </div>

        <div class="form-group">
          <label class="field-label">Cor</label>
          <div class="color-swatches" id="area-color-picker">
            ${colors.map(c => `<button type="button" class="color-swatch ${c === selectedColor ? 'selected' : ''}" style="background:${c}" data-color="${c}"></button>`).join('')}
          </div>
          <input type="hidden" id="area-color" value="${selectedColor}">
        </div>

        <div class="form-actions">
          ${isEdit ? `<button type="button" class="btn btn-danger" id="btn-delete-area">Excluir</button>` : ''}
          <button type="button" class="btn btn-outline" id="btn-cancel-area">Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar' : 'Criar Área'}</button>
        </div>
      </form>`;
  },

  getTaskForm() {
    return `
      <form id="form-task" data-form="task">
        <div class="form-group">
          <label class="field-label" for="task-title">Título</label>
          <input type="text" id="task-title" class="input-field" placeholder="Ex: Estudar capítulo 3" maxlength="60" required>
        </div>
        <div class="form-group">
          <label class="field-label" for="task-desc">Descrição</label>
          <textarea id="task-desc" class="input-field" placeholder="Detalhes (opcional)"></textarea>
        </div>
        <div class="form-group">
          <label class="field-label" for="task-area">Área</label>
          <select id="task-area" class="input-field">
            <option value="">Sem área</option>
            ${this.getAreaOptions()}
          </select>
        </div>
        <div class="form-group">
          <label class="field-label" for="task-priority">Prioridade</label>
          <select id="task-priority" class="input-field">
            <option value="baixa">Baixa</option>
            <option value="media" selected>Média</option>
            <option value="alta">Alta</option>
          </select>
        </div>
        <div class="form-group">
          <label class="field-label" for="task-date">Data</label>
          <input type="date" id="task-date" class="input-field">
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="btn-cancel-task">Cancelar</button>
          <button type="submit" class="btn btn-primary">Criar Tarefa</button>
        </div>
      </form>`;
  },

  attachFormListeners(type) {
    if (type === 'area' || type === 'area-edit') {
      document.querySelectorAll('#area-emoji-picker .emoji-pick-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#area-emoji-picker .emoji-pick-btn').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          document.getElementById('area-icon').value = btn.dataset.emoji;
        });
      });
      document.querySelectorAll('#area-color-picker .color-swatch').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#area-color-picker .color-swatch').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          document.getElementById('area-color').value = btn.dataset.color;
        });
      });
      document.getElementById('btn-cancel-area').addEventListener('click', () => this.closeModal());
      const deleteBtn = document.getElementById('btn-delete-area');
      if (deleteBtn) {
        deleteBtn.addEventListener('click', () => this.deleteArea(this.editingAreaId));
      }
      document.getElementById('form-area').addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit(type);
      });
    }

    if (type === 'task') {
      document.getElementById('btn-cancel-task').addEventListener('click', () => this.closeModal());
      document.getElementById('form-task').addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit('task');
      });
    }

    if (type === 'goal') {
      document.getElementById('btn-cancel-goal').addEventListener('click', () => this.closeModal());
      document.getElementById('form-goal').addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit('goal');
      });
    }

    if (type === 'mission') {
      document.getElementById('btn-cancel-mission').addEventListener('click', () => {
        this.pendingGoalIdForMission = null;
        this.closeModal();
      });
      document.getElementById('form-mission').addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit('mission');
      });
    }

    if (type === 'habit' || type === 'habit-edit') {
      document.getElementById('btn-cancel-habit').addEventListener('click', () => {
        this.editingHabitId = null;
        this.closeModal();
      });
      const deleteBtn = document.getElementById('btn-delete-habit-form');
      if (deleteBtn) {
        deleteBtn.addEventListener('click', () => {
          this.closeModal();
          this.deleteHabit(this.editingHabitId);
          this.editingHabitId = null;
        });
      }
      document.getElementById('form-habit').addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit(type);
      });
    }

    if (type === 'routine' || type === 'routine-edit') {
      document.querySelectorAll('#routine-days-picker .day-toggle-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const day = parseInt(btn.dataset.day, 10);
          const idx = this.tempSelectedDays.indexOf(day);
          if (idx === -1) { this.tempSelectedDays.push(day); btn.classList.add('selected'); }
          else { this.tempSelectedDays.splice(idx, 1); btn.classList.remove('selected'); }
        });
      });
      document.getElementById('btn-cancel-routine').addEventListener('click', () => {
        this.tempSelectedDays = [];
        this.editingRoutineId = null;
        this.closeModal();
      });
      const deleteBtn = document.getElementById('btn-delete-routine-form');
      if (deleteBtn) {
        deleteBtn.addEventListener('click', () => {
          const id = this.editingRoutineId;
          this.editingRoutineId = null;
          this.tempSelectedDays = [];
          this.closeModal();
          this.deleteRoutine(id);
        });
      }
      document.getElementById('form-routine').addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit(type);
      });
    }

    if (type === 'subject') {
      document.getElementById('btn-cancel-subject').addEventListener('click', () => this.closeModal());
      document.getElementById('form-subject').addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit('subject');
      });
    }

    if (type === 'grade') {
      document.getElementById('btn-cancel-grade').addEventListener('click', () => {
        this.pendingSubjectIdForGrade = null;
        this.closeModal();
      });
      document.getElementById('form-grade').addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit('grade');
      });
    }

    if (type === 'work') {
      document.getElementById('btn-cancel-work').addEventListener('click', () => {
        this.pendingSubjectIdForWork = null;
        this.closeModal();
      });
      document.getElementById('form-work').addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit('work');
      });
    }

    if (type === 'income') {
      document.getElementById('btn-cancel-income').addEventListener('click', () => this.closeModal());
      document.getElementById('form-income').addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit('income');
      });
    }

    if (type === 'expense') {
      document.getElementById('btn-cancel-expense').addEventListener('click', () => this.closeModal());
      document.getElementById('form-expense').addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit('expense');
      });
    }

    if (type === 'finance-goal') {
      document.getElementById('btn-cancel-finance-goal').addEventListener('click', () => this.closeModal());
      document.getElementById('form-finance-goal').addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit('finance-goal');
      });
    }

    if (type === 'finance-goal-add') {
      document.getElementById('btn-cancel-finance-goal-add').addEventListener('click', () => {
        this.pendingFinanceGoalId = null;
        this.closeModal();
      });
      document.getElementById('form-finance-goal-add').addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit('finance-goal-add');
      });
    }

    if (type === 'skill-mission') {
      document.getElementById('btn-cancel-mission').addEventListener('click', () => {
        this.pendingGoalIdForMission = null;
        this.closeModal();
      });
      document.getElementById('form-mission').addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit('skill-mission');
      });
    }

    if (type === 'skill-node' || type === 'skill-node-edit') {
      document.getElementById('btn-cancel-skill-node').addEventListener('click', () => {
        this.editingSkillNodeId = null;
        this.closeModal();
      });
      const deleteBtn = document.getElementById('btn-delete-skill-form');
      if (deleteBtn) {
        deleteBtn.addEventListener('click', () => {
          const id = this.editingSkillNodeId;
          this.editingSkillNodeId = null;
          this.closeModal();
          this.deleteSkillNode(id);
        });
      }
      document.getElementById('form-skill-node').addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleFormSubmit(type);
      });
    }
  },

  handleFormSubmit(type) {
    if (type === 'area') {
      const name = document.getElementById('area-name').value.trim();
      const icon = document.getElementById('area-icon').value;
      const color = document.getElementById('area-color').value;
      if (!name) { this.showToast('Digite um nome para a área.', 'error'); return; }

      this.data.areas.push({ id: this.generateId(), name, icon, color, level: 1, xp: 0, totalXp: 0 });
      this.saveData();
      this.closeModal();
      this.showToast('Área criada com sucesso!', 'success');
      this.playSound('complete');
      if (this.currentPage === 'areas') this.renderAreas();
    }

    if (type === 'area-edit') {
      const name = document.getElementById('area-name').value.trim();
      const icon = document.getElementById('area-icon').value;
      const color = document.getElementById('area-color').value;
      if (!name) { this.showToast('Digite um nome para a área.', 'error'); return; }

      const area = this.data.areas.find(a => a.id === this.editingAreaId);
      if (!area) { this.showToast('Área não encontrada.', 'error'); return; }
      area.name = name;
      area.icon = icon;
      area.color = color;

      this.editingAreaId = null;
      this.saveData();
      this.closeModal();
      this.showToast('Área atualizada com sucesso!', 'success');
      this.playSound('complete');
      if (this.currentPage === 'areas') this.renderAreas();
    }

    if (type === 'task') {
      const title = document.getElementById('task-title').value.trim();
      const description = document.getElementById('task-desc').value.trim();
      const areaId = document.getElementById('task-area').value || null;
      const priority = document.getElementById('task-priority').value;
      const dueDate = document.getElementById('task-date').value || null;
      const subjectId = this.tempSubjectIdForTask || null;
      if (!title) { this.showToast('Digite um título para a tarefa.', 'error'); return; }

      this.data.tasks.push({
        id: this.generateId(), title, description, areaId, subjectId, priority, dueDate,
        status: 'pending', completedAt: null
      });
      this.tempSubjectIdForTask = null;
      this.saveData();
      this.closeModal();
      this.showToast('Tarefa criada com sucesso!', 'success');
      this.playSound('complete');
      if (this.currentPage === 'dashboard') this.renderDashboard();
      if (this.currentPage === 'tasks') this.renderTasks();
      if (this.currentPage === 'school') this.renderSchool();
    }

    if (type === 'goal') {
      const name = document.getElementById('goal-name').value.trim();
      const description = document.getElementById('goal-desc').value.trim();
      const areaId = document.getElementById('goal-area').value || null;
      const deadline = document.getElementById('goal-deadline').value || null;
      if (!name) { this.showToast('Digite um nome para a meta.', 'error'); return; }

      this.data.goals.push({
        id: this.generateId(), name, description, areaId, deadline,
        status: 'not-started', missions: []
      });
      this.saveData();
      this.closeModal();
      this.showToast('Meta criada com sucesso!', 'success');
      this.playSound('complete');
      if (this.currentPage === 'goals') this.renderGoals();
    }

    if (type === 'mission') {
      const name = document.getElementById('mission-name').value.trim();
      const xp = parseInt(document.getElementById('mission-xp').value, 10) || 10;
      const goalId = this.pendingGoalIdForMission;
      if (!name) { this.showToast('Digite um nome para a missão.', 'error'); return; }
      const goal = this.data.goals.find(g => g.id === goalId);
      if (!goal) { this.showToast('Meta não encontrada.', 'error'); return; }

      goal.missions.push({ id: this.generateId(), name, xp, status: 'pending' });
      if (goal.status === 'not-started') goal.status = 'in-progress';

      this.pendingGoalIdForMission = null;
      this.saveData();
      this.closeModal();
      this.showToast('Missão adicionada!', 'success');
      this.playSound('complete');
      if (this.currentPage === 'goals') this.renderGoals();
      if (this.currentPage === 'missions') this.renderMissions();
    }

    if (type === 'habit' || type === 'habit-edit') {
      const name = document.getElementById('habit-name').value.trim();
      const description = document.getElementById('habit-desc').value.trim();
      const areaId = document.getElementById('habit-area').value || null;
      const frequency = document.getElementById('habit-frequency').value;
      if (!name) { this.showToast('Digite um nome para o hábito.', 'error'); return; }

      if (type === 'habit-edit') {
        const habit = this.data.habits.find(h => h.id === this.editingHabitId);
        if (habit) {
          habit.name = name;
          habit.description = description;
          habit.areaId = areaId;
          habit.frequency = frequency;
        }
        this.editingHabitId = null;
        this.saveData();
        this.closeModal();
        this.showToast('Hábito atualizado!', 'success');
      } else {
        this.data.habits.push({
          id: this.generateId(), name, description, areaId, frequency,
          streak: 0, bestStreak: 0, totalCompletions: 0,
          completedToday: false, lastCompleted: null,
          createdAt: new Date().toISOString()
        });
        this.saveData();
        this.closeModal();
        this.showToast('Hábito criado com sucesso!', 'success');
      }
      this.playSound('complete');
      if (this.currentPage === 'habits') this.renderHabits();
      if (this.currentPage === 'dashboard') this.renderDashboard();
    }

    if (type === 'routine' || type === 'routine-edit') {
      const name = document.getElementById('routine-name').value.trim();
      const description = document.getElementById('routine-desc').value.trim();
      const time = document.getElementById('routine-time').value || '00:00';
      const days = this.tempSelectedDays.slice();
      if (!name) { this.showToast('Digite um nome para a atividade.', 'error'); return; }
      if (days.length === 0) { this.showToast('Selecione ao menos um dia da semana.', 'error'); return; }

      if (type === 'routine-edit') {
        const routine = this.data.routines.find(r => r.id === this.editingRoutineId);
        if (routine) {
          routine.name = name;
          routine.description = description;
          routine.time = time;
          routine.days = days;
        }
        this.editingRoutineId = null;
        this.tempSelectedDays = [];
        this.saveData();
        this.closeModal();
        this.showToast('Atividade atualizada!', 'success');
      } else {
        this.data.routines.push({ id: this.generateId(), name, description, time, days });
        this.tempSelectedDays = [];
        this.saveData();
        this.closeModal();
        this.showToast('Atividade de rotina criada!', 'success');
      }
      this.playSound('complete');
      if (this.currentPage === 'routine') this.renderRoutine();
    }

    if (type === 'subject') {
      const name = document.getElementById('subject-name').value.trim();
      if (!name) { this.showToast('Digite o nome da disciplina.', 'error'); return; }

      this.data.subjects.push({ id: this.generateId(), name, grades: [], studyHours: 0 });
      this.saveData();
      this.closeModal();
      this.showToast('Disciplina adicionada!', 'success');
      this.playSound('complete');
      if (this.currentPage === 'school') this.renderSchool();
    }

    if (type === 'grade') {
      const gradeType = document.getElementById('grade-type').value;
      const value = parseFloat(document.getElementById('grade-value').value);
      const subjectId = this.pendingSubjectIdForGrade;
      if (isNaN(value)) { this.showToast('Digite um valor de nota válido.', 'error'); return; }
      const subject = this.data.subjects.find(s => s.id === subjectId);
      if (!subject) { this.showToast('Disciplina não encontrada.', 'error'); return; }

      subject.grades.push({ id: this.generateId(), type: gradeType, value });
      this.pendingSubjectIdForGrade = null;
      this.saveData();
      this.closeModal();
      this.showToast('Nota adicionada!', 'success');
      this.playSound('complete');
      if (this.currentPage === 'school') this.renderSchool();
    }

    if (type === 'work') {
      const title = document.getElementById('work-title').value.trim();
      const description = document.getElementById('work-desc').value.trim();
      const dueDate = document.getElementById('work-date').value || null;
      const priority = document.getElementById('work-priority').value;
      const subjectId = this.pendingSubjectIdForWork;
      const subject = this.data.subjects.find(s => s.id === subjectId);
      if (!title) { this.showToast('Digite o que precisa ser feito.', 'error'); return; }

      const eduArea = this.data.areas.find(a => a.name.toLowerCase() === 'educação');

      this.data.tasks.push({
        id: this.generateId(),
        title,
        description,
        areaId: eduArea ? eduArea.id : null,
        subjectId,
        priority,
        dueDate,
        status: 'pending',
        completedAt: null
      });

      this.pendingSubjectIdForWork = null;
      this.saveData();
      this.closeModal();
      this.showToast(`Trabalho${subject ? ' de ' + subject.name : ''} criado na página de Tarefas!`, 'success');
      this.playSound('complete');
      if (this.currentPage === 'tasks') this.renderTasks();
      if (this.currentPage === 'dashboard') this.renderDashboard();
    }

    if (type === 'income') {
      const value = parseFloat(document.getElementById('income-value').value);
      const source = document.getElementById('income-source').value.trim();
      const dateInput = document.getElementById('income-date').value;
      const notes = document.getElementById('income-notes').value.trim();

      if (!value || value <= 0) { this.showToast('Digite um valor válido.', 'error'); return; }
      if (!source) { this.showToast('Digite a origem da receita.', 'error'); return; }

      this.data.finance.transactions.unshift({
        id: this.generateId(),
        type: 'income',
        value,
        source,
        description: notes,
        date: dateInput ? new Date(dateInput + 'T12:00:00').toISOString() : new Date().toISOString()
      });

      this.saveData();
      this.closeModal();
      this.showToast('Receita adicionada!', 'success');
      this.playSound('complete');
      this.recoverHp(2);
      this.checkDailyMissionProgress();
      if (this.currentPage === 'finance') this.renderFinance();
    }

    if (type === 'expense') {
      const value = parseFloat(document.getElementById('expense-value').value);
      const category = document.getElementById('expense-category').value;
      const description = document.getElementById('expense-desc').value.trim();
      const dateInput = document.getElementById('expense-date').value;

      if (!value || value <= 0) { this.showToast('Digite um valor válido.', 'error'); return; }
      if (!description) { this.showToast('Digite uma descrição para a despesa.', 'error'); return; }

      this.data.finance.transactions.unshift({
        id: this.generateId(),
        type: 'expense',
        value,
        category,
        description,
        date: dateInput ? new Date(dateInput + 'T12:00:00').toISOString() : new Date().toISOString()
      });

      this.saveData();
      this.closeModal();
      this.showToast('Despesa adicionada!', 'success');
      this.playSound('complete');
      this.recoverHp(2);
      this.checkDailyMissionProgress();
      if (this.currentPage === 'finance') this.renderFinance();
    }

    if (type === 'finance-goal') {
      const name = document.getElementById('fgoal-name').value.trim();
      const target = parseFloat(document.getElementById('fgoal-target').value);

      if (!name) { this.showToast('Digite um nome para a meta.', 'error'); return; }
      if (!target || target <= 0) { this.showToast('Digite um valor de meta válido.', 'error'); return; }

      this.data.finance.goals.push({
        id: this.generateId(),
        name,
        targetValue: target,
        savedValue: 0,
        createdAt: new Date().toISOString()
      });

      this.saveData();
      this.closeModal();
      this.showToast('Meta financeira criada!', 'success');
      this.playSound('complete');
      if (this.currentPage === 'finance') this.renderFinance();
    }

    if (type === 'finance-goal-add') {
      const value = parseFloat(document.getElementById('fgoal-add-value').value);
      const goal = this.data.finance.goals.find(g => g.id === this.pendingFinanceGoalId);

      if (!goal) { this.closeModal(); return; }
      if (!value || value <= 0) { this.showToast('Digite um valor válido.', 'error'); return; }

      goal.savedValue += value;
      this.pendingFinanceGoalId = null;
      this.saveData();
      this.closeModal();
      this.showToast('Valor adicionado à meta!', 'success');
      this.playSound('complete');
      if (this.currentPage === 'finance') this.renderFinance();
    }

    if (type === 'skill-node' || type === 'skill-node-edit') {
      const name = document.getElementById('skill-name').value.trim();
      const description = document.getElementById('skill-desc').value.trim();
      const deadline = document.getElementById('skill-deadline').value || null;
      const xp = Math.max(0, parseInt(document.getElementById('skill-xp').value, 10) || 0);
      const hpReward = Math.max(0, parseInt(document.getElementById('skill-hp').value, 10) || 0);

      if (!name) { this.showToast('Digite um nome.', 'error'); return; }

      if (type === 'skill-node-edit') {
        this.editSkillNode(this.editingSkillNodeId, { name, description, deadline, xp, hpReward });
        this.editingSkillNodeId = null;
      } else {
        const parentId = document.getElementById('form-skill-node').dataset.parentId || null;
        this.addSkillNode(parentId, { name, description, deadline, xp, hpReward });
      }
      this.closeModal();
    }

    if (type === 'skill-mission') {
      const name = document.getElementById('mission-name').value.trim();
      const xp = parseInt(document.getElementById('mission-xp').value, 10) || 10;
      const nodeId = this.pendingGoalIdForMission;
      if (!name) { this.showToast('Digite um nome para a missão.', 'error'); return; }
      this.pendingGoalIdForMission = null;
      this.closeModal();
      this.addSkillMission(nodeId, { name, xp });
    }
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 3 — TAREFAS
     ═══════════════════════════════════════════════════════════ */
  importTasksFromPlanning() {
    const todayStr = new Date().toDateString();
    const todayIso = new Date().toISOString().slice(0, 10);
    let imported = 0;
    (this.data.planning.years || []).forEach((y) => (y.seasons || []).forEach((se) => (se.months || []).forEach((m) => (m.weeks || []).forEach((w) => (w.days || []).forEach((d) => {
      if (new Date(d.date).toDateString() !== todayStr) return;
      ['criticalMissions', 'normalMissions', 'extraMissions'].forEach((k) => {
        (d[k] || []).forEach((mi) => {
          if (mi.status !== 'completed' && !mi.importedAsTask) {
            this.data.tasks.push({
              id: this.generateId(), title: mi.name, description: 'Importado do Planejamento',
              areaId: null, subjectId: null, priority: k === 'criticalMissions' ? 'alta' : 'media',
              dueDate: todayIso, status: 'pending', completedAt: null
            });
            mi.importedAsTask = true;
            imported += 1;
          }
        });
      });
    })))));

    if (imported > 0) {
      this.saveData();
      this.showToast(`${imported} tarefa(s) importada(s) do Planejamento!`, 'success');
    } else {
      this.showToast('Nenhuma missão pendente para hoje no Planejamento.', 'info');
    }
    if (this.currentPage === 'tasks') this.renderTasks();
  },

  renderTasks() {
    const main = document.getElementById('main-content');
    const today = new Date(new Date().toDateString());

    const filters = [
      { key: 'all', label: 'Todas' },
      { key: 'pending', label: 'Pendentes' },
      { key: 'in-progress', label: 'Em Andamento' },
      { key: 'completed', label: 'Concluídas' },
      { key: 'overdue', label: 'Atrasadas' }
    ];

    const matches = (t) => {
      const isOverdue = t.status !== 'completed' && t.dueDate && new Date(t.dueDate) < today;
      const isToday = t.status !== 'completed' && t.dueDate && new Date(t.dueDate).toDateString() === today.toDateString();
      switch (this.taskFilter) {
        case 'pending': return t.status !== 'completed' && !isOverdue;
        case 'in-progress': return t.status !== 'completed' && isToday;
        case 'completed': return t.status === 'completed';
        case 'overdue': return isOverdue;
        default: return true;
      }
    };

    const filtered = this.data.tasks.filter(matches).sort((a, b) => {
      if (a.status === 'completed' && b.status !== 'completed') return 1;
      if (b.status === 'completed' && a.status !== 'completed') return -1;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate) - new Date(b.dueDate);
    });

    main.innerHTML = `
      <div class="page-header-row">
        <h2 class="page-title">Tarefas</h2>
        <button id="btn-new-task" class="btn btn-primary btn-sm">+ Nova Tarefa</button>
      </div>
      <div class="filter-tabs" id="task-filter-tabs">
        ${filters.map(f => `<button class="filter-tab ${this.taskFilter === f.key ? 'active' : ''}" data-filter="${f.key}">${f.label}</button>`).join('')}
      </div>
      <div class="section-list" id="tasks-list">
        ${filtered.length === 0 ? this.renderQuickActionsPanel([
          { id: 'new-task', icon: '📝', label: 'Criar Tarefa' },
          { id: 'import-planning', icon: '📥', label: 'Importar do Planejamento' }
        ]) + this.emptyStateHtml('✅', 'Nenhuma tarefa por aqui') : filtered.map(t => this.renderTaskItem(t, true)).join('')}
      </div>
    `;

    document.querySelectorAll('[data-quick-action="new-task"]').forEach(btn => {
      btn.addEventListener('click', () => this.openModal('task', 'Nova Tarefa', this.getTaskForm()));
    });
    document.querySelectorAll('[data-quick-action="import-planning"]').forEach(btn => {
      btn.addEventListener('click', () => this.importTasksFromPlanning());
    });

    document.querySelectorAll('#task-filter-tabs .filter-tab').forEach(btn => {
      btn.addEventListener('click', () => { this.taskFilter = btn.dataset.filter; this.renderTasks(); });
    });

    document.querySelectorAll('[data-toggle-task]').forEach(btn => {
      btn.addEventListener('click', () => this.toggleTaskStatus(btn.dataset.toggleTask));
    });
    document.querySelectorAll('[data-delete-task]').forEach(btn => {
      btn.addEventListener('click', () => this.deleteTask(btn.dataset.deleteTask));
    });

    document.getElementById('btn-new-task').addEventListener('click', () => {
      this.openModal('task', 'Nova Tarefa', this.getTaskForm());
    });
  },

  toggleTaskStatus(taskId) {
    const task = this.data.tasks.find(t => t.id === taskId);
    if (!task) return;

    if (task.status === 'completed') {
      task.status = 'pending';
      task.completedAt = null;
    } else {
      task.status = 'completed';
      task.completedAt = new Date().toISOString();
      this.addXp(20, task.areaId);
      this.recoverHp(5);
      this.playSound('complete');
      this.checkAchievements && this.checkAchievements();
      const area = this.data.areas.find(a => a.id === task.areaId);
      this.logTimelineEvent('task', '✅', task.title, area ? area.name : 'Tarefa concluída', task.completedAt);
    }

    this.saveData();
    if (this.currentPage === 'tasks') this.renderTasks();
    if (this.currentPage === 'dashboard') this.renderDashboard();
  },

  deleteTask(taskId) {
    this.data.tasks = this.data.tasks.filter(t => t.id !== taskId);
    this.saveData();
    this.showToast('Tarefa excluída.', 'info');
    if (this.currentPage === 'tasks') this.renderTasks();
    if (this.currentPage === 'dashboard') this.renderDashboard();
  },

  checkOverdueItems() {
    const today = new Date(new Date().toDateString());
    let changed = false;

    this.data.tasks.forEach(t => {
      if (t.status !== 'completed' && t.dueDate && new Date(t.dueDate) < today && !t.overdueNotified) {
        t.overdueNotified = true;
        changed = true;
        this.addNotification('Tarefa atrasada', `"${t.title}" passou da data prevista.`);
      }
    });

    if (changed) this.saveData();
    if (this.currentPage === 'tasks') this.renderTasks();
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 3 — METAS
     ═══════════════════════════════════════════════════════════ */
  renderGoals() {
    const main = document.getElementById('main-content');
    const expanded = !!this.expandedLists.goals;

    const filters = [
      { key: 'all', label: 'Todas' },
      { key: 'not-started', label: 'Não Iniciadas' },
      { key: 'in-progress', label: 'Em Andamento' },
      { key: 'ready', label: 'Prontas' },
      { key: 'completed', label: 'Concluídas' }
    ];

    const all = this.data.goals;
    const filtered = all.filter(g => this.goalFilter === 'all' || g.status === this.goalFilter);
    const collapseActive = this.goalFilter === 'all' && !expanded && filtered.length > 4;
    const priorityOrder = { ready: 0, 'in-progress': 1, 'not-started': 2, completed: 3 };
    const displayList = collapseActive
      ? filtered.slice().sort((a, b) => (priorityOrder[a.status] ?? 9) - (priorityOrder[b.status] ?? 9)).slice(0, 4)
      : filtered;

    main.innerHTML = `
      <div class="page-header-row">
        <h2 class="page-title">Metas</h2>
        <button id="btn-new-goal" class="btn btn-primary btn-sm">+ Nova Meta</button>
      </div>

      ${all.length === 0 ? '' : this.renderSummaryMetrics([
        { value: all.length, label: 'Total' },
        { value: all.filter(g => g.status === 'ready').length, label: 'Prontas' },
        { value: all.filter(g => g.status === 'in-progress').length, label: 'Em andamento' },
        { value: all.filter(g => g.status === 'completed').length, label: 'Concluídas' }
      ])}

      <div class="filter-tabs" id="goal-filter-tabs">
        ${filters.map(f => `<button class="filter-tab ${this.goalFilter === f.key ? 'active' : ''}" data-filter="${f.key}">${f.label}</button>`).join('')}
      </div>
      ${filtered.length > 4 && this.goalFilter === 'all' ? this.renderSectionToggleHeader(expanded ? 'Todas as metas' : 'Mais relevantes', 'goals', expanded) : ''}
      <div id="goals-list">
        ${filtered.length === 0 ? this.emptyStateHtml('🗺️', 'Nenhuma meta por aqui') : displayList.map(g => this.renderGoalCard(g)).join('')}
      </div>
    `;

    document.querySelectorAll('#goal-filter-tabs .filter-tab').forEach(btn => {
      btn.addEventListener('click', () => { this.goalFilter = btn.dataset.filter; this.renderGoals(); });
    });
    this.attachListToggleListeners(() => this.renderGoals());

    document.getElementById('btn-new-goal').addEventListener('click', () => {
      this.openModal('goal', 'Nova Meta', this.getGoalForm());
    });

    document.querySelectorAll('[data-complete-goal]').forEach(btn => {
      btn.addEventListener('click', () => this.completeGoal(btn.dataset.completeGoal));
    });
    document.querySelectorAll('[data-delete-goal]').forEach(btn => {
      btn.addEventListener('click', () => this.deleteGoal(btn.dataset.deleteGoal));
    });
    document.querySelectorAll('[data-add-mission]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.pendingGoalIdForMission = btn.dataset.addMission;
        this.openModal('mission', 'Nova Missão', this.getMissionForm());
      });
    });
    document.querySelectorAll('[data-complete-mission]').forEach(btn => {
      btn.addEventListener('click', () => this.completeMission(btn.dataset.goalId, btn.dataset.completeMission));
    });
  },

  renderGoalCard(g) {
    const area = this.data.areas.find(a => a.id === g.areaId);
    const missions = g.missions || [];
    const done = missions.filter(m => m.status === 'completed').length;
    const pct = missions.length ? Math.round((done / missions.length) * 100) : 0;
    const statusLabels = { 'not-started': 'Não Iniciada', 'in-progress': 'Em Andamento', 'ready': 'Pronta para Conclusão', 'completed': 'Concluída' };
    const isCompleted = g.status === 'completed';
    const isReady = g.status === 'ready';

    return `
      <div class="goal-card ${isReady ? 'goal-card-ready' : ''}">
        <div class="goal-card-top">
          <div class="goal-card-icon">${area ? area.icon : '🎯'}</div>
          <div style="flex:1; min-width:0;">
            <div class="goal-card-name">${this.escapeHtml(g.name)}</div>
            ${g.description ? `<div class="goal-card-desc">${this.escapeHtml(g.description)}</div>` : ''}
            <span class="goal-status-badge status-${g.status}">${statusLabels[g.status] || g.status}</span>
          </div>
          ${g.deadline ? `<div class="goal-card-deadline">📅 ${this.formatDate(g.deadline)}</div>` : ''}
        </div>

        ${missions.length > 0 ? `
          <div class="goal-progress-row">
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            <span class="goal-progress-pct">${done}/${missions.length}</span>
          </div>
          <div class="goal-missions-list">
            ${missions.map(m => `
              <div class="goal-mission-mini ${m.status === 'completed' ? 'done' : ''}">
                <button class="task-checkbox" style="width:18px;height:18px;font-size:10px;${m.status === 'completed' ? 'background:var(--success);border-color:var(--success);' : ''}"
                  data-complete-mission="${m.id}" data-goal-id="${g.id}" ${m.status === 'completed' ? 'disabled' : ''}>${m.status === 'completed' ? '✓' : ''}</button>
                <span>${this.escapeHtml(m.name)} <span style="color:var(--accent); font-weight:700;">+${m.xp} XP</span></span>
              </div>`).join('')}
          </div>` : ''}

        ${isReady ? `<p class="goal-ready-hint">🏆 100% concluída — reivindique a recompensa abaixo!</p>` : ''}

        <div class="goal-actions">
          <button class="btn btn-outline btn-sm" data-add-mission="${g.id}">+ Missão</button>
          ${!isCompleted && (isReady || missions.length === 0) ? `<button class="btn ${isReady ? 'btn-primary btn-glow' : 'btn-secondary'} btn-sm" data-complete-goal="${g.id}">${isReady ? '🏆 Concluir Meta' : 'Completar Meta'}</button>` : ''}
          ${!isCompleted && !isReady && missions.length > 0 ? `<span class="field-hint" style="align-self:center;">Complete as missões para liberar a conclusão</span>` : ''}
          <button class="btn btn-danger btn-sm" data-delete-goal="${g.id}">Excluir</button>
        </div>
      </div>`;
  },

  completeGoal(goalId) {
    const goal = this.data.goals.find(g => g.id === goalId);
    if (!goal || goal.status === 'completed') return;
    if (goal.missions.length > 0 && goal.status !== 'ready') return;
    goal.status = 'completed';
    goal.missions.forEach(m => { m.status = 'completed'; });
    this.saveData();
    this.addXp(100, goal.areaId);
    this.recoverHp(15);
    this.growHpMax(10);
    this.addNotification('Meta concluída!', `"${goal.name}" foi concluída. +100 XP`);
    this.showToast('Meta concluída! +100 XP', 'success');
    this.logTimelineEvent('goal', '🎯', goal.name, 'Meta concluída', new Date().toISOString());
    if (this.currentPage === 'goals') this.renderGoals();
    if (this.currentPage === 'dashboard') this.renderDashboard();
  },

  deleteGoal(goalId) {
    this.data.goals = this.data.goals.filter(g => g.id !== goalId);
    this.saveData();
    this.showToast('Meta excluída.', 'info');
    if (this.currentPage === 'goals') this.renderGoals();
    if (this.currentPage === 'dashboard') this.renderDashboard();
  },

  getGoalForm() {
    return `
      <form id="form-goal" data-form="goal">
        <div class="form-group">
          <label class="field-label" for="goal-name">Nome da meta</label>
          <input type="text" id="goal-name" class="input-field" placeholder="Ex: Aprender React" maxlength="60" required>
        </div>
        <div class="form-group">
          <label class="field-label" for="goal-desc">Descrição</label>
          <textarea id="goal-desc" class="input-field" placeholder="Detalhes (opcional)"></textarea>
        </div>
        <div class="form-group">
          <label class="field-label" for="goal-area">Área</label>
          <select id="goal-area" class="input-field">
            <option value="">Sem área</option>
            ${this.getAreaOptions()}
          </select>
        </div>
        <div class="form-group">
          <label class="field-label" for="goal-deadline">Prazo</label>
          <input type="date" id="goal-deadline" class="input-field">
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="btn-cancel-goal">Cancelar</button>
          <button type="submit" class="btn btn-primary">Criar Meta</button>
        </div>
      </form>`;
  },

  getMissionForm() {
    return `
      <form id="form-mission" data-form="mission">
        <div class="form-group">
          <label class="field-label" for="mission-name">Nome da missão</label>
          <input type="text" id="mission-name" class="input-field" placeholder="Ex: Concluir módulo 1" maxlength="60" required>
        </div>
        <div class="form-group">
          <label class="field-label" for="mission-xp">Recompensa em XP</label>
          <input type="number" id="mission-xp" class="input-field" value="10" min="5" max="500" step="5">
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="btn-cancel-mission">Cancelar</button>
          <button type="submit" class="btn btn-primary">Adicionar Missão</button>
        </div>
      </form>`;
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 3 — MISSÕES (visão consolidada)
     ═══════════════════════════════════════════════════════════ */
  renderMissions() {
    const main = document.getElementById('main-content');

    const allMissions = [];
    this.data.goals.forEach(g => {
      (g.missions || []).forEach(m => allMissions.push({ ...m, goalName: g.name, goalId: g.id }));
    });

    allMissions.sort((a, b) => {
      if (a.status === 'completed' && b.status !== 'completed') return 1;
      if (b.status === 'completed' && a.status !== 'completed') return -1;
      return 0;
    });

    main.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">Missões</h2>
        <p class="page-date">Todas as missões das suas metas</p>
      </div>
      <div class="section-list" id="missions-list">
        ${allMissions.length === 0 ? this.emptyStateHtml('🧩', 'Nenhuma missão criada ainda. Crie uma meta e adicione missões a ela.') : allMissions.map(m => `
          <div class="mission-row ${m.status === 'completed' ? 'completed' : ''}">
            <div class="mission-icon">🧩</div>
            <div style="flex:1; min-width:0;">
              <div class="mission-name">${this.escapeHtml(m.name)}</div>
              <div class="mission-parent">${this.escapeHtml(m.goalName)}</div>
            </div>
            <div class="mission-xp">+${m.xp} XP</div>
            ${m.status !== 'completed' ? `<button class="btn btn-secondary btn-sm" data-complete-mission="${m.id}" data-goal-id="${m.goalId}">Completar</button>` : `<span class="badge badge-baixa">Feita</span>`}
          </div>`).join('')}
      </div>
    `;

    document.querySelectorAll('[data-complete-mission]').forEach(btn => {
      btn.addEventListener('click', () => this.completeMission(btn.dataset.goalId, btn.dataset.completeMission));
    });
  },

  completeMission(goalId, missionId) {
    const goal = this.data.goals.find(g => g.id === goalId);
    if (!goal) return;
    const mission = goal.missions.find(m => m.id === missionId);
    if (!mission || mission.status === 'completed') return;

    mission.status = 'completed';
    mission.completedAt = new Date().toISOString();
    if (goal.status === 'not-started') goal.status = 'in-progress';

    const allDone = goal.missions.length > 0 && goal.missions.every(m => m.status === 'completed');
    if (allDone && goal.status !== 'completed') goal.status = 'ready';

    this.saveData();
    this.addXp(mission.xp, goal.areaId);
    this.recoverHp(6);
    this.playSound('complete');

    if (allDone) {
      this.showToast(`Todas as missões de "${goal.name}" concluídas! Vá em Metas para reivindicar a recompensa. 🏆`, 'success');
      this.addNotification('Meta pronta para conclusão!', `"${goal.name}" está 100% — falta só reivindicar a recompensa.`);
    } else {
      this.showToast(`Missão concluída! +${mission.xp} XP`, 'xp');
    }

    this.checkDailyMissionProgress();
    if (this.currentPage === 'goals') this.renderGoals();
    if (this.currentPage === 'missions') this.renderMissions();
    if (this.currentPage === 'dashboard') this.renderDashboard();
  },

  /* ═══════════════════════════════════════════════════════════
     ÁRVORE DE SUBMETAS — hierarquia ilimitada de metas, submetas
     e missões. Independente do sistema de Metas simples já
     existente; não reconfigura o XP, apenas reutiliza addXp().
     ═══════════════════════════════════════════════════════════ */

  /** Progresso (%) de um nó: folha = 0 ou 100; ramo = média dos filhos. */
  getNodePercent(node) {
    const missions = node.missions || [];
    const children = node.children || [];
    if (children.length === 0 && missions.length === 0) {
      return node.status === 'completed' ? 100 : 0;
    }
    const parts = [
      ...children.map((c) => this.getNodePercent(c)),
      ...missions.map((m) => (m.status === 'completed' ? 100 : 0))
    ];
    return parts.reduce((a, b) => a + b, 0) / parts.length;
  },

  /** Soma o XP de todos os nós já concluídos dentro desta subárvore (incluindo o próprio nó). */
  getNodeAccumulatedXp(node) {
    let total = node.completedAt ? (node.xp || 0) : 0;
    (node.children || []).forEach((c) => { total += this.getNodeAccumulatedXp(c); });
    return total;
  },

  /** Converte um total de XP acumulado num nível, usando a mesma curva do sistema global. */
  levelFromTotalXp(totalXp) {
    let level = 1;
    let remaining = totalXp;
    while (remaining >= this.getXpForLevel(level)) {
      remaining -= this.getXpForLevel(level);
      level += 1;
      if (level > 999) break; // proteção contra loop infinito
    }
    return level;
  },

  getNodeLevel(node) {
    return this.levelFromTotalXp(this.getNodeAccumulatedXp(node));
  },

  findSkillNode(id, nodes) {
    const list = nodes || this.data.skillTrees;
    for (const n of list) {
      if (n.id === id) return n;
      if (n.children && n.children.length) {
        const found = this.findSkillNode(id, n.children);
        if (found) return found;
      }
    }
    return null;
  },

  findSkillNodeParentArray(id, nodes) {
    const list = nodes || this.data.skillTrees;
    for (const n of list) {
      if (n.children && n.children.some((c) => c.id === id)) return n.children;
      if (n.children && n.children.length) {
        const found = this.findSkillNodeParentArray(id, n.children);
        if (found) return found;
      }
    }
    return null;
  },

  /**
   * Recalcula o progresso em pós-ordem (filhos primeiro). NÃO concede
   * recompensa automaticamente — apenas atualiza o percentual. A
   * recompensa (XP + HP máximo) só é entregue quando o usuário clica
   * em "Concluir" (ver claimSkillNode), mesmo que o nó já esteja 100%.
   */
  recalcSkillTree(node) {
    return this.getNodePercent(node);
  },

  recalcAllSkillTrees() {
    this.data.skillTrees.forEach((root) => this.recalcSkillTree(root));
    this.saveData();
  },

  /** Reivindica manualmente a recompensa de um nó que já está em 100%. */
  claimSkillNode(nodeId) {
    const node = this.findSkillNode(nodeId);
    if (!node) return;
    const percent = this.getNodePercent(node);
    if (percent < 100) {
      this.showToast('Este item ainda não está 100% concluído.', 'error');
      return;
    }
    if (node.completedAt) return;

    node.completedAt = new Date().toISOString();
    if (node.xp) this.addXp(node.xp);
    if (node.hpReward) this.growHpMax(node.hpReward);
    this.recoverHp(10);
    this.playSound('complete');
    this.showToast(`🏆 "${node.name}" concluído! +${node.xp || 0} XP`, 'success');
    this.logTimelineEvent('goal', '🎯', node.name, 'Meta/submeta concluída', node.completedAt);
    this.saveData();
    this.renderSkillTree();
  },

  toggleSkillLeaf(nodeId) {
    const node = this.findSkillNode(nodeId);
    if (!node || (node.children && node.children.length > 0) || node.completedAt) return;

    const wasCompleted = node.status === 'completed';
    node.status = wasCompleted ? 'pending' : 'completed';

    if (!wasCompleted) {
      this.recoverHp(4);
      this.playSound('complete');
    }

    this.recalcAllSkillTrees();
    this.showToast(wasCompleted ? 'Missão reaberta.' : 'Marcado! Falta reivindicar quando tudo estiver 100%.', wasCompleted ? 'info' : 'success');
    this.renderSkillTree();
  },

  addSkillNode(parentId, payload) {
    const newNode = {
      id: this.generateId(),
      name: payload.name,
      description: payload.description,
      deadline: payload.deadline || null,
      xp: payload.xp,
      hpReward: payload.hpReward,
      status: 'pending',
      createdAt: new Date().toISOString(),
      completedAt: null,
      children: [],
      missions: [],
    };

    if (!parentId) {
      this.data.skillTrees.push(newNode);
    } else {
      const parent = this.findSkillNode(parentId);
      if (!parent) return;
      if (!parent.children) parent.children = [];
      parent.children.push(newNode);
      // um nó que ganha filhos deixa de poder ser marcado manualmente
      parent.status = 'pending';
      this.expandedSkillNodes.add(parent.id);
    }

    this.recalcAllSkillTrees();
    this.showToast('Adicionado!', 'success');
    this.renderSkillTree();
  },

  editSkillNode(nodeId, payload) {
    const node = this.findSkillNode(nodeId);
    if (!node) return;
    node.name = payload.name;
    node.description = payload.description;
    node.deadline = payload.deadline || null;
    node.xp = payload.xp;
    node.hpReward = payload.hpReward;
    this.saveData();
    this.showToast('Atualizado!', 'success');
    this.renderSkillTree();
  },

  /** Adiciona uma missão (checklist com XP) diretamente a um nó da árvore, igual às Metas simples. */
  addSkillMission(nodeId, payload) {
    const node = this.findSkillNode(nodeId);
    if (!node) return;
    if (!node.missions) node.missions = [];
    node.missions.push({ id: this.generateId(), name: payload.name, xp: payload.xp, status: 'pending' });
    if (node.status === 'not-started' || !node.status) node.status = 'pending';
    this.expandedSkillNodes.add(node.id);
    this.recalcAllSkillTrees();
    this.showToast('Missão adicionada!', 'success');
    this.renderSkillTree();
  },

  completeSkillMission(nodeId, missionId) {
    const node = this.findSkillNode(nodeId);
    if (!node) return;
    const mission = (node.missions || []).find((m) => m.id === missionId);
    if (!mission || mission.status === 'completed') return;
    mission.status = 'completed';
    mission.completedAt = new Date().toISOString();
    this.recalcAllSkillTrees();
    this.addXp(mission.xp);
    this.recoverHp(4);
    this.playSound('complete');
    this.showToast(`Missão concluída! +${mission.xp} XP`, 'xp');
    this.renderSkillTree();
  },

  deleteSkillMission(nodeId, missionId) {
    const node = this.findSkillNode(nodeId);
    if (!node) return;
    node.missions = (node.missions || []).filter((m) => m.id !== missionId);
    this.recalcAllSkillTrees();
    this.showToast('Missão removida.', 'info');
    this.renderSkillTree();
  },

  deleteSkillNode(nodeId) {
    if (!window.confirm('Excluir este item e tudo o que está dentro dele (submetas/missões)? Esta ação não pode ser desfeita.')) {
      return;
    }
    const rootIdx = this.data.skillTrees.findIndex((n) => n.id === nodeId);
    if (rootIdx !== -1) {
      this.data.skillTrees.splice(rootIdx, 1);
    } else {
      const arr = this.findSkillNodeParentArray(nodeId);
      if (arr) {
        const idx = arr.findIndex((n) => n.id === nodeId);
        if (idx !== -1) arr.splice(idx, 1);
      }
    }
    this.expandedSkillNodes.delete(nodeId);
    this.recalcAllSkillTrees();
    this.showToast('Removido.', 'info');
    this.renderSkillTree();
  },

  renderSkillTree() {
    const main = document.getElementById('main-content');

    main.innerHTML = `
      <div class="page-header-row">
        <h2 class="page-title">🌳 Árvore de Metas</h2>
        <button id="btn-new-skill-root" class="btn btn-primary btn-sm">+ Nova Meta</button>
      </div>
      <p class="page-date" style="margin-bottom:16px;">Divide grandes objetivos em submetas e missões. Cada ramo evolui com o seu próprio nível — completar uma missão soma XP e HP máximo em cascata até a raiz.</p>
      <div id="skill-tree-list">
        ${this.data.skillTrees.length === 0
          ? this.emptyStateHtml('🌳', 'Nenhuma meta criada ainda. Comece com uma "Meta Principal".')
          : this.data.skillTrees.map((n) => this.renderSkillNode(n, 0)).join('')}
      </div>
    `;

    this.attachSkillTreeListeners();

    document.getElementById('btn-new-skill-root').addEventListener('click', () => {
      this.openModal('skill-node', 'Nova Meta Principal', this.getSkillNodeForm(null, null));
    });
  },

  renderSkillNode(node, depth) {
    const percent = this.getNodePercent(node);
    const level = this.getNodeLevel(node);
    const hasChildren = node.children && node.children.length > 0;
    const missions = node.missions || [];
    const hasMissions = missions.length > 0;
    const doneMissions = missions.filter((m) => m.status === 'completed').length;
    const expanded = depth === 0 || this.expandedSkillNodes.has(node.id);
    const isClaimed = !!node.completedAt;
    const isReady = percent >= 100 && !isClaimed;
    const isOverdue = node.deadline && !isClaimed && new Date(node.deadline) < new Date(new Date().toDateString());

    return `
      <div class="skill-node" style="margin-left:${depth * 16}px;">
        <div class="skill-node-row ${isClaimed ? 'completed' : ''} ${isReady ? 'ready' : ''}">
          ${(hasChildren || hasMissions)
            ? `<button class="skill-toggle-btn" data-toggle-branch="${node.id}" aria-label="Expandir/recolher">${expanded ? '▾' : '▸'}</button>`
            : `<button class="task-checkbox ${node.status === 'completed' ? 'checked' : ''}" data-toggle-leaf="${node.id}" aria-label="Marcar missão" ${isClaimed ? 'disabled' : ''}>${node.status === 'completed' ? '✓' : ''}</button>`}
          <div class="skill-node-body">
            <div class="skill-node-name">${this.escapeHtml(node.name)} <span class="skill-node-level">Nv. ${level}</span></div>
            ${node.description ? `<div class="skill-node-desc">${this.escapeHtml(node.description)}</div>` : ''}
            ${node.deadline ? `<div class="goal-card-deadline" style="text-align:left; margin-top:2px;">${isOverdue ? '⚠️' : '📅'} ${this.formatDate(node.deadline)}</div>` : ''}
            <div class="progress-track" style="margin-top:6px;"><div class="progress-fill" style="width:${percent}%"></div></div>
            <div class="skill-node-meta">${Math.round(percent)}%${hasMissions ? ` • ${doneMissions}/${missions.length} missões` : ''}${node.xp ? ` • +${node.xp} XP` : ''}${node.hpReward ? ` • +${node.hpReward} HP máx` : ''}</div>
            ${hasMissions ? `
              <div class="goal-missions-list" style="margin-top:8px;">
                ${missions.map((m) => `
                  <div class="goal-mission-mini ${m.status === 'completed' ? 'done' : ''}">
                    <button class="task-checkbox" style="width:18px;height:18px;font-size:10px;${m.status === 'completed' ? 'background:var(--success);border-color:var(--success);' : ''}"
                      data-complete-node-mission="${m.id}" data-node-id="${node.id}" ${m.status === 'completed' ? 'disabled' : ''}>${m.status === 'completed' ? '✓' : ''}</button>
                    <span>${this.escapeHtml(m.name)} <span style="color:var(--accent); font-weight:700;">+${m.xp} XP</span></span>
                    <button class="item-delete-btn" style="margin-left:auto;" data-delete-node-mission="${m.id}" data-node-id="${node.id}" aria-label="Remover missão">🗑️</button>
                  </div>`).join('')}
              </div>` : ''}
            ${isReady ? `<button class="btn btn-primary btn-glow btn-sm" style="margin-top:8px;" data-claim-node="${node.id}">🏆 Concluir e Reivindicar</button>` : ''}
          </div>
          <div class="item-actions">
            <button class="item-delete-btn" data-add-node-mission="${node.id}" aria-label="Adicionar missão" title="Adicionar missão">🧩</button>
            <button class="item-delete-btn" data-add-child="${node.id}" aria-label="Adicionar submeta" title="Adicionar submeta">➕</button>
            <button class="item-delete-btn" data-edit-node="${node.id}" aria-label="Editar">✏️</button>
            <button class="item-delete-btn" data-delete-node="${node.id}" aria-label="Excluir">🗑️</button>
          </div>
        </div>
        ${hasChildren && expanded ? `<div class="skill-children">${node.children.map((c) => this.renderSkillNode(c, depth + 1)).join('')}</div>` : ''}
      </div>`;
  },

  attachSkillTreeListeners() {
    document.querySelectorAll('[data-toggle-branch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.toggleBranch;
        if (this.expandedSkillNodes.has(id)) this.expandedSkillNodes.delete(id);
        else this.expandedSkillNodes.add(id);
        this.renderSkillTree();
      });
    });
    document.querySelectorAll('[data-toggle-leaf]').forEach((btn) => {
      btn.addEventListener('click', () => this.toggleSkillLeaf(btn.dataset.toggleLeaf));
    });
    document.querySelectorAll('[data-add-child]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.openModal('skill-node', 'Nova Submeta', this.getSkillNodeForm(null, btn.dataset.addChild));
      });
    });
    document.querySelectorAll('[data-edit-node]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const node = this.findSkillNode(btn.dataset.editNode);
        if (!node) return;
        this.editingSkillNodeId = node.id;
        this.openModal('skill-node-edit', `Editar — ${node.name}`, this.getSkillNodeForm(node, null));
      });
    });
    document.querySelectorAll('[data-delete-node]').forEach((btn) => {
      btn.addEventListener('click', () => this.deleteSkillNode(btn.dataset.deleteNode));
    });
    document.querySelectorAll('[data-claim-node]').forEach((btn) => {
      btn.addEventListener('click', () => this.claimSkillNode(btn.dataset.claimNode));
    });
    document.querySelectorAll('[data-add-node-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.pendingGoalIdForMission = btn.dataset.addNodeMission;
        this.openModal('skill-mission', 'Nova Missão', this.getMissionForm());
      });
    });
    document.querySelectorAll('[data-complete-node-mission]').forEach((btn) => {
      btn.addEventListener('click', () => this.completeSkillMission(btn.dataset.nodeId, btn.dataset.completeNodeMission));
    });
    document.querySelectorAll('[data-delete-node-mission]').forEach((btn) => {
      btn.addEventListener('click', () => this.deleteSkillMission(btn.dataset.nodeId, btn.dataset.deleteNodeMission));
    });
  },

  getSkillNodeForm(existingNode, parentIdForNew) {
    const isEdit = !!existingNode;
    return `
      <form id="form-skill-node" data-form="${isEdit ? 'skill-node-edit' : 'skill-node'}" data-parent-id="${parentIdForNew || ''}">
        <div class="form-group">
          <label class="field-label" for="skill-name">Nome</label>
          <input type="text" id="skill-name" class="input-field" maxlength="60" required value="${isEdit ? this.escapeHtml(existingNode.name) : ''}">
        </div>
        <div class="form-group">
          <label class="field-label" for="skill-desc">Descrição</label>
          <textarea id="skill-desc" class="input-field" maxlength="200">${isEdit ? this.escapeHtml(existingNode.description || '') : ''}</textarea>
        </div>
        <div class="form-group">
          <label class="field-label" for="skill-deadline">Prazo</label>
          <input type="date" id="skill-deadline" class="input-field" value="${isEdit && existingNode.deadline ? existingNode.deadline : ''}">
        </div>
        <div class="form-group">
          <label class="field-label" for="skill-xp">XP ao concluir</label>
          <input type="number" id="skill-xp" class="input-field" min="0" max="500" value="${isEdit ? existingNode.xp : 20}">
        </div>
        <div class="form-group">
          <label class="field-label" for="skill-hp">HP máximo ganho ao concluir</label>
          <input type="number" id="skill-hp" class="input-field" min="0" max="50" value="${isEdit ? existingNode.hpReward : 5}">
        </div>
        <p class="field-hint" style="margin-bottom:14px;">Se este item ainda não tiver submetas ou missões, ele pode ser marcado diretamente como concluído. Assim que ganhar filhos ou missões, o progresso passa a ser automático (média entre eles) — a recompensa só é entregue quando você clicar em "Concluir e Reivindicar".</p>
        <div class="form-actions">
          ${isEdit ? `<button type="button" class="btn btn-danger" id="btn-delete-skill-form">Excluir</button>` : ''}
          <button type="button" class="btn btn-outline" id="btn-cancel-skill-node">Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar' : 'Criar'}</button>
        </div>
      </form>`;
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 4 — HÁBITOS
     ═══════════════════════════════════════════════════════════ */
  checkDailyHabits() {
    const todayStr = new Date().toDateString();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toDateString();
    let changed = false;

    this.data.habits.forEach(h => {
      const lastStr = h.lastCompleted ? new Date(h.lastCompleted).toDateString() : null;
      if (lastStr === todayStr) {
        if (!h.completedToday) { h.completedToday = true; changed = true; }
      } else {
        if (h.completedToday) { h.completedToday = false; changed = true; }
        if (lastStr && lastStr !== yesterdayStr && h.streak > 0) {
          h.streak = 0;
          changed = true;
        }
      }
    });

    if (changed) this.saveData();
  },

  completeHabit(habitId) {
    const h = this.data.habits.find(x => x.id === habitId);
    if (!h) return;

    if (h.completedToday) {
      h.completedToday = false;
      h.totalCompletions = Math.max(0, h.totalCompletions - 1);
      h.streak = Math.max(0, h.streak - 1);
      this.saveData();
    } else {
      h.completedToday = true;
      h.totalCompletions += 1;
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const lastStr = h.lastCompleted ? new Date(h.lastCompleted).toDateString() : null;
      h.streak = lastStr === yesterday.toDateString() ? h.streak + 1 : 1;
      h.bestStreak = Math.max(h.bestStreak || 0, h.streak);
      h.lastCompleted = new Date().toISOString();
      this.saveData();
      this.addXp(15, h.areaId);
      this.recoverHp(5);
      this.checkStreakHpMilestone(h.streak);
      this.playSound('complete');
      this.logTimelineEvent('habit', '🔥', h.name, `Sequência: ${h.streak} dia(s)`, h.lastCompleted);
    }

    if (this.currentPage === 'habits') this.renderHabits();
    if (this.currentPage === 'dashboard') this.renderDashboard();
  },

  deleteHabit(habitId) {
    this.data.habits = this.data.habits.filter(h => h.id !== habitId);
    this.saveData();
    this.showToast('Hábito excluído.', 'info');
    if (this.currentPage === 'habits') this.renderHabits();
    if (this.currentPage === 'dashboard') this.renderDashboard();
  },

  renderHabits() {
    const main = document.getElementById('main-content');
    const expanded = !!this.expandedLists.habits;
    const habits = this.data.habits;
    const doneToday = habits.filter((h) => h.completedToday).length;
    const bestStreak = habits.reduce((max, h) => Math.max(max, h.streak || 0), 0);
    const avgRate = habits.length ? Math.round(habits.reduce((sum, h) => {
      const daysSince = Math.max(1, Math.ceil((Date.now() - new Date(h.createdAt).getTime()) / 86400000) + 1);
      return sum + Math.min(100, Math.round((h.totalCompletions / daysSince) * 100));
    }, 0) / habits.length) : 0;

    const pending = habits.filter((h) => !h.completedToday).slice(0, 4);
    const visibleHabits = expanded ? habits : (pending.length ? pending : habits.slice(0, 4));

    main.innerHTML = `
      <div class="page-header-row">
        <h2 class="page-title">Hábitos</h2>
        <button id="btn-new-habit" class="btn btn-primary btn-sm">+ Novo Hábito</button>
      </div>

      ${habits.length === 0 ? '' : this.renderSummaryMetrics([
        { value: habits.length, label: 'Hábitos' },
        { value: `${doneToday}/${habits.length}`, label: 'Feitos hoje' },
        { value: `🔥${bestStreak}`, label: 'Melhor streak' },
        { value: `${avgRate}%`, label: 'Taxa média' }
      ])}

      ${habits.length > 4 ? this.renderSectionToggleHeader(expanded ? 'Todos os hábitos' : 'Pendentes hoje', 'habits', expanded) : ''}

      <div class="habits-grid" id="habits-grid">
        ${habits.length === 0 ? this.emptyStateHtml('🔥', 'Nenhum hábito criado ainda') : visibleHabits.map(h => this.renderHabitCard(h)).join('')}
      </div>
    `;

    document.querySelectorAll('[data-toggle-habit]').forEach(btn => {
      btn.addEventListener('click', () => this.completeHabit(btn.dataset.toggleHabit));
    });
    document.querySelectorAll('[data-delete-habit]').forEach(btn => {
      btn.addEventListener('click', (e) => { e.stopPropagation(); this.deleteHabit(btn.dataset.deleteHabit); });
    });
    document.querySelectorAll('[data-edit-habit]').forEach(btn => {
      btn.addEventListener('click', (e) => { e.stopPropagation(); this.openEditHabitModal(btn.dataset.editHabit); });
    });
    this.attachListToggleListeners(() => this.renderHabits());

    document.getElementById('btn-new-habit').addEventListener('click', () => {
      this.openModal('habit', 'Novo Hábito', this.getHabitForm());
    });
  },

  openEditHabitModal(habitId) {
    const habit = this.data.habits.find(h => h.id === habitId);
    if (!habit) return;
    this.editingHabitId = habitId;
    this.openModal('habit-edit', `Editar Hábito — ${habit.name}`, this.getHabitForm(habit));
  },

  renderHabitCard(h) {
    const area = this.data.areas.find(a => a.id === h.areaId);
    const daysSince = Math.max(1, Math.ceil((Date.now() - new Date(h.createdAt).getTime()) / 86400000) + 1);
    const rate = Math.min(100, Math.round((h.totalCompletions / daysSince) * 100));

    return `
      <div class="habit-card ${h.completedToday ? 'done-today' : ''}">
        <div class="habit-card-actions">
          <button class="item-delete-btn" data-edit-habit="${h.id}" aria-label="Editar hábito">✏️</button>
          <button class="item-delete-btn" data-delete-habit="${h.id}" aria-label="Excluir hábito">🗑️</button>
        </div>
        <div class="habit-card-top">
          <div>
            <div class="habit-card-name">${this.escapeHtml(h.name)}</div>
            ${h.description ? `<div class="habit-card-desc">${this.escapeHtml(h.description)}</div>` : ''}
            <span class="habit-freq-badge">${h.frequency === 'semanal' ? 'Semanal' : 'Diário'}</span>
            ${area ? `<span class="task-meta-chip" style="display:block; margin-top:6px;">${area.icon} ${this.escapeHtml(area.name)}</span>` : ''}
          </div>
          <button class="habit-checkbox ${h.completedToday ? 'checked' : ''}" data-toggle-habit="${h.id}" aria-label="Completar hábito hoje">${h.completedToday ? '✓' : ''}</button>
        </div>
        <div class="habit-stats-row">
          <div class="habit-stat"><div class="habit-stat-value">🔥${h.streak}</div><div class="habit-stat-label">Streak</div></div>
          <div class="habit-stat"><div class="habit-stat-value">${h.bestStreak || 0}</div><div class="habit-stat-label">Recorde</div></div>
          <div class="habit-stat"><div class="habit-stat-value">${h.totalCompletions}</div><div class="habit-stat-label">Total</div></div>
          <div class="habit-stat"><div class="habit-stat-value">${rate}%</div><div class="habit-stat-label">Taxa</div></div>
        </div>
      </div>`;
  },

  getHabitForm(habit) {
    const isEdit = !!habit;
    return `
      <form id="form-habit" data-form="${isEdit ? 'habit-edit' : 'habit'}">
        <div class="form-group">
          <label class="field-label" for="habit-name">Nome do hábito</label>
          <input type="text" id="habit-name" class="input-field" placeholder="Ex: Beber 2L de água" maxlength="50" required value="${isEdit ? this.escapeHtml(habit.name) : ''}">
        </div>
        <div class="form-group">
          <label class="field-label" for="habit-desc">Descrição</label>
          <textarea id="habit-desc" class="input-field" placeholder="Detalhes (opcional)">${isEdit ? this.escapeHtml(habit.description || '') : ''}</textarea>
        </div>
        <div class="form-group">
          <label class="field-label" for="habit-area">Área</label>
          <select id="habit-area" class="input-field">
            <option value="">Sem área</option>
            ${this.getAreaOptions(isEdit ? habit.areaId : null)}
          </select>
        </div>
        <div class="form-group">
          <label class="field-label" for="habit-frequency">Frequência</label>
          <select id="habit-frequency" class="input-field">
            <option value="diario" ${isEdit && habit.frequency === 'semanal' ? '' : 'selected'}>Diário</option>
            <option value="semanal" ${isEdit && habit.frequency === 'semanal' ? 'selected' : ''}>Semanal</option>
          </select>
        </div>
        <div class="form-actions">
          ${isEdit ? `<button type="button" class="btn btn-danger" id="btn-delete-habit-form">Excluir</button>` : ''}
          <button type="button" class="btn btn-outline" id="btn-cancel-habit">Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar' : 'Criar Hábito'}</button>
        </div>
      </form>`;
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 4 — ROTINA DIÁRIA
     ═══════════════════════════════════════════════════════════ */
  getTodayRoutines() {
    const dow = new Date().getDay();
    return this.data.routines
      .filter(r => r.days.includes(dow))
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  },

  toggleRoutine(routineId) {
    const todayStr = new Date().toDateString();
    if (!this.data.routineHistory[todayStr]) this.data.routineHistory[todayStr] = [];
    const list = this.data.routineHistory[todayStr];
    const idx = list.indexOf(routineId);

    if (idx === -1) {
      list.push(routineId);
      this.saveData();
      this.addXp(10);
      this.recoverHp(3);
      this.playSound('complete');
    } else {
      list.splice(idx, 1);
      this.saveData();
    }

    if (this.currentPage === 'routine') this.renderRoutine();
    if (this.currentPage === 'dashboard') this.renderDashboard();
  },

  getRoutineWeekData() {
    const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dow = d.getDay();
      const dateStr = d.toDateString();
      const scheduled = this.data.routines.filter(r => r.days.includes(dow));
      const completed = this.data.routineHistory[dateStr] || [];
      const doneCount = scheduled.filter(r => completed.includes(r.id)).length;
      const pct = scheduled.length ? Math.round((doneCount / scheduled.length) * 100) : 0;
      days.push({ date: dateStr, dayName: dayNames[dow], pct, hasScheduled: scheduled.length > 0 });
    }
    return days;
  },

  getRoutineCurrentStreak() {
    let streak = 0;
    const d = new Date();
    for (let i = 0; i < 400; i++) {
      const dow = d.getDay();
      const dateStr = d.toDateString();
      const scheduled = this.data.routines.filter(r => r.days.includes(dow));
      if (scheduled.length > 0) {
        const completed = this.data.routineHistory[dateStr] || [];
        const allDone = scheduled.every(r => completed.includes(r.id));
        if (allDone) streak++;
        else break;
      }
      d.setDate(d.getDate() - 1);
    }
    return streak;
  },

  getRoutineBestStreak() {
    let best = 0;
    let running = 0;
    const d = new Date();
    d.setDate(d.getDate() - 364);

    for (let i = 0; i < 365; i++) {
      const dow = d.getDay();
      const dateStr = d.toDateString();
      const scheduled = this.data.routines.filter(r => r.days.includes(dow));
      if (scheduled.length > 0) {
        const completed = this.data.routineHistory[dateStr] || [];
        const allDone = scheduled.every(r => completed.includes(r.id));
        running = allDone ? running + 1 : 0;
        best = Math.max(best, running);
      }
      d.setDate(d.getDate() + 1);
    }
    return best;
  },

  renderRoutineItem(r, completedIds, showActions) {
    const isDone = completedIds.includes(r.id);
    const dayLabels = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    return `
      <div class="routine-item ${isDone ? 'completed' : ''}">
        <div class="time-badge">${this.escapeHtml(r.time || '--:--')}</div>
        <button class="task-checkbox ${isDone ? 'checked' : ''}" data-toggle-routine="${r.id}" aria-label="Completar atividade">${isDone ? '✓' : ''}</button>
        <div style="flex:1; min-width:0;">
          <div class="routine-item-name">${this.escapeHtml(r.name)}</div>
          ${r.description ? `<div class="routine-item-desc">${this.escapeHtml(r.description)}</div>` : ''}
          <div class="days-mini">
            ${dayLabels.map((l, i) => `<span class="day-mini-pill ${r.days.includes(i) ? 'active' : ''}">${l}</span>`).join('')}
          </div>
        </div>
        ${showActions ? `
          <div class="item-actions">
            <button class="item-delete-btn" data-edit-routine="${r.id}" aria-label="Editar atividade">✏️</button>
            <button class="item-delete-btn" data-delete-routine="${r.id}" aria-label="Excluir atividade">🗑️</button>
          </div>` : ''}
      </div>`;
  },

  renderRoutine() {
    const main = document.getElementById('main-content');
    const todayRoutines = this.getTodayRoutines();
    const todayStr = new Date().toDateString();
    const completedIds = this.data.routineHistory[todayStr] || [];
    const pct = todayRoutines.length ? Math.round((todayRoutines.filter(r => completedIds.includes(r.id)).length / todayRoutines.length) * 100) : 0;

    const circumference = 2 * Math.PI * 52;
    const offset = circumference * (1 - pct / 100);

    const weekData = this.getRoutineWeekData();
    const currentStreak = this.getRoutineCurrentStreak();
    const bestStreak = this.getRoutineBestStreak();

    main.innerHTML = `
      <div class="page-header-row">
        <h2 class="page-title">Rotina</h2>
        <button id="btn-new-routine" class="btn btn-primary btn-sm">+ Nova Atividade</button>
      </div>

      <div class="circle-progress-wrap">
        <svg viewBox="0 0 120 120" class="circle-progress-svg">
          <defs>
            <linearGradient id="routineGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#6c5ce7"/>
              <stop offset="100%" stop-color="#00cec9"/>
            </linearGradient>
          </defs>
          <circle cx="60" cy="60" r="52" class="circle-track"></circle>
          <circle cx="60" cy="60" r="52" class="circle-fill" stroke="url(#routineGrad)"
            stroke-dasharray="${circumference}" stroke-dashoffset="${offset}"></circle>
        </svg>
        <div class="circle-progress-label">
          <span class="circle-progress-pct">${pct}%</span>
          <span class="circle-progress-sub">${todayRoutines.length ? 'concluído hoje' : 'sem atividades hoje'}</span>
        </div>
      </div>

      <div class="routine-streak-row">
        <div class="routine-streak-chip">
          <div class="routine-streak-chip-value">🔥 ${currentStreak}</div>
          <div class="routine-streak-chip-label">Sequência atual</div>
        </div>
        <div class="routine-streak-chip">
          <div class="routine-streak-chip-value">${bestStreak}</div>
          <div class="routine-streak-chip-label">Melhor sequência</div>
        </div>
      </div>

      <div class="content-section">
        <div class="section-header"><span class="section-title">📋 Atividades de Hoje</span></div>
        <div class="section-list" id="today-routines-list">
          ${todayRoutines.length === 0 ? this.emptyStateHtml('☀️', 'Nenhuma atividade programada para hoje') : todayRoutines.map(r => this.renderRoutineItem(r, completedIds, false)).join('')}
        </div>
      </div>

      <div class="card chart-card">
        <div class="chart-card-title">Cumprimento semanal</div>
        <div class="routine-week-chart">
          ${weekData.map(d => {
            const barClass = !d.hasScheduled ? '' : (d.pct === 100 ? 'full' : 'partial');
            const isToday = d.date === todayStr;
            return `
              <div class="routine-week-day">
                <div class="routine-week-bar-track">
                  <div class="routine-week-bar ${barClass}" style="height:${d.hasScheduled ? Math.max(4, d.pct) : 3}%"></div>
                </div>
                <span class="chart-day-label ${isToday ? 'is-today' : ''}">${d.dayName}</span>
              </div>`;
          }).join('')}
        </div>
      </div>

      <div class="content-section">
        <div class="section-header"><span class="section-title">🗂️ Todas as Atividades</span></div>
        <div class="section-list" id="all-routines-list">
          ${this.data.routines.length === 0 ? this.renderQuickActionsPanel([
            { id: 'new-routine', icon: '🔁', label: 'Criar Atividade' },
            { id: 'template-routine', icon: '⚡', label: 'Usar Início Rápido' }
          ]) + this.emptyStateHtml('🗂️', 'Nenhuma atividade cadastrada ainda') : this.data.routines.map(r => this.renderRoutineItem(r, completedIds, true)).join('')}
        </div>
      </div>
    `;

    document.querySelectorAll('[data-quick-action="new-routine"]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.tempSelectedDays = [];
        this.openModal('routine', 'Nova Atividade de Rotina', this.getRoutineForm());
      });
    });
    document.querySelectorAll('[data-quick-action="template-routine"]').forEach(btn => {
      btn.addEventListener('click', () => this.createDefaultRoutineTemplate());
    });

    document.querySelectorAll('[data-toggle-routine]').forEach(btn => {
      btn.addEventListener('click', () => this.toggleRoutine(btn.dataset.toggleRoutine));
    });
    document.querySelectorAll('[data-edit-routine]').forEach(btn => {
      btn.addEventListener('click', () => this.openEditRoutineModal(btn.dataset.editRoutine));
    });
    document.querySelectorAll('[data-delete-routine]').forEach(btn => {
      btn.addEventListener('click', () => this.deleteRoutine(btn.dataset.deleteRoutine));
    });

    document.getElementById('btn-new-routine').addEventListener('click', () => {
      this.tempSelectedDays = [];
      this.openModal('routine', 'Nova Atividade de Rotina', this.getRoutineForm());
    });
  },

  createDefaultRoutineTemplate() {
    const allDays = [0, 1, 2, 3, 4, 5, 6];
    const template = [
      { name: 'Acordar', description: 'Início do dia', time: '07:00', days: allDays },
      { name: 'Almoço', description: 'Pausa para refeição', time: '12:00', days: allDays },
      { name: 'Dormir', description: 'Rotina de sono', time: '22:30', days: allDays }
    ];
    template.forEach((t) => this.data.routines.push({ id: this.generateId(), ...t }));
    this.saveData();
    this.showToast('Início rápido criado! Ajuste os horários como quiser.', 'success');
    if (this.currentPage === 'routine') this.renderRoutine();
  },

  openEditRoutineModal(routineId) {
    const routine = this.data.routines.find(r => r.id === routineId);
    if (!routine) return;
    this.editingRoutineId = routineId;
    this.openModal('routine-edit', `Editar Atividade — ${routine.name}`, this.getRoutineForm(routine));
  },

  deleteRoutine(routineId) {
    this.data.routines = this.data.routines.filter(r => r.id !== routineId);
    Object.keys(this.data.routineHistory).forEach(dateKey => {
      this.data.routineHistory[dateKey] = this.data.routineHistory[dateKey].filter(id => id !== routineId);
    });
    this.saveData();
    this.showToast('Atividade excluída.', 'info');
    if (this.currentPage === 'routine') this.renderRoutine();
  },

  getRoutineForm(routine) {
    const isEdit = !!routine;
    const dayLabels = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    this.tempSelectedDays = isEdit ? routine.days.slice() : [];

    return `
      <form id="form-routine" data-form="${isEdit ? 'routine-edit' : 'routine'}">
        <div class="form-group">
          <label class="field-label" for="routine-name">Nome da atividade</label>
          <input type="text" id="routine-name" class="input-field" placeholder="Ex: Alongamento matinal" maxlength="50" required value="${isEdit ? this.escapeHtml(routine.name) : ''}">
        </div>
        <div class="form-group">
          <label class="field-label" for="routine-desc">Descrição</label>
          <textarea id="routine-desc" class="input-field" placeholder="Detalhes (opcional)">${isEdit ? this.escapeHtml(routine.description || '') : ''}</textarea>
        </div>
        <div class="form-group">
          <label class="field-label" for="routine-time">Horário</label>
          <input type="time" id="routine-time" class="input-field" value="${isEdit ? routine.time : '08:00'}">
        </div>
        <div class="form-group">
          <label class="field-label">Dias da semana</label>
          <div class="days-toggle" id="routine-days-picker">
            ${dayLabels.map((l, i) => `<button type="button" class="day-toggle-btn ${isEdit && routine.days.includes(i) ? 'selected' : ''}" data-day="${i}">${l.slice(0, 3)}</button>`).join('')}
          </div>
        </div>
        <div class="form-actions">
          ${isEdit ? `<button type="button" class="btn btn-danger" id="btn-delete-routine-form">Excluir</button>` : ''}
          <button type="button" class="btn btn-outline" id="btn-cancel-routine">Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar' : 'Criar Atividade'}</button>
        </div>
      </form>`;
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 5 — POMODORO
     ═══════════════════════════════════════════════════════════ */
  startPomodoro() {
    if (this.pomodoroIntervalId) return;

    if (!this.data.pomodoro.areaId && !this.data.pomodoro.subjectId) {
      this.showToast('Selecione uma área/disciplina antes de iniciar.', 'error');
      return;
    }

    if (this.data.pomodoro.mode === 'focus' && !this.pomodoroFocusStartedAt) {
      this.pomodoroFocusStartedAt = new Date();
    }

    this.data.pomodoro.running = true;
    this.saveData();

    this.pomodoroIntervalId = setInterval(() => {
      this.data.pomodoro.currentTime -= 1;
      if (this.data.pomodoro.currentTime <= 0) {
        this.completePomodoroCycle();
      } else {
        this.saveData();
        this.updatePomodoroDisplay();
        this.updatePomodoroCircle();
      }
    }, 1000);

    this.updatePomodoroDisplay();
  },

  pausePomodoro() {
    clearInterval(this.pomodoroIntervalId);
    this.pomodoroIntervalId = null;
    this.data.pomodoro.running = false;
    this.saveData();
    this.updatePomodoroDisplay();
  },

  resetPomodoro() {
    clearInterval(this.pomodoroIntervalId);
    this.pomodoroIntervalId = null;
    this.pomodoroFocusStartedAt = null;
    this.data.pomodoro.mode = 'focus';
    this.data.pomodoro.currentTime = this.data.pomodoro.workTime * 60;
    this.data.pomodoro.running = false;
    this.saveData();
    this.updatePomodoroDisplay();
    this.updatePomodoroCircle();
  },

  completePomodoroCycle() {
    clearInterval(this.pomodoroIntervalId);
    this.pomodoroIntervalId = null;
    this.playSound('complete');

    const p = this.data.pomodoro;
    if (p.mode === 'focus') {
      p.cycles += 1;

      // Registra automaticamente a sessão de estudo do ciclo de foco concluído
      const now = new Date();
      const start = this.pomodoroFocusStartedAt || new Date(now.getTime() - p.workTime * 60000);
      this.data.studySessions.unshift({
        id: this.generateId(),
        areaId: p.areaId || null,
        subjectId: p.subjectId || null,
        date: now.toISOString(),
        startTime: start.toTimeString().slice(0, 5),
        endTime: now.toTimeString().slice(0, 5),
        duration: p.workTime,
        notes: 'Pomodoro'
      });
      if (this.data.studySessions.length > 3000) this.data.studySessions.length = 3000;
      this.pomodoroFocusStartedAt = null;

      let subject = null;
      let xpAreaId = p.areaId || null;
      if (p.subjectId) {
        subject = this.data.subjects.find(s => s.id === p.subjectId);
        if (subject) subject.studyHours = (subject.studyHours || 0) + p.workTime / 60;
        if (!xpAreaId) {
          const eduArea = this.data.areas.find(a => a.name.toLowerCase() === 'educação');
          xpAreaId = eduArea ? eduArea.id : null;
        }
      }

      const area = this.data.areas.find(a => a.id === p.areaId);
      const label = subject ? `Estudo (Pomodoro): ${subject.name}` : (area ? `Estudo (Pomodoro): ${area.name}` : 'Sessão de estudo (Pomodoro)');
      this.logTimelineEvent('study', '📖', label, `${p.workTime} min`, now.toISOString());

      p.mode = 'break';
      p.currentTime = p.breakTime * 60;
      this.addNotification('Pomodoro concluído!', `Ciclo de foco finalizado. Hora de descansar ${p.breakTime} min.`);
      this.showToast('Ciclo de foco concluído! Hora da pausa 🎉', 'success');

      const xp = p.workTime * 5;
      this.addXp(xp, xpAreaId);
      this.recoverHp(Math.min(10, Math.round(p.workTime / 10)));
      if (this.currentPage === 'study') this.renderStudy();
    } else {
      p.mode = 'focus';
      p.currentTime = p.workTime * 60;
      this.addNotification('Pausa terminada!', 'Hora de focar novamente.');
      this.showToast('Pausa concluída! Vamos focar 💪', 'info');
    }

    p.running = false;
    this.saveData();
    this.updatePomodoroDisplay();
    this.updatePomodoroCircle();
  },

  updatePomodoroDisplay() {
    const p = this.data.pomodoro;
    const m = Math.floor(Math.max(0, p.currentTime) / 60).toString().padStart(2, '0');
    const s = Math.max(0, p.currentTime % 60).toString().padStart(2, '0');

    const displayEl = document.getElementById('pomodoro-display');
    if (!displayEl) return;

    displayEl.textContent = `${m}:${s}`;

    const modeBadge = document.getElementById('pomodoro-mode-badge');
    if (modeBadge) {
      modeBadge.textContent = p.mode === 'focus' ? 'Foco' : 'Pausa';
      modeBadge.classList.toggle('mode-break', p.mode === 'break');
    }

    const cyclesEl = document.getElementById('pomodoro-cycles');
    if (cyclesEl) cyclesEl.textContent = p.cycles;

    const wrap = document.getElementById('pomodoro-circle-wrap');
    if (wrap) wrap.classList.toggle('pulsing', p.running);

    const startBtn = document.getElementById('btn-pomodoro-start');
    const pauseBtn = document.getElementById('btn-pomodoro-pause');
    if (startBtn && pauseBtn) {
      startBtn.classList.toggle('hidden', p.running);
      pauseBtn.classList.toggle('hidden', !p.running);
    }

    const areaSelect = document.getElementById('pomodoro-area-select');
    if (areaSelect) areaSelect.disabled = p.running;
  },

  updatePomodoroCircle() {
    const p = this.data.pomodoro;
    const totalSeconds = (p.mode === 'focus' ? p.workTime : p.breakTime) * 60;
    const pct = totalSeconds ? Math.max(0, p.currentTime) / totalSeconds : 0;
    const circumference = 2 * Math.PI * 52;
    const offset = circumference * (1 - pct);

    const fillEl = document.getElementById('pomodoro-circle-fill');
    if (!fillEl) return;
    fillEl.setAttribute('stroke-dasharray', circumference);
    fillEl.setAttribute('stroke-dashoffset', offset);
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 5 — TIMER LIVRE
     ═══════════════════════════════════════════════════════════ */
  startTimer() {
    if (this.freeTimerInterval) return;

    const areaSelect = document.getElementById('timer-area-select');
    if (!this.freeTimerAreaId && !this.freeTimerSubjectId && areaSelect) {
      const [kind, id] = (areaSelect.value || '').split(':');
      this.freeTimerAreaId = kind === 'area' ? id : null;
      this.freeTimerSubjectId = kind === 'subject' ? id : null;
    }
    if (!this.freeTimerAreaId && !this.freeTimerSubjectId) {
      this.showToast('Selecione uma área/disciplina antes de iniciar.', 'error');
      return;
    }

    this.freeTimerRunning = true;
    this.freeTimerInterval = setInterval(() => {
      this.freeTimerSeconds += 1;
      this.updateTimerDisplay();
    }, 1000);
    this.updateTimerControls();
  },

  pauseTimer() {
    clearInterval(this.freeTimerInterval);
    this.freeTimerInterval = null;
    this.freeTimerRunning = false;
    this.updateTimerControls();
  },

  stopTimer() {
    clearInterval(this.freeTimerInterval);
    this.freeTimerInterval = null;

    const totalSeconds = this.freeTimerSeconds;
    const durationMin = Math.round(totalSeconds / 60);

    if (durationMin < 1) {
      this.showToast('Sessão muito curta para salvar (mínimo 1 minuto).', 'error');
    } else {
      const areaId = this.freeTimerAreaId || null;
      const subjectId = this.freeTimerSubjectId || null;
      const now = new Date();
      const start = new Date(now.getTime() - totalSeconds * 1000);

      this.data.studySessions.unshift({
        id: this.generateId(),
        areaId,
        subjectId,
        date: now.toISOString(),
        startTime: start.toTimeString().slice(0, 5),
        endTime: now.toTimeString().slice(0, 5),
        duration: durationMin,
        notes: ''
      });
      if (this.data.studySessions.length > 3000) this.data.studySessions.length = 3000;

      let subject = null;
      let xpAreaId = areaId;
      if (subjectId) {
        subject = this.data.subjects.find(s => s.id === subjectId);
        if (subject) subject.studyHours = (subject.studyHours || 0) + durationMin / 60;
        if (!xpAreaId) {
          const eduArea = this.data.areas.find(a => a.name.toLowerCase() === 'educação');
          xpAreaId = eduArea ? eduArea.id : null;
        }
      }

      const xp = durationMin * 5;
      this.saveData();
      this.addXp(xp, xpAreaId);
      this.recoverHp(Math.min(10, Math.round(durationMin / 10)));
      this.showToast(`Sessão salva! +${xp} XP`, 'xp');
      this.playSound('complete');

      const area = this.data.areas.find(a => a.id === areaId);
      const label = subject ? `Estudo: ${subject.name}` : (area ? `Estudo: ${area.name}` : 'Sessão de estudo');
      this.logTimelineEvent('study', '📖', label, `${durationMin} min`, now.toISOString());
    }

    this.freeTimerSeconds = 0;
    this.freeTimerRunning = false;
    this.updateTimerDisplay();
    this.updateTimerControls();
    if (this.currentPage === 'study') this.renderStudy();
  },

  updateTimerDisplay() {
    const el = document.getElementById('free-timer-display');
    if (!el) return;
    const h = Math.floor(this.freeTimerSeconds / 3600).toString().padStart(2, '0');
    const m = Math.floor((this.freeTimerSeconds % 3600) / 60).toString().padStart(2, '0');
    const s = (this.freeTimerSeconds % 60).toString().padStart(2, '0');
    el.textContent = `${h}:${m}:${s}`;
  },

  updateTimerControls() {
    const startBtn = document.getElementById('btn-timer-start');
    const pauseBtn = document.getElementById('btn-timer-pause');
    if (!startBtn || !pauseBtn) return;
    startBtn.classList.toggle('hidden', this.freeTimerRunning);
    pauseBtn.classList.toggle('hidden', !this.freeTimerRunning);

    const areaSelect = document.getElementById('timer-area-select');
    if (areaSelect) areaSelect.disabled = this.freeTimerRunning;
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 5 — PÁGINA ESTUDO
     ═══════════════════════════════════════════════════════════ */
  renderStudy() {
    const main = document.getElementById('main-content');
    const p = this.data.pomodoro;

    const circumference = 2 * Math.PI * 52;
    const totalSeconds = (p.mode === 'focus' ? p.workTime : p.breakTime) * 60;
    const pct = totalSeconds ? Math.max(0, p.currentTime) / totalSeconds : 0;
    const offset = circumference * (1 - pct);

    const recentSessions = this.data.studySessions.slice(0, 20);

    main.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">Estudo</h2>
        <p class="page-date">Pomodoro, timer livre e histórico</p>
      </div>

      ${this.renderStudyStatsCard()}

      <div class="card pomodoro-card">
        <span id="pomodoro-mode-badge" class="pomodoro-mode-badge ${p.mode === 'break' ? 'mode-break' : ''}">${p.mode === 'focus' ? 'Foco' : 'Pausa'}</span>
        <div id="pomodoro-circle-wrap" class="pomodoro-circle-wrap ${p.running ? 'pulsing' : ''}">
          <svg viewBox="0 0 120 120" class="pomodoro-circle-svg">
            <defs>
              <linearGradient id="pomodoroGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#6c5ce7"/>
                <stop offset="100%" stop-color="#00cec9"/>
              </linearGradient>
            </defs>
            <circle cx="60" cy="60" r="52" class="pomodoro-circle-track"></circle>
            <circle cx="60" cy="60" r="52" id="pomodoro-circle-fill" class="pomodoro-circle-fill"
              stroke="url(#pomodoroGrad)" stroke-dasharray="${circumference}" stroke-dashoffset="${offset}"></circle>
          </svg>
          <div class="pomodoro-circle-label">
            <span id="pomodoro-display" class="pomodoro-display">--:--</span>
            <span class="pomodoro-cycles-label">Ciclos: <span id="pomodoro-cycles">${p.cycles}</span></span>
          </div>
        </div>
        <div class="form-group">
          <label class="field-label" for="pomodoro-area-select">Área / Disciplina</label>
          <select id="pomodoro-area-select" class="input-field" ${p.running ? 'disabled' : ''}>
            <option value="">Selecione uma área ou disciplina...</option>
            ${this.getStudyTargetOptions(p.areaId, p.subjectId)}
          </select>
        </div>
        <div class="pomodoro-controls">
          <button id="btn-pomodoro-start" class="btn btn-primary btn-glow ${p.running ? 'hidden' : ''}">▶ Iniciar</button>
          <button id="btn-pomodoro-pause" class="btn btn-secondary ${p.running ? '' : 'hidden'}">⏸ Pausar</button>
          <button id="btn-pomodoro-reset" class="btn btn-outline">↺ Resetar</button>
        </div>
      </div>

      <div class="card" style="margin-bottom:18px;">
        <div class="chart-card-title" style="text-align:center;">⏱️ Timer Livre</div>
        <div id="free-timer-display" class="free-timer-display">00:00:00</div>
        <div class="form-group">
          <label class="field-label" for="timer-area-select">Área / Disciplina</label>
          <select id="timer-area-select" class="input-field" ${this.freeTimerRunning ? 'disabled' : ''}>
            <option value="">Selecione uma área ou disciplina...</option>
            ${this.getStudyTargetOptions(this.freeTimerAreaId, this.freeTimerSubjectId)}
          </select>
        </div>
        <div class="timer-controls">
          <button id="btn-timer-start" class="btn btn-primary ${this.freeTimerRunning ? 'hidden' : ''}">▶ Iniciar</button>
          <button id="btn-timer-pause" class="btn btn-secondary ${this.freeTimerRunning ? '' : 'hidden'}">⏸ Pausar</button>
          <button id="btn-timer-stop" class="btn btn-danger">■ Finalizar</button>
        </div>
      </div>

      <div class="content-section">
        <div class="section-header">
          <span class="section-title">📚 Histórico de Sessões</span>
          <button id="btn-log-study" class="btn btn-outline btn-sm">📝 Registrar Estudo</button>
        </div>
        <div class="section-list" id="study-history-list">
          ${recentSessions.length === 0 ? this.renderQuickActionsPanel([
            { id: 'log-study', icon: '📝', label: 'Registrar Estudo' }
          ]) + this.emptyStateHtml('📖', 'Nenhuma sessão de estudo registrada ainda') : recentSessions.map(s => this.renderStudySessionItem(s)).join('')}
        </div>
      </div>
    `;

    this.updatePomodoroDisplay();
    this.updateTimerDisplay();

    document.getElementById('btn-pomodoro-start').addEventListener('click', () => this.startPomodoro());
    document.getElementById('btn-pomodoro-pause').addEventListener('click', () => this.pausePomodoro());
    document.getElementById('btn-pomodoro-reset').addEventListener('click', () => this.resetPomodoro());
    document.getElementById('pomodoro-area-select').addEventListener('change', (e) => {
      const [kind, id] = (e.target.value || '').split(':');
      this.data.pomodoro.areaId = kind === 'area' ? id : null;
      this.data.pomodoro.subjectId = kind === 'subject' ? id : null;
      this.saveData();
    });

    document.getElementById('btn-timer-start').addEventListener('click', () => this.startTimer());
    document.getElementById('btn-timer-pause').addEventListener('click', () => this.pauseTimer());
    document.getElementById('btn-timer-stop').addEventListener('click', () => this.stopTimer());
    document.getElementById('timer-area-select').addEventListener('change', (e) => {
      const [kind, id] = (e.target.value || '').split(':');
      this.freeTimerAreaId = kind === 'area' ? id : null;
      this.freeTimerSubjectId = kind === 'subject' ? id : null;
    });

    document.getElementById('btn-log-study').addEventListener('click', () => this.openLogStudySessionModal());
    document.querySelectorAll('[data-quick-action="log-study"]').forEach((btn) => {
      btn.addEventListener('click', () => this.openLogStudySessionModal());
    });
  },

  /* ---------- REGISTRO MANUAL DE ESTUDO (para quando o usuário estudou sem abrir o app) ---------- */
  openLogStudySessionModal() {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    this.openModal('log-study', '📝 Registrar Estudo', `
      <form id="form-log-study">
        <p class="field-hint" style="margin-bottom:14px;">Já estudou e não abriu o app na hora? Registre aqui e ganhe o XP retroativo.</p>
        <div class="form-group">
          <label class="field-label" for="ls-target">Área / Disciplina</label>
          <select id="ls-target" class="input-field">
            <option value="">Selecione uma área ou disciplina...</option>
            ${this.getStudyTargetOptions(null, null)}
          </select>
        </div>
        <div class="form-group" style="display:flex; gap:10px;">
          <div style="flex:1;">
            <label class="field-label" for="ls-date">Data</label>
            <input type="date" id="ls-date" class="input-field" value="${todayStr}" max="${todayStr}" required>
          </div>
          <div style="flex:1;">
            <label class="field-label" for="ls-duration">Duração (min)</label>
            <input type="number" id="ls-duration" class="input-field" min="1" value="30" required>
          </div>
        </div>
        <div class="form-group">
          <label class="field-label" for="ls-notes">O que você estudou (opcional)</label>
          <input type="text" id="ls-notes" class="input-field" maxlength="100" placeholder="Ex: Capítulo 3 de Física">
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="btn-cancel-log-study">Cancelar</button>
          <button type="submit" class="btn btn-primary">Registrar</button>
        </div>
      </form>
    `);
    document.getElementById('btn-cancel-log-study').addEventListener('click', () => this.closeModal());
    document.getElementById('form-log-study').addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveLogStudySessionForm();
    });
  },

  saveLogStudySessionForm() {
    const [kind, targetId] = (document.getElementById('ls-target').value || '').split(':');
    const areaId = kind === 'area' ? targetId : null;
    const subjectId = kind === 'subject' ? targetId : null;
    const dateStr = document.getElementById('ls-date').value;
    const duration = Math.max(1, parseInt(document.getElementById('ls-duration').value, 10) || 0);
    const notes = document.getElementById('ls-notes').value.trim();

    if (!dateStr) { this.showToast('Selecione a data do estudo.', 'error'); return; }

    // usa meio-dia do dia informado como referência de horário (registro retroativo, sem hora exata)
    const refDate = new Date(dateStr + 'T12:00:00');

    this.data.studySessions.unshift({
      id: this.generateId(), areaId, subjectId, date: refDate.toISOString(),
      startTime: '', endTime: '', duration, notes: notes || 'Registro manual'
    });
    if (this.data.studySessions.length > 3000) this.data.studySessions.length = 3000;

    let subject = null;
    let xpAreaId = areaId;
    if (subjectId) {
      subject = this.data.subjects.find((s) => s.id === subjectId);
      if (subject) subject.studyHours = (subject.studyHours || 0) + duration / 60;
      if (!xpAreaId) {
        const eduArea = this.data.areas.find((a) => a.name.toLowerCase() === 'educação');
        xpAreaId = eduArea ? eduArea.id : null;
      }
    }

    const xp = duration * 5;
    this.saveData();
    this.addXp(xp, xpAreaId);
    this.recoverHp(Math.min(10, Math.round(duration / 10)));
    this.playSound('complete');
    const area = this.data.areas.find((a) => a.id === areaId);
    const label = subject ? `Estudo (registrado): ${subject.name}` : (area ? `Estudo (registrado): ${area.name}` : 'Sessão de estudo registrada');
    this.logTimelineEvent('study', '📝', label, `${duration} min`, refDate.toISOString());
    this.checkDailyMissionProgress();
    this.closeModal();
    this.showToast(`Estudo registrado! +${xp} XP`, 'xp');
    if (this.currentPage === 'study') this.renderStudy();
  },

  /* ---------- CARD DE ESTATÍSTICAS DE ESTUDO ---------- */
  renderStudyStatsCard() {
    if (this.data.areas.length === 0 && this.data.subjects.length === 0) {
      return `
        <div class="card" style="margin-bottom:18px;">
          <div class="chart-card-title">📊 Estatísticas de Estudo</div>
          <p class="page-date" style="text-align:center;">Crie uma área em <strong>Áreas</strong> ou uma disciplina em <strong>Escola</strong> para começar a acompanhar seu tempo de estudo.</p>
        </div>`;
    }

    const sessions = this.data.studySessions;
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(startOfDay); startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const sumSince = (since) => sessions
      .filter(s => new Date(s.date) >= since)
      .reduce((sum, s) => sum + (s.duration || 0), 0);

    const minutesToday = sumSince(startOfDay);
    const minutesWeek = sumSince(startOfWeek);
    const minutesMonth = sumSince(startOfMonth);
    const minutesTotal = sessions.reduce((sum, s) => sum + (s.duration || 0), 0);

    const fmtHours = (min) => {
      const h = Math.floor(min / 60);
      const m = min % 60;
      return h > 0 ? `${h}h${m > 0 ? m + 'm' : ''}` : `${m}min`;
    };

    // Área mais / menos estudada
    const byArea = {};
    sessions.filter(s => s.areaId).forEach(s => { byArea[s.areaId] = (byArea[s.areaId] || 0) + (s.duration || 0); });
    const areaEntries = Object.entries(byArea);
    let mostStudiedArea = null, leastStudiedArea = null;
    if (areaEntries.length > 0) {
      areaEntries.sort((a, b) => b[1] - a[1]);
      const mostArea = this.data.areas.find(a => a.id === areaEntries[0][0]);
      const leastArea = this.data.areas.find(a => a.id === areaEntries[areaEntries.length - 1][0]);
      if (mostArea) mostStudiedArea = { item: mostArea, minutes: areaEntries[0][1] };
      if (leastArea) leastStudiedArea = { item: leastArea, minutes: areaEntries[areaEntries.length - 1][1] };
    }

    // Disciplina mais / menos estudada
    const bySubject = {};
    sessions.filter(s => s.subjectId).forEach(s => { bySubject[s.subjectId] = (bySubject[s.subjectId] || 0) + (s.duration || 0); });
    const subjectEntries = Object.entries(bySubject);
    let mostStudiedSubject = null, leastStudiedSubject = null;
    if (subjectEntries.length > 0) {
      subjectEntries.sort((a, b) => b[1] - a[1]);
      const mostSubject = this.data.subjects.find(s => s.id === subjectEntries[0][0]);
      const leastSubject = this.data.subjects.find(s => s.id === subjectEntries[subjectEntries.length - 1][0]);
      if (mostSubject) mostStudiedSubject = { item: mostSubject, minutes: subjectEntries[0][1] };
      if (leastSubject) leastStudiedSubject = { item: leastSubject, minutes: subjectEntries[subjectEntries.length - 1][1] };
    }

    // Evolução (últimos 7 dias, minutos totais de estudo)
    const days = [];
    const dayNames = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(startOfDay);
      d.setDate(d.getDate() - i);
      const next = new Date(d); next.setDate(next.getDate() + 1);
      const minutes = sessions
        .filter(s => { const sd = new Date(s.date); return sd >= d && sd < next; })
        .reduce((sum, s) => sum + (s.duration || 0), 0);
      days.push({ label: dayNames[d.getDay()], minutes, isToday: d.getTime() === startOfDay.getTime() });
    }
    const maxMinutes = Math.max(1, ...days.map(d => d.minutes));

    return `
      <div class="card" style="margin-bottom:18px;">
        <div class="chart-card-title">📊 Estatísticas de Estudo</div>
        <div class="study-stats-grid">
          <div class="study-stat-box">
            <span class="study-stat-value">${fmtHours(minutesToday)}</span>
            <span class="study-stat-label">Hoje</span>
          </div>
          <div class="study-stat-box">
            <span class="study-stat-value">${fmtHours(minutesWeek)}</span>
            <span class="study-stat-label">Semana</span>
          </div>
          <div class="study-stat-box">
            <span class="study-stat-value">${fmtHours(minutesMonth)}</span>
            <span class="study-stat-label">Mês</span>
          </div>
          <div class="study-stat-box">
            <span class="study-stat-value">${fmtHours(minutesTotal)}</span>
            <span class="study-stat-label">Total</span>
          </div>
        </div>

        <div class="study-evolution-chart">
          ${days.map(d => `
            <div class="study-evolution-col">
              <div class="study-evolution-bar-track">
                <div class="study-evolution-bar" style="height:${Math.round((d.minutes / maxMinutes) * 60)}px" title="${d.minutes} min"></div>
              </div>
              <span class="study-evolution-label ${d.isToday ? 'is-today' : ''}">${d.label}</span>
            </div>`).join('')}
        </div>

        ${subjectEntries.length > 0 ? `
          <div class="study-top-areas">
            ${mostStudiedSubject ? `<div class="study-top-area-item"><span>🏆 Disciplina mais estudada</span><strong>📘 ${this.escapeHtml(mostStudiedSubject.item.name)} — ${fmtHours(mostStudiedSubject.minutes)}</strong></div>` : ''}
            ${leastStudiedSubject && leastStudiedSubject.item.id !== (mostStudiedSubject && mostStudiedSubject.item.id) ? `<div class="study-top-area-item"><span>🌱 Disciplina menos estudada</span><strong>📘 ${this.escapeHtml(leastStudiedSubject.item.name)} — ${fmtHours(leastStudiedSubject.minutes)}</strong></div>` : ''}
          </div>` : ''}

        ${areaEntries.length > 0 ? `
          <div class="study-top-areas">
            ${mostStudiedArea ? `<div class="study-top-area-item"><span>🏆 Área mais estudada</span><strong>${mostStudiedArea.item.icon} ${this.escapeHtml(mostStudiedArea.item.name)} — ${fmtHours(mostStudiedArea.minutes)}</strong></div>` : ''}
            ${leastStudiedArea && leastStudiedArea.item.id !== (mostStudiedArea && mostStudiedArea.item.id) ? `<div class="study-top-area-item"><span>🌱 Área menos estudada</span><strong>${leastStudiedArea.item.icon} ${this.escapeHtml(leastStudiedArea.item.name)} — ${fmtHours(leastStudiedArea.minutes)}</strong></div>` : ''}
          </div>` : ''}
      </div>`;
  },

  renderStudySessionItem(s) {
    const area = this.data.areas.find(a => a.id === s.areaId);
    const subject = s.subjectId ? this.data.subjects.find(sub => sub.id === s.subjectId) : null;
    const icon = subject ? '📘' : (area ? area.icon : '📖');
    const label = subject ? subject.name : (area ? area.name : 'Sem área');
    return `
      <div class="list-item study-session-item">
        <div class="study-session-icon">${icon}</div>
        <div class="list-item-body">
          <div class="list-item-title">${this.escapeHtml(label)}</div>
          <div class="list-item-sub">${this.formatDate(s.date)} • ${s.startTime || ''}${s.endTime ? '–' + s.endTime : ''}${s.notes ? ' • ' + this.escapeHtml(s.notes) : ''}</div>
        </div>
        <div class="study-session-duration">${s.duration} min</div>
      </div>`;
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 5 — PÁGINA ESCOLA
     ═══════════════════════════════════════════════════════════ */
  renderSchool() {
    const main = document.getElementById('main-content');
    const expanded = !!this.expandedLists.school;
    const subjects = this.data.subjects;
    const todayStr = new Date().toDateString();

    const subjectsWithAvg = subjects.map(s => ({
      subject: s,
      avg: s.grades.length ? s.grades.reduce((sum, g) => sum + g.value, 0) / s.grades.length : null,
      pendingWorks: this.data.tasks.filter(t => t.subjectId === s.id && t.status === 'pending').length,
      overdueWorks: this.data.tasks.filter(t => t.subjectId === s.id && t.status === 'pending' && t.dueDate && new Date(t.dueDate) < new Date(todayStr)).length
    }));

    const generalAvg = subjectsWithAvg.filter(x => x.avg !== null);
    const overallAvg = generalAvg.length ? (generalAvg.reduce((s, x) => s + x.avg, 0) / generalAvg.length).toFixed(1) : '—';
    const totalPendingWorks = subjectsWithAvg.reduce((s, x) => s + x.pendingWorks, 0);
    const totalStudyHours = subjects.reduce((s, x) => s + (x.studyHours || 0), 0);

    const sortedByUrgency = subjectsWithAvg.slice().sort((a, b) => b.overdueWorks - a.overdueWorks || b.pendingWorks - a.pendingWorks);
    const displaySubjects = expanded ? subjects : sortedByUrgency.slice(0, 4).map(x => x.subject);

    main.innerHTML = `
      <div class="page-header-row">
        <h2 class="page-title">Escola</h2>
        <button id="btn-new-subject" class="btn btn-primary btn-sm">+ Disciplina</button>
      </div>

      ${subjects.length === 0 ? '' : this.renderSummaryMetrics([
        { value: overallAvg, label: 'Média geral' },
        { value: totalPendingWorks, label: 'Trabalhos pendentes' },
        { value: `${Math.round(totalStudyHours * 10) / 10}h`, label: 'Horas de estudo' },
        { value: subjects.length, label: 'Disciplinas' }
      ])}

      ${subjects.length > 4 ? this.renderSectionToggleHeader(expanded ? 'Todas as disciplinas' : 'Disciplinas com pendências', 'school', expanded) : ''}

      <div id="subjects-list">
        ${subjects.length === 0 ? this.emptyStateHtml('🎓', 'Nenhuma disciplina cadastrada ainda') : displaySubjects.map(s => this.renderSubjectCard(s)).join('')}
      </div>
    `;

    document.getElementById('btn-new-subject').addEventListener('click', () => {
      this.openModal('subject', 'Nova Disciplina', this.getSubjectForm());
    });
    this.attachListToggleListeners(() => this.renderSchool());

    document.querySelectorAll('[data-add-grade]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.pendingSubjectIdForGrade = btn.dataset.addGrade;
        this.openModal('grade', 'Nova Nota', this.getGradeForm());
      });
    });
    document.querySelectorAll('[data-add-work]').forEach(btn => {
      btn.addEventListener('click', () => {
        const subjectId = btn.dataset.addWork;
        const subject = this.data.subjects.find(s => s.id === subjectId);
        this.pendingSubjectIdForWork = subjectId;
        this.openModal('work', `Novo Trabalho — ${subject ? subject.name : ''}`, this.getWorkForm(subject));
      });
    });
    document.querySelectorAll('[data-delete-subject]').forEach(btn => {
      btn.addEventListener('click', () => this.deleteSubject(btn.dataset.deleteSubject));
    });
  },

  renderSubjectCard(s) {
    const avg = s.grades.length ? (s.grades.reduce((sum, g) => sum + g.value, 0) / s.grades.length) : null;

    return `
      <div class="subject-card">
        <div class="subject-card-top">
          <div>
            <div class="subject-name">${this.escapeHtml(s.name)}</div>
          </div>
          ${avg !== null ? `<div class="subject-average-badge">${avg.toFixed(1)}<span class="subject-average-label">Média</span></div>` : ''}
        </div>

        ${s.grades.length > 0 ? `
          <div class="subject-grades-row">
            ${s.grades.map(g => `<span class="grade-chip">${this.escapeHtml(g.type)}: ${g.value}</span>`).join('')}
          </div>` : ''}

        <div class="subject-meta-row">
          <span>📖 ${s.studyHours || 0}h estudadas</span>
        </div>

        <div class="subject-actions">
          <button class="btn btn-outline btn-sm" data-add-grade="${s.id}">+ Nota</button>
          <button class="btn btn-secondary btn-sm" data-add-work="${s.id}">+ Trabalho</button>
          <button class="btn btn-danger btn-sm" data-delete-subject="${s.id}">Excluir</button>
        </div>
      </div>`;
  },

  getWorkForm(subject) {
    return `
      <form id="form-work" data-form="work">
        <div class="form-group">
          <label class="field-label" for="work-title">O que precisa ser feito</label>
          <input type="text" id="work-title" class="input-field" placeholder="Ex: Redação sobre..., Exercícios do capítulo 4" maxlength="80" required>
        </div>
        <div class="form-group">
          <label class="field-label" for="work-desc">Descrição</label>
          <textarea id="work-desc" class="input-field" placeholder="Detalhes, instruções do professor (opcional)"></textarea>
        </div>
        <div class="form-group">
          <label class="field-label" for="work-date">Data de entrega</label>
          <input type="date" id="work-date" class="input-field" required>
        </div>
        <div class="form-group">
          <label class="field-label" for="work-priority">Prioridade</label>
          <select id="work-priority" class="input-field">
            <option value="baixa">Baixa</option>
            <option value="media" selected>Média</option>
            <option value="alta">Alta</option>
          </select>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="btn-cancel-work">Cancelar</button>
          <button type="submit" class="btn btn-primary">Criar Trabalho</button>
        </div>
      </form>`;
  },

  deleteSubject(subjectId) {
    this.data.subjects = this.data.subjects.filter(s => s.id !== subjectId);
    this.saveData();
    this.showToast('Disciplina excluída.', 'info');
    if (this.currentPage === 'school') this.renderSchool();
  },

  getSubjectForm() {
    return `
      <form id="form-subject" data-form="subject">
        <div class="form-group">
          <label class="field-label" for="subject-name">Nome da disciplina</label>
          <input type="text" id="subject-name" class="input-field" placeholder="Ex: Matemática" maxlength="40" required>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="btn-cancel-subject">Cancelar</button>
          <button type="submit" class="btn btn-primary">Criar Disciplina</button>
        </div>
      </form>`;
  },

  getGradeForm() {
    return `
      <form id="form-grade" data-form="grade">
        <div class="form-group">
          <label class="field-label" for="grade-type">Tipo de avaliação</label>
          <select id="grade-type" class="input-field">
            <option value="Prova">Prova</option>
            <option value="Trabalho">Trabalho</option>
            <option value="Exercício">Exercício</option>
            <option value="Outro">Outro</option>
          </select>
        </div>
        <div class="form-group">
          <label class="field-label" for="grade-value">Nota (0-20)</label>
          <input type="number" id="grade-value" class="input-field" step="0.1" min="0" max="20" value="10" required>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="btn-cancel-grade">Cancelar</button>
          <button type="submit" class="btn btn-primary">Adicionar Nota</button>
        </div>
      </form>`;
  },

  /* ═══════════════════════════════════════════════════════════
     ETAPA 3 — SISTEMA FINANCEIRO
     ═══════════════════════════════════════════════════════════ */
  getExpenseCategories() {
    return [
      { id: 'alimentacao', label: 'Alimentação', icon: '🍔' },
      { id: 'transporte', label: 'Transporte', icon: '🚌' },
      { id: 'estudos', label: 'Estudos', icon: '📚' },
      { id: 'internet', label: 'Internet', icon: '🌐' },
      { id: 'lazer', label: 'Lazer', icon: '🎮' },
      { id: 'outros', label: 'Outros', icon: '📦' }
    ];
  },

  formatCurrency(value) {
    return (value || 0).toLocaleString('pt-MZ', { style: 'currency', currency: 'MZN' });
  },

  isSameMonth(dateStr, ref) {
    const d = new Date(dateStr);
    return d.getMonth() === ref.getMonth() && d.getFullYear() === ref.getFullYear();
  },

  getFinanceSummary() {
    const txs = this.data.finance.transactions;
    const now = new Date();

    const balance = txs.reduce((sum, t) => sum + (t.type === 'income' ? t.value : -t.value), 0);
    const receivedMonth = txs.filter(t => t.type === 'income' && this.isSameMonth(t.date, now)).reduce((s, t) => s + t.value, 0);
    const spentMonth = txs.filter(t => t.type === 'expense' && this.isSameMonth(t.date, now)).reduce((s, t) => s + t.value, 0);

    return { balance, receivedMonth, spentMonth, savedMonth: receivedMonth - spentMonth };
  },

  getSpendingByCategory() {
    const now = new Date();
    const cats = this.getExpenseCategories();
    const expenses = this.data.finance.transactions.filter(t => t.type === 'expense' && this.isSameMonth(t.date, now));

    return cats
      .map(c => ({ ...c, total: expenses.filter(t => t.category === c.id).reduce((s, t) => s + t.value, 0) }))
      .filter(c => c.total > 0)
      .sort((a, b) => b.total - a.total);
  },

  getMonthlyEvolution() {
    const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const months = [];

    for (let i = 5; i >= 0; i--) {
      const ref = new Date();
      ref.setDate(1);
      ref.setMonth(ref.getMonth() - i);

      const income = this.data.finance.transactions.filter(t => t.type === 'income' && this.isSameMonth(t.date, ref)).reduce((s, t) => s + t.value, 0);
      const expense = this.data.finance.transactions.filter(t => t.type === 'expense' && this.isSameMonth(t.date, ref)).reduce((s, t) => s + t.value, 0);

      months.push({ label: monthNames[ref.getMonth()], income, expense });
    }
    return months;
  },

  renderFinance() {
    const main = document.getElementById('main-content');
    const summary = this.getFinanceSummary();
    const categorySpending = this.getSpendingByCategory();
    const monthly = this.getMonthlyEvolution();
    const goals = this.data.finance.goals;
    const expanded = !!this.expandedLists.financeHistory;

    const filters = [
      { key: 'all', label: 'Todas' },
      { key: 'income', label: 'Receitas' },
      { key: 'expense', label: 'Despesas' }
    ];
    const txsAll = this.data.finance.transactions
      .filter(t => this.financeFilter === 'all' || t.type === this.financeFilter)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
    const txs = expanded ? txsAll : txsAll.slice(0, 4);

    const totalSpendMonth = categorySpending.reduce((s, c) => s + c.total, 0);
    const maxMonthly = Math.max(1, ...monthly.map(m => Math.max(m.income, m.expense)));

    main.innerHTML = `
      <div class="page-header"><h2 class="page-title">Finanças</h2></div>

      <div class="finance-hero">
        <div class="finance-hero-label">Saldo Atual</div>
        <div class="finance-hero-value ${summary.balance < 0 ? 'negative' : 'positive'}">${this.formatCurrency(summary.balance)}</div>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon">📥</div>
          <div class="stat-value" style="font-size:15px;">${this.formatCurrency(summary.receivedMonth)}</div>
          <div class="stat-label">Recebido no Mês</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">📤</div>
          <div class="stat-value" style="font-size:15px;">${this.formatCurrency(summary.spentMonth)}</div>
          <div class="stat-label">Gasto no Mês</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">💵</div>
          <div class="stat-value" style="font-size:15px;">${this.formatCurrency(summary.savedMonth)}</div>
          <div class="stat-label">Economizado</div>
        </div>
      </div>

      <div style="display:flex; gap:10px; margin-bottom:22px;">
        <button id="btn-new-income" class="btn btn-secondary btn-block">📥 Receita</button>
        <button id="btn-new-expense" class="btn btn-danger btn-block">📤 Despesa</button>
      </div>

      <div class="content-section">
        <div class="section-header"><span class="section-title">🍔 Gastos por Categoria (este mês)</span></div>
        ${categorySpending.length === 0 ? this.emptyStateHtml('📊', 'Nenhum gasto registrado este mês') : categorySpending.map(c => {
          const pct = totalSpendMonth > 0 ? Math.round((c.total / totalSpendMonth) * 100) : 0;
          return `
            <div class="area-progress-row">
              <div class="area-progress-top">
                <span class="area-progress-name">${c.icon} ${this.escapeHtml(c.label)}</span>
                <span class="area-progress-level">${this.formatCurrency(c.total)} (${pct}%)</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%; background:linear-gradient(90deg, #ff6b6b, var(--accent));"></div></div>
            </div>`;
        }).join('')}
      </div>

      <div class="card chart-card">
        <div class="chart-card-title">Evolução Mensal</div>
        <div class="weekly-chart">
          ${monthly.map(m => {
            const incH = Math.max(3, Math.round((m.income / maxMonthly) * 88));
            const expH = Math.max(3, Math.round((m.expense / maxMonthly) * 88));
            return `
              <div class="chart-day">
                <div class="chart-bars">
                  <div class="chart-bar income" style="height:${incH}px" title="Receitas: ${this.formatCurrency(m.income)}"></div>
                  <div class="chart-bar expense" style="height:${expH}px" title="Despesas: ${this.formatCurrency(m.expense)}"></div>
                </div>
                <span class="chart-day-label">${m.label}</span>
              </div>`;
          }).join('')}
        </div>
        <div class="chart-legend">
          <div class="chart-legend-item"><span class="chart-legend-dot" style="background:var(--success)"></span>Receitas</div>
          <div class="chart-legend-item"><span class="chart-legend-dot" style="background:#ff6b6b"></span>Despesas</div>
        </div>
      </div>

      <div class="content-section">
        <div class="section-header">
          <span class="section-title">🎯 Metas Financeiras</span>
          <button class="btn-text" id="btn-new-finance-goal">+ Nova Meta</button>
        </div>
        <div class="section-list">
          ${goals.length === 0 ? this.emptyStateHtml('🎯', 'Nenhuma meta financeira ainda') : goals.map(g => this.renderFinanceGoalCard(g)).join('')}
        </div>
      </div>

      <div class="content-section">
        <div class="section-header"><span class="section-title">📜 Histórico</span>
          ${txsAll.length > 4 ? `<button class="btn-text" data-toggle-list="financeHistory">${expanded ? 'Recolher ▲' : 'Ver todas ▼'}</button>` : ''}
        </div>
        <div class="filter-tabs" id="finance-filter-tabs">
          ${filters.map(f => `<button class="filter-tab ${this.financeFilter === f.key ? 'active' : ''}" data-filter="${f.key}">${f.label}</button>`).join('')}
        </div>
        <div class="section-list">
          ${txs.length === 0 ? this.emptyStateHtml('📭', 'Nenhuma movimentação por aqui') : txs.map(t => this.renderFinanceTransactionItem(t)).join('')}
        </div>
      </div>
    `;

    document.getElementById('btn-new-income').addEventListener('click', () => this.openModal('income', 'Nova Receita', this.getIncomeForm()));
    document.getElementById('btn-new-expense').addEventListener('click', () => this.openModal('expense', 'Nova Despesa', this.getExpenseForm()));
    document.getElementById('btn-new-finance-goal').addEventListener('click', () => this.openModal('finance-goal', 'Nova Meta Financeira', this.getFinanceGoalForm()));
    this.attachListToggleListeners(() => this.renderFinance());

    document.querySelectorAll('#finance-filter-tabs .filter-tab').forEach(btn => {
      btn.addEventListener('click', () => { this.financeFilter = btn.dataset.filter; this.renderFinance(); });
    });

    document.querySelectorAll('[data-add-finance-goal]').forEach(btn => {
      btn.addEventListener('click', () => {
        const goal = this.data.finance.goals.find(g => g.id === btn.dataset.addFinanceGoal);
        if (!goal) return;
        this.pendingFinanceGoalId = goal.id;
        this.openModal('finance-goal-add', 'Adicionar Valor', this.getFinanceGoalAddForm(goal));
      });
    });
    document.querySelectorAll('[data-delete-finance-goal]').forEach(btn => {
      btn.addEventListener('click', () => this.deleteFinanceGoal(btn.dataset.deleteFinanceGoal));
    });
    document.querySelectorAll('[data-delete-transaction]').forEach(btn => {
      btn.addEventListener('click', () => this.deleteFinanceTransaction(btn.dataset.deleteTransaction));
    });
  },

  renderFinanceGoalCard(g) {
    const pct = g.targetValue > 0 ? Math.min(100, Math.round((g.savedValue / g.targetValue) * 100)) : 0;
    const remaining = Math.max(0, g.targetValue - g.savedValue);

    return `
      <div class="goal-card">
        <div class="goal-card-top">
          <div class="goal-card-icon">🎯</div>
          <div style="flex:1; min-width:0;">
            <div class="goal-card-name">${this.escapeHtml(g.name)}</div>
            <div class="goal-card-desc">${this.formatCurrency(g.savedValue)} de ${this.formatCurrency(g.targetValue)} • Faltam ${this.formatCurrency(remaining)}</div>
          </div>
        </div>
        <div class="goal-progress-row">
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          <span class="goal-progress-pct">${pct}%</span>
        </div>
        <div class="goal-actions">
          <button class="btn btn-secondary btn-sm" data-add-finance-goal="${g.id}">+ Valor</button>
          <button class="btn btn-danger btn-sm" data-delete-finance-goal="${g.id}">Excluir</button>
        </div>
      </div>`;
  },

  renderFinanceTransactionItem(t) {
    const isIncome = t.type === 'income';
    const cat = !isIncome ? this.getExpenseCategories().find(c => c.id === t.category) : null;
    const icon = isIncome ? '📥' : (cat ? cat.icon : '📤');
    const title = isIncome ? (t.source || 'Receita') : (t.description || (cat ? cat.label : 'Despesa'));
    const sub = isIncome ? (t.description || 'Receita') : (cat ? cat.label : 'Outros');

    return `
      <div class="list-item">
        <div class="list-item-icon">${icon}</div>
        <div class="list-item-body">
          <div class="list-item-title">${this.escapeHtml(title)}</div>
          <div class="list-item-sub">${this.escapeHtml(sub)} • ${this.formatDate(t.date)}</div>
        </div>
        <div class="finance-value ${isIncome ? 'positive' : 'negative'}">${isIncome ? '+ ' : '- '}${this.formatCurrency(t.value)}</div>
        <button class="item-delete-btn" data-delete-transaction="${t.id}" aria-label="Excluir movimentação" style="margin-left:6px;">🗑️</button>
      </div>`;
  },

  deleteFinanceTransaction(id) {
    this.data.finance.transactions = this.data.finance.transactions.filter(t => t.id !== id);
    this.saveData();
    this.showToast('Movimentação excluída.', 'info');
    if (this.currentPage === 'finance') this.renderFinance();
  },

  deleteFinanceGoal(id) {
    this.data.finance.goals = this.data.finance.goals.filter(g => g.id !== id);
    this.saveData();
    this.showToast('Meta financeira excluída.', 'info');
    if (this.currentPage === 'finance') this.renderFinance();
  },

  getIncomeForm() {
    const today = new Date().toISOString().slice(0, 10);
    return `
      <form id="form-income" data-form="income">
        <div class="form-group">
          <label class="field-label" for="income-value">Valor (MT)</label>
          <input type="number" id="income-value" class="input-field" placeholder="0,00" min="0.01" step="0.01" required>
        </div>
        <div class="form-group">
          <label class="field-label" for="income-source">Origem</label>
          <input type="text" id="income-source" class="input-field" placeholder="Ex: Mesada, Freela, Presente" maxlength="40" required>
        </div>
        <div class="form-group">
          <label class="field-label" for="income-date">Data</label>
          <input type="date" id="income-date" class="input-field" value="${today}" required>
        </div>
        <div class="form-group">
          <label class="field-label" for="income-notes">Observações</label>
          <textarea id="income-notes" class="input-field" placeholder="Opcional"></textarea>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="btn-cancel-income">Cancelar</button>
          <button type="submit" class="btn btn-primary">Adicionar Receita</button>
        </div>
      </form>`;
  },

  getExpenseForm() {
    const today = new Date().toISOString().slice(0, 10);
    const cats = this.getExpenseCategories();
    return `
      <form id="form-expense" data-form="expense">
        <div class="form-group">
          <label class="field-label" for="expense-value">Valor (MT)</label>
          <input type="number" id="expense-value" class="input-field" placeholder="0,00" min="0.01" step="0.01" required>
        </div>
        <div class="form-group">
          <label class="field-label" for="expense-category">Categoria</label>
          <select id="expense-category" class="input-field">
            ${cats.map(c => `<option value="${c.id}">${c.icon} ${c.label}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="field-label" for="expense-desc">Descrição</label>
          <input type="text" id="expense-desc" class="input-field" placeholder="Ex: Lanche na escola" maxlength="60" required>
        </div>
        <div class="form-group">
          <label class="field-label" for="expense-date">Data</label>
          <input type="date" id="expense-date" class="input-field" value="${today}" required>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="btn-cancel-expense">Cancelar</button>
          <button type="submit" class="btn btn-primary">Adicionar Despesa</button>
        </div>
      </form>`;
  },

  getFinanceGoalForm() {
    return `
      <form id="form-finance-goal" data-form="finance-goal">
        <div class="form-group">
          <label class="field-label" for="fgoal-name">Nome da meta</label>
          <input type="text" id="fgoal-name" class="input-field" placeholder="Ex: Comprar computador" maxlength="50" required>
        </div>
        <div class="form-group">
          <label class="field-label" for="fgoal-target">Valor da meta (MT)</label>
          <input type="number" id="fgoal-target" class="input-field" placeholder="0,00" min="1" step="0.01" required>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="btn-cancel-finance-goal">Cancelar</button>
          <button type="submit" class="btn btn-primary">Criar Meta</button>
        </div>
      </form>`;
  },

  getFinanceGoalAddForm(goal) {
    return `
      <form id="form-finance-goal-add" data-form="finance-goal-add">
        <p style="font-size:13px; color:var(--text-secondary); margin-bottom:14px;">Adicionar valor à meta "${this.escapeHtml(goal.name)}"</p>
        <div class="form-group">
          <label class="field-label" for="fgoal-add-value">Valor a adicionar (MT)</label>
          <input type="number" id="fgoal-add-value" class="input-field" placeholder="0,00" min="0.01" step="0.01" required>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="btn-cancel-finance-goal-add">Cancelar</button>
          <button type="submit" class="btn btn-primary">Adicionar</button>
        </div>
      </form>`;
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 6 — CONQUISTAS
     ═══════════════════════════════════════════════════════════ */
  getDefaultAchievements() {
    return [
      { id: 'first_task', icon: '✅', name: 'Primeiro Passo', desc: 'Complete sua primeira tarefa', unlocked: false, unlockedAt: null, xpReward: 20 },
      { id: 'task_master_50', icon: '📋', name: 'Mestre das Tarefas', desc: 'Complete 50 tarefas', unlocked: false, unlockedAt: null, xpReward: 100 },
      { id: 'productivity_100', icon: '⚡', name: 'Produtividade Máxima', desc: 'Complete 100 tarefas', unlocked: false, unlockedAt: null, xpReward: 200 },
      { id: 'first_goal', icon: '🎯', name: 'Primeira Conquista', desc: 'Complete sua primeira meta', unlocked: false, unlockedAt: null, xpReward: 50 },
      { id: 'goal_conqueror_10', icon: '🏔️', name: 'Conquistador', desc: 'Complete 10 metas', unlocked: false, unlockedAt: null, xpReward: 150 },
      { id: 'first_mission', icon: '🧩', name: 'Missão Cumprida', desc: 'Complete sua primeira missão', unlocked: false, unlockedAt: null, xpReward: 20 },
      { id: 'streak_7', icon: '🔥', name: 'Uma Semana Firme', desc: 'Mantenha 7 dias de login seguidos', unlocked: false, unlockedAt: null, xpReward: 50 },
      { id: 'streak_30', icon: '🌋', name: 'Chama Eterna', desc: 'Mantenha 30 dias de login seguidos', unlocked: false, unlockedAt: null, xpReward: 200 },
      { id: 'habit_formed_21', icon: '🌱', name: 'Hábito Formado', desc: 'Mantenha um hábito por 21 dias seguidos', unlocked: false, unlockedAt: null, xpReward: 100 },
      { id: 'habit_master_100', icon: '💎', name: 'Mestre dos Hábitos', desc: 'Complete hábitos 100 vezes no total', unlocked: false, unlockedAt: null, xpReward: 150 },
      { id: 'level_5', icon: '⭐', name: 'Subindo de Nível', desc: 'Alcance o nível 5', unlocked: false, unlockedAt: null, xpReward: 0 },
      { id: 'level_10', icon: '🌟', name: 'Aventureiro', desc: 'Alcance o nível 10', unlocked: false, unlockedAt: null, xpReward: 0 },
      { id: 'level_25', icon: '💫', name: 'Especialista', desc: 'Alcance o nível 25', unlocked: false, unlockedAt: null, xpReward: 0 },
      { id: 'level_50', icon: '👑', name: 'Campeão', desc: 'Alcance o nível 50', unlocked: false, unlockedAt: null, xpReward: 0 },
      { id: 'study_10h', icon: '📖', name: 'Estudante Dedicado', desc: 'Acumule 10 horas de estudo', unlocked: false, unlockedAt: null, xpReward: 80 },
      { id: 'study_50h', icon: '📚', name: 'Rato de Biblioteca', desc: 'Acumule 50 horas de estudo', unlocked: false, unlockedAt: null, xpReward: 250 },
      { id: 'routine_streak_7', icon: '🔁', name: 'Rotina Perfeita', desc: 'Complete sua rotina por 7 dias seguidos', unlocked: false, unlockedAt: null, xpReward: 80 },
      { id: 'diary_10', icon: '📔', name: 'Diário Fiel', desc: 'Escreva 10 entradas no diário', unlocked: false, unlockedAt: null, xpReward: 60 },
      { id: 'reflection_5', icon: '💭', name: 'Espírito Reflexivo', desc: 'Escreva 5 reflexões semanais', unlocked: false, unlockedAt: null, xpReward: 60 },
      { id: 'areas_6', icon: '🗺️', name: 'Colecionador de Áreas', desc: 'Crie 6 áreas de vida diferentes', unlocked: false, unlockedAt: null, xpReward: 40 },
      { id: 'legend_100', icon: '🐉', name: 'Lenda Viva', desc: 'Alcance o nível 100', unlocked: false, unlockedAt: null, xpReward: 0 }
    ];
  },

  evaluateAchievementCondition(id) {
    const d = this.data;
    const completedTasks = d.tasks.filter(t => t.status === 'completed').length;
    const completedGoals = d.goals.filter(g => g.status === 'completed').length;
    const hasCompletedMission = d.goals.some(g => (g.missions || []).some(m => m.status === 'completed'));
    const totalHabitCompletions = d.habits.reduce((sum, h) => sum + (h.totalCompletions || 0), 0);
    const totalStudyMinutes = d.studySessions.reduce((sum, s) => sum + (s.duration || 0), 0);

    switch (id) {
      case 'first_task': return completedTasks >= 1;
      case 'task_master_50': return completedTasks >= 50;
      case 'productivity_100': return completedTasks >= 100;
      case 'first_goal': return completedGoals >= 1;
      case 'goal_conqueror_10': return completedGoals >= 10;
      case 'first_mission': return hasCompletedMission;
      case 'streak_7': return d.loginStreak.current >= 7;
      case 'streak_30': return d.loginStreak.current >= 30;
      case 'habit_formed_21': return d.habits.some(h => (h.bestStreak || 0) >= 21);
      case 'habit_master_100': return totalHabitCompletions >= 100;
      case 'level_5': return d.player.level >= 5;
      case 'level_10': return d.player.level >= 10;
      case 'level_25': return d.player.level >= 25;
      case 'level_50': return d.player.level >= 50;
      case 'study_10h': return totalStudyMinutes >= 600;
      case 'study_50h': return totalStudyMinutes >= 3000;
      case 'routine_streak_7': return this.getRoutineCurrentStreak() >= 7;
      case 'diary_10': return d.diaryEntries.length >= 10;
      case 'reflection_5': return d.reflections.length >= 5;
      case 'areas_6': return d.areas.length >= 6;
      case 'legend_100': return d.player.level >= 100;
      default: return false;
    }
  },

  checkAchievements() {
    if (!this.data.player || !this.data.achievements) return;
    let unlockedSomething = false;

    this.data.achievements.forEach(a => {
      if (!a.unlocked && this.evaluateAchievementCondition(a.id)) {
        a.unlocked = true;
        a.unlockedAt = new Date().toISOString();
        unlockedSomething = true;

        this.showToast(`🏆 Conquista desbloqueada: ${a.name}!`, 'success');
        this.addNotification('Nova conquista!', `${a.icon} ${a.name} — ${a.desc}`);
        this.logTimelineEvent('achievement', a.icon, a.name, a.desc, a.unlockedAt);

        if (a.xpReward > 0) {
          this.data.player.xp += a.xpReward;
          this.data.player.totalXp += a.xpReward;
          let xpNeeded = this.getXpForLevel(this.data.player.level);
          while (this.data.player.xp >= xpNeeded) {
            this.data.player.xp -= xpNeeded;
            this.data.player.level += 1;
            xpNeeded = this.getXpForLevel(this.data.player.level);
          }
        }
      }
    });

    if (unlockedSomething) {
      this.saveData();
      this.updateUI();
      if (this.currentPage === 'achievements') this.renderAchievements();
    }
  },

  renderAchievements() {
    const main = document.getElementById('main-content');
    const unlockedCount = this.data.achievements.filter(a => a.unlocked).length;

    main.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">Conquistas</h2>
        <p class="page-date">${unlockedCount}/${this.data.achievements.length} desbloqueadas</p>
      </div>
      <div class="achievements-grid">
        ${this.data.achievements.map(a => `
          <div class="achievement-card ${a.unlocked ? 'unlocked' : ''}">
            <div class="achievement-icon">${a.icon}</div>
            <div class="achievement-name">${this.escapeHtml(a.name)}</div>
            <div class="achievement-desc">${this.escapeHtml(a.desc)}</div>
            ${a.unlocked ? `<div class="achievement-date">${this.formatDate(a.unlockedAt)}</div>` : ''}
          </div>`).join('')}
      </div>
    `;
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 6 — TÍTULOS
     ═══════════════════════════════════════════════════════════ */
  getTitleTiers() {
    return [
      { level: 1, name: 'Novato' },
      { level: 5, name: 'Aprendiz' },
      { level: 10, name: 'Aventureiro' },
      { level: 15, name: 'Guerreiro' },
      { level: 20, name: 'Veterano' },
      { level: 30, name: 'Especialista' },
      { level: 40, name: 'Mestre' },
      { level: 50, name: 'Campeão' },
      { level: 75, name: 'Herói' },
      { level: 100, name: 'Lenda' }
    ];
  },

  checkTitleUnlocks() {
    if (!this.data.player) return null;
    const tiers = this.getTitleTiers();
    let current = tiers[0];
    tiers.forEach(t => { if (this.data.player.level >= t.level) current = t; });

    if (!this.data.player.titles.includes(current.name)) {
      this.data.player.titles.push(current.name);
      this.data.player.title = current.name;
      this.saveData();
      this.addNotification('Novo título!', `Você agora é "${current.name}".`);
      return current.name;
    }

    if (this.data.player.title !== current.name) {
      this.data.player.title = current.name;
      this.saveData();
    }
    return null;
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 6 — CALENDÁRIO
     ═══════════════════════════════════════════════════════════ */
  getEventsForDate(dateStr) {
    const events = [];

    this.data.tasks.forEach(t => {
      if (t.dueDate && new Date(t.dueDate).toDateString() === dateStr) {
        events.push({ icon: '✅', label: t.title, type: 'Tarefa' });
      }
    });
    this.data.goals.forEach(g => {
      if (g.deadline && new Date(g.deadline).toDateString() === dateStr) {
        events.push({ icon: '🎯', label: g.name, type: 'Meta' });
      }
    });
    this.data.studySessions.forEach(s => {
      if (s.date && new Date(s.date).toDateString() === dateStr) {
        const subject = s.subjectId ? this.data.subjects.find(sub => sub.id === s.subjectId) : null;
        const area = s.areaId ? this.data.areas.find(a => a.id === s.areaId) : null;
        const label = subject ? subject.name : (area ? area.name : 'Sessão de estudo');
        events.push({ icon: subject ? '📘' : '📖', label: `${label} (${s.duration} min)`, type: 'Estudo' });
      }
    });
    this.data.diaryEntries.forEach(e => {
      if (e.date && new Date(e.date).toDateString() === dateStr) {
        const preview = this.getJournalPreviewText(e);
        events.push({ icon: '📔', label: preview.length > 40 ? preview.slice(0, 40) + '…' : (preview || 'Entrada de diário'), type: 'Diário' });
      }
    });
    this.data.habits.forEach(h => {
      if (h.lastCompleted && new Date(h.lastCompleted).toDateString() === dateStr) {
        events.push({ icon: '🔥', label: h.name, type: 'Hábito' });
      }
    });

    return events;
  },

  renderCalendar() {
    const main = document.getElementById('main-content');
    if (!this.calendarViewDate) this.calendarViewDate = new Date();
    if (!this.selectedCalendarDate) this.selectedCalendarDate = new Date().toDateString();

    const viewDate = this.calendarViewDate;
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const monthLabel = viewDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

    const firstDayOfMonth = new Date(year, month, 1);
    const startOffset = firstDayOfMonth.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    const todayStr = new Date().toDateString();

    const cells = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      cells.push({ day: daysInPrevMonth - i, otherMonth: true, date: new Date(year, month - 1, daysInPrevMonth - i) });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, otherMonth: false, date: new Date(year, month, d) });
    }
    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - (startOffset + daysInMonth) + 1;
      cells.push({ day: nextDay, otherMonth: true, date: new Date(year, month + 1, nextDay) });
    }

    const weekdayLabels = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

    main.innerHTML = `
      <div class="page-header-row">
        <h2 class="page-title">Calendário</h2>
      </div>

      <div class="calendar-header">
        <button class="calendar-nav-btn" id="btn-calendar-prev">←</button>
        <span class="calendar-month-label">${monthLabel}</span>
        <button class="calendar-nav-btn" id="btn-calendar-next">→</button>
      </div>

      <div class="calendar-weekdays">
        ${weekdayLabels.map(l => `<div class="calendar-weekday">${l}</div>`).join('')}
      </div>

      <div class="calendar-grid" id="calendar-grid">
        ${cells.map(c => {
          const dateStr = c.date.toDateString();
          const isToday = dateStr === todayStr;
          const isSelected = dateStr === this.selectedCalendarDate;
          const hasEvents = !c.otherMonth && this.getEventsForDate(dateStr).length > 0;
          return `
            <button class="calendar-day ${c.otherMonth ? 'other-month' : ''} ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}" data-date="${dateStr}">
              ${c.day}
              ${hasEvents ? '<span class="calendar-day-dot"></span>' : ''}
            </button>`;
        }).join('')}
      </div>

      <div class="calendar-events-title">📌 Eventos de ${this.formatDate(this.selectedCalendarDate)}</div>
      <div class="section-list" id="calendar-events-list">
        ${this.renderCalendarEventsList(this.selectedCalendarDate)}
      </div>
    `;

    document.getElementById('btn-calendar-prev').addEventListener('click', () => {
      this.calendarViewDate = new Date(year, month - 1, 1);
      this.renderCalendar();
    });
    document.getElementById('btn-calendar-next').addEventListener('click', () => {
      this.calendarViewDate = new Date(year, month + 1, 1);
      this.renderCalendar();
    });

    document.querySelectorAll('.calendar-day').forEach(btn => {
      btn.addEventListener('click', () => this.showCalendarEvents(btn.dataset.date));
    });
  },

  renderCalendarEventsList(dateStr) {
    const events = this.getEventsForDate(dateStr);
    if (events.length === 0) return this.emptyStateHtml('📭', 'Nenhum evento neste dia');
    return events.map(e => `
      <div class="list-item">
        <div class="list-item-icon">${e.icon}</div>
        <div class="list-item-body">
          <div class="list-item-title">${this.escapeHtml(e.label)}</div>
          <div class="list-item-sub">${e.type}</div>
        </div>
      </div>`).join('');
  },

  showCalendarEvents(dateStr) {
    this.selectedCalendarDate = dateStr;
    document.querySelectorAll('.calendar-day').forEach(btn => {
      btn.classList.toggle('is-selected', btn.dataset.date === dateStr);
    });
    document.querySelector('.calendar-events-title').textContent = `📌 Eventos de ${this.formatDate(dateStr)}`;
    document.getElementById('calendar-events-list').innerHTML = this.renderCalendarEventsList(dateStr);
  },

  /* ═══════════════════════════════════════════════════════════
     ETAPA 2 — DIÁRIO E REFLEXÃO (editor de texto rico)
     Diário e Reflexão compartilham a mesma implementação de
     editor de página inteira, mudando apenas os textos/ícones.
     ═══════════════════════════════════════════════════════════ */
  getJournalConfig(type) {
    const configs = {
      diary: {
        arrayKey: 'diaryEntries',
        pageTitle: 'Diário',
        icon: '📔',
        newLabel: '+ Nova Entrada',
        emptyIcon: '📔',
        emptyText: 'Nenhuma entrada de diário ainda',
        placeholder: 'Escreva sobre o seu dia...'
      },
      reflection: {
        arrayKey: 'reflections',
        pageTitle: 'Reflexão',
        icon: '💭',
        newLabel: '+ Nova Reflexão',
        emptyIcon: '💭',
        emptyText: 'Nenhuma reflexão registrada ainda',
        placeholder: 'O que você aprendeu? O que pode melhorar?'
      }
    };
    return configs[type];
  },

  renderDiary() {
    this.renderJournalList('diary');
  },

  renderReflections() {
    this.renderJournalList('reflection');
  },

  renderJournalList(type) {
    const cfg = this.getJournalConfig(type);
    const main = document.getElementById('main-content');
    const entries = this.data[cfg.arrayKey];

    main.innerHTML = `
      <div class="page-header-row">
        <h2 class="page-title">${cfg.pageTitle}</h2>
        <button id="btn-new-journal" class="btn btn-primary btn-sm">${cfg.newLabel}</button>
      </div>
      <div id="journal-list">
        ${entries.length === 0 ? this.renderQuickActionsPanel([
          { id: 'new-journal', icon: cfg.icon, label: type === 'diary' ? 'Escrever Entrada' : 'Escrever Reflexão' },
          { id: 'goto-other-journal', icon: type === 'diary' ? '💭' : '📔', label: type === 'diary' ? 'Ir para Reflexão' : 'Ir para Diário' }
        ]) + this.emptyStateHtml(cfg.emptyIcon, cfg.emptyText) : entries.map(e => this.renderJournalCard(e, cfg)).join('')}
      </div>
    `;

    document.getElementById('btn-new-journal').addEventListener('click', () => this.openJournalEditor(type, null));
    document.querySelectorAll('[data-quick-action="new-journal"]').forEach(btn => {
      btn.addEventListener('click', () => this.openJournalEditor(type, null));
    });
    document.querySelectorAll('[data-quick-action="goto-other-journal"]').forEach(btn => {
      btn.addEventListener('click', () => this.navigate(type === 'diary' ? 'reflection' : 'diary'));
    });
    document.querySelectorAll('[data-open-journal]').forEach(card => {
      card.addEventListener('click', () => this.openJournalEditor(type, card.dataset.openJournal));
    });
    document.querySelectorAll('[data-delete-journal]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.deleteJournalEntry(type, btn.dataset.deleteJournal);
      });
    });
  },

  renderJournalCard(entry, cfg) {
    const d = new Date(entry.date);
    const time = isNaN(d.getTime()) ? '' : d.toTimeString().slice(0, 5);

    return `
      <div class="journal-card" data-open-journal="${entry.id}">
        <div class="journal-card-icon">${cfg.icon}</div>
        <div class="journal-card-body">
          <div class="journal-card-label">${cfg.pageTitle}</div>
          <div class="journal-card-date">${this.formatDate(entry.date)}${time ? ' às ' + time : ''}</div>
        </div>
        <button class="item-delete-btn journal-card-delete" data-delete-journal="${entry.id}" aria-label="Excluir entrada">🗑️</button>
      </div>`;
  },

  getJournalPreviewText(entry) {
    if (entry.html) return this.stripHtmlTags(entry.html).trim();
    let t = '';
    if (entry.title) t += entry.title + ' — ';
    if (entry.text) t += entry.text;
    return t.trim();
  },

  stripHtmlTags(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || '';
  },

  legacyJournalToHtml(entry) {
    if (entry.html) return entry.html;
    let html = '';
    if (entry.title) html += `<p><strong>${this.escapeHtml(entry.title)}</strong></p>`;
    if (entry.text) html += `<p>${this.escapeHtml(entry.text).replace(/\n/g, '<br>')}</p>`;
    return html;
  },

  deleteJournalEntry(type, id) {
    const cfg = this.getJournalConfig(type);
    this.data[cfg.arrayKey] = this.data[cfg.arrayKey].filter(e => e.id !== id);
    this.saveData();
    this.showToast('Entrada excluída.', 'info');
    this.renderJournalList(type);
  },

  openJournalEditor(type, entryId) {
    const cfg = this.getJournalConfig(type);
    const entry = entryId ? this.data[cfg.arrayKey].find(e => e.id === entryId) : null;
    this.renderJournalEditorPage(type, entry);
  },

  renderJournalEditorPage(type, entry) {
    const cfg = this.getJournalConfig(type);
    const main = document.getElementById('main-content');
    const isNew = !entry;
    const createdDate = entry ? entry.date : new Date().toISOString();
    const html = entry ? this.legacyJournalToHtml(entry) : '';
    const createdLabel = new Date(createdDate);
    const timeLabel = isNaN(createdLabel.getTime()) ? '' : createdLabel.toTimeString().slice(0, 5);

    main.innerHTML = `
      <div class="editor-page">
        <div class="editor-topbar">
          <button id="btn-journal-back" class="icon-btn" aria-label="Voltar">←</button>
          <span class="editor-topbar-title">${cfg.icon} ${cfg.pageTitle}</span>
          <div style="display:flex; gap:6px;">
            <button id="btn-journal-fullscreen" class="icon-btn" aria-label="Tela cheia" title="Tela cheia">⛶</button>
            <button id="btn-journal-save" class="btn btn-primary btn-sm">Salvar</button>
          </div>
        </div>

        <div class="editor-meta">${isNew ? 'Nova entrada' : 'Criada em'} ${this.formatDate(createdDate)}${timeLabel ? ' às ' + timeLabel : ''}</div>

        <div class="editor-toolbar" id="journal-toolbar">
          <div class="editor-toolbar-group">
            <button type="button" class="editor-tool-btn" data-cmd="undo" title="Desfazer">↺</button>
            <button type="button" class="editor-tool-btn" data-cmd="redo" title="Refazer">↻</button>
          </div>
          <div class="editor-toolbar-group">
            <select class="editor-tool-select" id="journal-font-family" title="Fonte">
              <option value="'Times New Roman', Times, serif" selected>Times New Roman</option>
              <option value="Arial, sans-serif">Arial</option>
              <option value="Georgia, serif">Georgia</option>
              <option value="'Courier New', monospace">Courier New</option>
              <option value="Verdana, sans-serif">Verdana</option>
            </select>
            <select class="editor-tool-select" id="journal-font-size" title="Tamanho da fonte">
              <option value="2">Pequeno</option>
              <option value="3" selected>Normal</option>
              <option value="5">Grande</option>
              <option value="7">Enorme</option>
            </select>
          </div>
          <div class="editor-toolbar-group">
            <button type="button" class="editor-tool-btn" data-cmd="bold" title="Negrito"><b>B</b></button>
            <button type="button" class="editor-tool-btn" data-cmd="italic" title="Itálico"><i>I</i></button>
            <button type="button" class="editor-tool-btn" data-cmd="underline" title="Sublinhado"><u>S</u></button>
          </div>
          <div class="editor-toolbar-group">
            <button type="button" class="editor-tool-btn" data-cmd="justifyLeft" title="Alinhar à esquerda">⇤</button>
            <button type="button" class="editor-tool-btn" data-cmd="justifyCenter" title="Centralizar">↔</button>
            <button type="button" class="editor-tool-btn" data-cmd="justifyRight" title="Alinhar à direita">⇥</button>
            <button type="button" class="editor-tool-btn" data-cmd="justifyFull" title="Justificar">☰</button>
          </div>
          <div class="editor-toolbar-group">
            <button type="button" class="editor-tool-btn" data-cmd="insertUnorderedList" title="Lista com marcadores">•≡</button>
            <button type="button" class="editor-tool-btn" data-cmd="insertOrderedList" title="Lista numerada">1≡</button>
          </div>
          <div class="editor-toolbar-group">
            <input type="color" class="editor-color-input" id="journal-text-color" title="Cor do texto" value="#2b2925">
            <input type="color" class="editor-color-input" id="journal-highlight-color" title="Destacar texto" value="#fff59d">
          </div>
          <div class="editor-toolbar-group">
            <button type="button" class="editor-tool-btn" data-cmd="insertHorizontalRule" title="Linha horizontal">―</button>
            <button type="button" class="editor-tool-btn" data-cmd="removeFormat" title="Limpar formatação">⌫</button>
          </div>
        </div>

        <div class="editor-paper-wrap">
          <div id="journal-editor-area" class="editor-paper" contenteditable="true" spellcheck="true" data-placeholder="${this.escapeHtml(cfg.placeholder)}">${html}</div>
        </div>
      </div>
    `;

    this.pendingJournalEntryId = entry ? entry.id : null;
    this.pendingJournalCreatedDate = createdDate;

    const editorArea = document.getElementById('journal-editor-area');

    document.getElementById('btn-journal-back').addEventListener('click', () => this.renderJournalList(type));
    document.getElementById('btn-journal-save').addEventListener('click', () => this.saveJournalEntry(type));
    document.getElementById('btn-journal-fullscreen').addEventListener('click', () => this.toggleJournalFullscreen());

    document.querySelectorAll('#journal-toolbar [data-cmd]').forEach(btn => {
      btn.addEventListener('click', () => {
        editorArea.focus();
        document.execCommand(btn.dataset.cmd, false, null);
      });
    });

    document.getElementById('journal-font-family').addEventListener('change', (e) => {
      editorArea.focus();
      document.execCommand('fontName', false, e.target.value);
    });
    document.getElementById('journal-font-size').addEventListener('change', (e) => {
      editorArea.focus();
      document.execCommand('fontSize', false, e.target.value);
    });
    document.getElementById('journal-text-color').addEventListener('input', (e) => {
      editorArea.focus();
      document.execCommand('foreColor', false, e.target.value);
    });
    document.getElementById('journal-highlight-color').addEventListener('input', (e) => {
      editorArea.focus();
      document.execCommand('hiliteColor', false, e.target.value);
    });

    if (isNew) {
      document.execCommand('defaultParagraphSeparator', false, 'p');
    }
    editorArea.focus();
  },

  toggleJournalFullscreen() {
    const page = document.querySelector('.editor-page');
    if (!page) return;
    this.setJournalFullscreen(!page.classList.contains('fullscreen-mode'));
  },

  setJournalFullscreen(enable) {
    const page = document.querySelector('.editor-page');
    if (!page) return;
    const isFull = page.classList.contains('fullscreen-mode');
    if (enable === isFull) return;

    page.classList.toggle('fullscreen-mode', enable);

    const btn = document.getElementById('btn-journal-fullscreen');
    if (btn) {
      btn.textContent = enable ? '⤢' : '⛶';
      btn.title = enable ? 'Sair da tela cheia' : 'Tela cheia';
    }

    const toolbar = document.getElementById('journal-toolbar');
    if (toolbar) toolbar.style.top = enable ? '0px' : '';
  },

  saveJournalEntry(type) {
    const cfg = this.getJournalConfig(type);
    const editorArea = document.getElementById('journal-editor-area');
    const html = editorArea.innerHTML.trim();
    const plain = this.stripHtmlTags(html).trim();

    if (!plain) {
      this.showToast('Escreva algo antes de salvar.', 'error');
      return;
    }

    const arr = this.data[cfg.arrayKey];
    if (this.pendingJournalEntryId) {
      const existing = arr.find(e => e.id === this.pendingJournalEntryId);
      if (existing) {
        existing.html = html;
        existing.updatedAt = new Date().toISOString();
        delete existing.title;
        delete existing.text;
        delete existing.mood;
      }
    } else {
      arr.unshift({ id: this.generateId(), html, date: this.pendingJournalCreatedDate || new Date().toISOString(), updatedAt: new Date().toISOString() });
    }

    this.saveData();
    this.showToast(type === 'diary' ? 'Entrada de diário salva!' : 'Reflexão salva!', 'success');
    this.playSound('complete');
    this.recoverHp(3);
    this.checkAchievements();
    this.checkDailyMissionProgress();
    this.pendingJournalEntryId = null;
    this.renderJournalList(type);
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 6 — ESTATÍSTICAS
     ═══════════════════════════════════════════════════════════ */
  renderStats() {
    const main = document.getElementById('main-content');
    const p = this.data.player;

    const completedGoals = this.data.goals.filter(g => g.status === 'completed').length;
    const completedTasks = this.data.tasks.filter(t => t.status === 'completed').length;
    const totalStudyMinutes = this.data.studySessions.reduce((sum, s) => sum + (s.duration || 0), 0);
    const productiveHours = (totalStudyMinutes / 60).toFixed(1);

    main.innerHTML = `
      <div class="page-header"><h2 class="page-title">Estatísticas</h2></div>

      <div class="stats-big-grid">
        <div class="stats-big-card"><div class="stats-big-value">${p.totalXp}</div><div class="stats-big-label">XP Total</div></div>
        <div class="stats-big-card"><div class="stats-big-value">${p.level}</div><div class="stats-big-label">Nível</div></div>
        <div class="stats-big-card"><div class="stats-big-value">${completedGoals}</div><div class="stats-big-label">Metas Concluídas</div></div>
        <div class="stats-big-card"><div class="stats-big-value">${completedTasks}</div><div class="stats-big-label">Tarefas Concluídas</div></div>
        <div class="stats-big-card"><div class="stats-big-value">${this.data.habits.length}</div><div class="stats-big-label">Hábitos</div></div>
        <div class="stats-big-card"><div class="stats-big-value">${productiveHours}</div><div class="stats-big-label">Horas Produtivas</div></div>
      </div>

      <div class="content-section">
        <div class="section-header"><span class="section-title">📈 Progresso por Área</span></div>
        ${this.data.areas.map(a => {
          const xpNeeded = this.getXpForLevel(a.level);
          const pct = Math.min(100, Math.round((a.xp / xpNeeded) * 100));
          return `
            <div class="area-progress-row">
              <div class="area-progress-top">
                <span class="area-progress-name">${a.icon} ${this.escapeHtml(a.name)}</span>
                <span class="area-progress-level">Nível ${a.level}</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%; background: linear-gradient(90deg, ${a.color}, var(--secondary));"></div></div>
            </div>`;
        }).join('')}
      </div>
    `;
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 6 — AVATAR
     ═══════════════════════════════════════════════════════════ */
  renderAvatar() {
    const main = document.getElementById('main-content');
    const p = this.data.player;

    main.innerHTML = `
      <div class="page-header"><h2 class="page-title">Avatar</h2></div>

      <div class="avatar-display">
        <div class="avatar-display-emoji">${p.avatar}</div>
        <div class="avatar-display-name">${this.escapeHtml(p.name)}</div>
        <div class="avatar-display-title">${this.escapeHtml(p.title)}</div>
        <div class="avatar-display-level">Nível ${p.level} • ${p.totalXp} XP total</div>
      </div>

      ${this.renderStatBarsCard()}

      <div class="content-section">
        <div class="section-header"><span class="section-title">🏷️ Títulos Desbloqueados</span></div>
        <div class="avatar-tags">
          ${p.titles.map(t => `<span class="avatar-tag ${t === p.title ? 'current' : ''}">${this.escapeHtml(t)}</span>`).join('')}
        </div>
      </div>

      <div class="content-section">
        <div class="section-header"><span class="section-title">🎖️ Medalhas</span></div>
        ${p.medals.length === 0 ? this.emptyStateHtml('🎖️', 'Nenhuma medalha ainda') : `<div class="avatar-tags">${p.medals.map(m => `<span class="avatar-tag">${this.escapeHtml(m)}</span>`).join('')}</div>`}
      </div>

      <div class="content-section">
        <div class="section-header"><span class="section-title">🎫 Insígnias</span></div>
        ${p.badges.length === 0 ? this.emptyStateHtml('🎫', 'Nenhuma insígnia ainda') : `<div class="avatar-tags">${p.badges.map(b => `<span class="avatar-tag">${this.escapeHtml(b)}</span>`).join('')}</div>`}
      </div>
    `;
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 6 — CONFIGURAÇÕES
     ═══════════════════════════════════════════════════════════ */
  renderSettings() {
    const main = document.getElementById('main-content');
    const s = this.data.settings;
    const backups = this.getBackups().slice().reverse();

    main.innerHTML = `
      <div class="page-header"><h2 class="page-title">Configurações</h2></div>

      <div class="settings-row">
        <div>
          <div class="settings-row-label">🔔 Notificações</div>
          <div class="settings-row-desc">Sons e alertas do app</div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="toggle-notifications" ${s.notifications ? 'checked' : ''}>
          <span class="toggle-switch-slider"></span>
        </label>
      </div>

      <div class="settings-row">
        <div>
          <div class="settings-row-label">🌙 Modo Escuro</div>
          <div class="settings-row-desc">Alternar entre tema escuro e claro</div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="toggle-darkmode" ${s.darkMode ? 'checked' : ''}>
          <span class="toggle-switch-slider"></span>
        </label>
      </div>

      <div class="settings-row">
        <div>
          <div class="settings-row-label">💡 Dicas ao abrir cada seção</div>
          <div class="settings-row-desc">Mostra uma explicação rápida do que fazer em cada parte do app</div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="toggle-page-intros" ${s.showPageIntros ? 'checked' : ''}>
          <span class="toggle-switch-slider"></span>
        </label>
      </div>

      <div class="settings-actions-group">
        <button id="btn-export-data" class="btn btn-outline btn-block">⬇️ Exportar Dados (JSON)</button>
        <input type="file" id="input-import-data" accept="application/json" class="hidden">
        <button id="btn-import-data" class="btn btn-outline btn-block">⬆️ Importar Dados</button>
        <button id="btn-reset-data" class="btn btn-danger btn-block">🗑️ Resetar Todos os Dados</button>
      </div>

      <div class="content-section" style="margin-top:24px;">
        <div class="section-header">
          <span class="section-title">🗄️ Backups Locais</span>
          <button class="btn-text" id="btn-create-backup">+ Criar agora</button>
        </div>
        <p class="settings-row-desc" style="margin-bottom:12px;">Guardados neste navegador (até 7). Um backup é criado automaticamente todos os dias, e sempre antes de importar ou resetar dados.</p>
        <div class="section-list">
          ${backups.length === 0 ? this.emptyStateHtml('🗄️', 'Nenhum backup local ainda') : backups.map(b => `
            <div class="list-item">
              <div class="list-item-icon">🗄️</div>
              <div class="list-item-body">
                <div class="list-item-title">${this.escapeHtml(b.label)}</div>
                <div class="list-item-sub">${this.formatDate(b.timestamp)} às ${new Date(b.timestamp).toTimeString().slice(0, 5)}</div>
              </div>
              <div class="item-actions">
                <button class="btn btn-secondary btn-sm" data-restore-backup="${b.id}">Restaurar</button>
                <button class="item-delete-btn" data-delete-backup="${b.id}" aria-label="Remover backup">🗑️</button>
              </div>
            </div>`).join('')}
        </div>
      </div>

      <div class="app-footer">
        <div class="app-footer-name">Gamified Life v36</div>
        <div class="app-footer-dev">Desenvolvido por Yuren Mathe</div>
      </div>
    `;

    document.getElementById('toggle-notifications').addEventListener('change', (e) => {
      this.data.settings.notifications = e.target.checked;
      this.saveData();
      this.showToast(e.target.checked ? 'Notificações ativadas.' : 'Notificações desativadas.', 'info');
    });

    document.getElementById('toggle-darkmode').addEventListener('change', (e) => {
      this.data.settings.darkMode = e.target.checked;
      document.body.classList.toggle('light-mode', !e.target.checked);
      this.saveData();
    });

    document.getElementById('toggle-page-intros').addEventListener('change', (e) => {
      this.data.settings.showPageIntros = e.target.checked;
      if (e.target.checked) this.data.dismissedPageIntros = [];
      this.saveData();
      this.showToast(e.target.checked ? 'Dicas de seção ativadas.' : 'Dicas de seção desativadas.', 'info');
    });

    document.getElementById('btn-create-backup').addEventListener('click', () => this.createManualBackup());
    document.querySelectorAll('[data-restore-backup]').forEach(btn => {
      btn.addEventListener('click', () => this.restoreBackup(btn.dataset.restoreBackup));
    });
    document.querySelectorAll('[data-delete-backup]').forEach(btn => {
      btn.addEventListener('click', () => this.deleteBackup(btn.dataset.deleteBackup));
    });

    document.getElementById('btn-export-data').addEventListener('click', () => this.exportData());
    document.getElementById('btn-import-data').addEventListener('click', () => {
      document.getElementById('input-import-data').click();
    });
    document.getElementById('input-import-data').addEventListener('change', (e) => this.importData(e));
    document.getElementById('btn-reset-data').addEventListener('click', () => this.resetData());
  },

  /* ═══════════════════════════════════════════════════════════
     CONSERVAÇÃO DE DADOS — backups locais automáticos
     Mantém até 7 snapshots (um por dia) no localStorage, além de
     um snapshot de segurança criado automaticamente antes de
     qualquer importação. Tudo isso é independente da exportação
     manual em JSON, que continua disponível.
     ═══════════════════════════════════════════════════════════ */
  getBackups() {
    try {
      return JSON.parse(localStorage.getItem('gamifiedLifeBackups') || '[]');
    } catch (e) {
      return [];
    }
  },

  saveBackups(backups) {
    try {
      localStorage.setItem('gamifiedLifeBackups', JSON.stringify(backups));
      return true;
    } catch (e) {
      // Cheio: tira o mais antigo e tenta outra vez
      return backups.length > 1 ? this.saveBackups(backups.slice(1)) : false;
    }
  },

  createBackupSnapshot(label) {
    const backups = this.getBackups();
    backups.push({
      id: this.generateId(),
      label: label || 'Backup automático',
      timestamp: new Date().toISOString(),
      data: this.data
    });
    // As cópias "Antes de..." têm limite próprio e não apagam as diárias
    const auto = b => b.label.startsWith('Antes');
    for (const [grupo, max] of [[true, 3], [false, 7]]) {
      while (backups.filter(b => auto(b) === grupo).length > max) backups.splice(backups.findIndex(b => auto(b) === grupo), 1);
    }
    const ok = this.saveBackups(backups);
    if (!ok) this.showToast('Sem espaço: o backup não foi guardado.', 'error');
    return ok;
  },

  maybeCreateDailyBackup() {
    const todayStr = new Date().toDateString();
    const backups = this.getBackups();
    const last = backups[backups.length - 1];
    if (last && new Date(last.timestamp).toDateString() === todayStr) return;
    this.createBackupSnapshot('Automático diário');
  },

  createManualBackup() {
    if (!this.createBackupSnapshot('Manual')) return;
    this.showToast('Backup local criado!', 'success');
    if (this.currentPage === 'settings') this.renderSettings();
  },

  restoreBackup(backupId) {
    const backups = this.getBackups();
    const backup = backups.find(b => b.id === backupId);
    if (!backup) return;

    const confirmed = window.confirm(`Restaurar o backup de ${this.formatDate(backup.timestamp)} às ${new Date(backup.timestamp).toTimeString().slice(0, 5)}? Os dados atuais serão substituídos (um backup de segurança será criado antes).`);
    if (!confirmed) return;

    this.createBackupSnapshot('Antes de restaurar');
    this.data = backup.data;
    this.saveData();
    this.showToast('Backup restaurado com sucesso!', 'success');
    this.showInitialScreen(true);
    if (this.data.settings) document.body.classList.toggle('light-mode', !this.data.settings.darkMode);
    if (this.data.settings && this.data.settings.accentColor) this.applyAccentColor(this.data.settings.accentColor);
    this.updateUI();
    this.navigate('dashboard');
  },

  deleteBackup(backupId) {
    const backups = this.getBackups().filter(b => b.id !== backupId);
    this.saveBackups(backups);
    this.showToast('Backup removido.', 'info');
    if (this.currentPage === 'settings') this.renderSettings();
  },

  exportData() {
    try {
      const blob = new Blob([JSON.stringify(this.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gamified-life-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      this.showToast('Dados exportados com sucesso!', 'success');
    } catch (err) {
      this.showToast('Não foi possível exportar os dados.', 'error');
    }
  },

  importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target.result);
        if (!imported || typeof imported !== 'object' || !imported.player) {
          this.showToast('Arquivo inválido: dados de jogador não encontrados.', 'error');
          return;
        }
        this.createBackupSnapshot('Antes de importar');
        this.data = glLimpar(imported);
        this.saveData();
        this.showToast('Dados importados com sucesso! (o estado anterior foi salvo como backup local)', 'success');
        this.showInitialScreen(true);
        if (this.data.settings) document.body.classList.toggle('light-mode', !this.data.settings.darkMode);
        if (this.data.settings && this.data.settings.accentColor) this.applyAccentColor(this.data.settings.accentColor);
        this.updateUI();
        this.navigate('dashboard');
      } catch (err) {
        this.showToast('Não foi possível ler o arquivo. Verifique se é um JSON válido.', 'error');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  },

  resetData() {
    const confirmed = window.confirm('Tem certeza que deseja apagar TODOS os seus dados? Um backup local do estado atual será guardado (acessível em Configurações, em outro navegador/aparelho ele não estará disponível).');
    if (!confirmed) return;

    this.createBackupSnapshot('Antes de resetar');

    try {
      localStorage.removeItem('gamifiedLifeData');
    } catch (e) {
      // ignora falha de acesso ao localStorage
    }

    this.data = this.emptyData();
    this.showInitialScreen(false);
    this.showToast('Todos os dados foram apagados. Um backup local foi mantido.', 'info');
  },

  /* ═══════════════════════════════════════════════════════════
     PARTE 6 — ASSISTENTE INTELIGENTE
     ═══════════════════════════════════════════════════════════ */
  setupAssistantFabDrag() {
    const fab = document.getElementById('btn-assistant-fab');
    if (!fab) return;

    let dragging = false;
    let moved = false;
    let startX = 0, startY = 0, startLeft = 0, startTop = 0;

    const applyPosition = (x, y) => {
      const rect = fab.getBoundingClientRect();
      const maxX = window.innerWidth - rect.width - 8;
      const maxY = window.innerHeight - rect.height - 8;
      const clampedX = Math.min(Math.max(8, x), Math.max(8, maxX));
      const clampedY = Math.min(Math.max(8, y), Math.max(8, maxY));
      fab.style.left = clampedX + 'px';
      fab.style.top = clampedY + 'px';
      fab.style.right = 'auto';
      fab.style.bottom = 'auto';
      return { x: clampedX, y: clampedY };
    };

    const saved = this.data.settings.assistantFabPosition;
    if (saved) {
      requestAnimationFrame(() => applyPosition(saved.x, saved.y));
    }

    fab.addEventListener('pointerdown', (e) => {
      dragging = true;
      moved = false;
      fab.setPointerCapture(e.pointerId);
      const rect = fab.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      startLeft = rect.left;
      startTop = rect.top;
      fab.classList.add('dragging');
    });

    fab.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;
      if (moved) applyPosition(startLeft + dx, startTop + dy);
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      fab.classList.remove('dragging');
      if (moved) {
        const rect = fab.getBoundingClientRect();
        this.data.settings.assistantFabPosition = { x: rect.left, y: rect.top };
        this.saveData();
        this.assistantFabJustDragged = true;
        setTimeout(() => { this.assistantFabJustDragged = false; }, 80);
      }
    };

    fab.addEventListener('pointerup', endDrag);
    fab.addEventListener('pointercancel', endDrag);

    window.addEventListener('resize', () => {
      if (!this.data.settings.assistantFabPosition) return;
      const rect = fab.getBoundingClientRect();
      const pos = applyPosition(rect.left, rect.top);
      this.data.settings.assistantFabPosition = pos;
      this.saveData();
    });
  },

  toggleAssistant(force) {
    const panel = document.getElementById('assistant-panel');
    const overlay = document.getElementById('assistant-overlay');
    const open = force !== undefined ? force : !panel.classList.contains('open');

    panel.classList.toggle('open', open);
    overlay.classList.toggle('hidden', !open);

    if (open) {
      const todayStr = new Date().toDateString();
      if (this.data.settings.assistantLastGreetedDate !== todayStr) {
        this.data.settings.assistantLastGreetedDate = todayStr;
        this.saveData();

        const name = this.data.player ? this.data.player.name : '';
        const today0 = new Date(new Date().toDateString());
        const overdueCount = this.data.tasks.filter(t => t.status !== 'completed' && t.dueDate && new Date(t.dueDate) < today0).length;

        let greeting = `Olá, ${name}! 👋`;
        if (!localStorage.getItem('gl_chat')) greeting += `\n\nÉ a tua primeira vez aqui. **Posso criar coisas na app por ti**: áreas, rotina, tarefas, hábitos, metas, plano de estudos e finanças.\n\n• Conta-me quem és e o que queres alcançar.\n• Pede: “monta a minha rotina e cria tudo”.\n• Confirmas num só botão antes de eu mudar algo.`;
        if (this.data.loginStreak.current > 1) {
          greeting += ` Você está com ${this.data.loginStreak.current} dias de sequência de login — continue assim!`;
        }
        if (overdueCount > 0) {
          greeting += ` Você tem ${overdueCount} tarefa(s) atrasada(s). Toque em "Atrasos" para ver.`;
        }
        this.addAssistantMessage('bot', greeting);
      } else if (!this.assistantGreeted) {
        this.assistantGreeted = true;
        this.addAssistantMessage('bot', 'Toque em uma das opções acima ou me pergunte algo sobre suas tarefas, hábitos ou estudos.');
      }

      if (this.data.pendingAssistantMessage) {
        this.addAssistantMessage('bot', this.data.pendingAssistantMessage);
        this.data.pendingAssistantMessage = null;
        this.saveData();
      }
    }
  },

  updateAssistantBadge() {
    const badge = document.getElementById('assistant-fab-badge');
    if (!badge || !this.data.tasks) return;
    const today = new Date(new Date().toDateString());
    const overdueCount = this.data.tasks.filter(t => t.status !== 'completed' && t.dueDate && new Date(t.dueDate) < today).length;
    badge.classList.toggle('hidden', overdueCount === 0);
  },

  addAssistantMessage(role, text) {
    const container = document.getElementById('assistant-messages');
    const bubble = document.createElement('div');
    bubble.className = `assistant-bubble ${role}`;
    bubble.textContent = text;
    container.appendChild(bubble);
    container.scrollTop = container.scrollHeight;
  },

  showAssistantTyping() {
    const container = document.getElementById('assistant-messages');
    const typing = document.createElement('div');
    typing.className = 'assistant-typing';
    typing.id = 'assistant-typing-indicator';
    typing.innerHTML = '<span class="assistant-typing-dot"></span><span class="assistant-typing-dot"></span><span class="assistant-typing-dot"></span>';
    container.appendChild(typing);
    container.scrollTop = container.scrollHeight;
  },

  hideAssistantTyping() {
    const typing = document.getElementById('assistant-typing-indicator');
    if (typing) typing.remove();
  },

  sendAssistantMessage() {
    const input = document.getElementById('assistant-input');
    const text = input.value.trim();
    if (!text) return;

    this.addAssistantMessage('user', text);
    input.value = '';
    input.style.height = 'auto';
    this.respondAssistant(text);
  },

  askAssistant(intent) {
    const labels = { priorities: 'Prioridades', overdue: 'Atrasos', study: 'Estudo', motivate: 'Motivar', report: 'Relatório', tips: 'Dicas', finance: 'Finanças', closest_achievement: 'Quase lá', coins: 'Moedas', streaks: 'Sequências' };
    this.addAssistantMessage('user', labels[intent] || intent);
    this.respondAssistant(intent, true);
  },

  respondAssistant(input, isIntent) {
    this.showAssistantTyping();
    clearTimeout(this.assistantTypingTimeout);
    this.assistantTypingTimeout = setTimeout(() => {
      this.hideAssistantTyping();
      const reply = this.processAssistantQuery(input, isIntent);
      this.addAssistantMessage('bot', reply);
    }, 600 + Math.random() * 500);
  },

  processAssistantQuery(input, isIntent) {
    const intent = isIntent ? input : this.detectAssistantIntent(input);
    const today = new Date(new Date().toDateString());

    switch (intent) {
      case 'priorities': {
        const priorityRank = { alta: 0, media: 1, baixa: 2 };
        const pending = this.data.tasks
          .filter(t => t.status !== 'completed')
          .sort((a, b) => (priorityRank[a.priority] ?? 3) - (priorityRank[b.priority] ?? 3))
          .slice(0, 5);
        if (pending.length === 0) return 'Você não tem tarefas pendentes agora. Aproveite para descansar ou avançar em alguma meta! 🎉';
        return `Suas prioridades agora:\n${pending.map((t, i) => `${i + 1}. ${t.title} (${this.capitalize(t.priority || 'baixa')})`).join('\n')}`;
      }

      case 'overdue': {
        const overdue = this.data.tasks.filter(t => t.status !== 'completed' && t.dueDate && new Date(t.dueDate) < today);
        if (overdue.length === 0) return 'Nenhuma tarefa atrasada! Você está em dia. ✅';
        return `Você tem ${overdue.length} tarefa(s) atrasada(s):\n${overdue.slice(0, 5).map(t => `• ${t.title} (venceu em ${this.formatDate(t.dueDate)})`).join('\n')}`;
      }

      case 'study': {
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        const recentMinutes = this.data.studySessions
          .filter(s => new Date(s.date) >= weekAgo)
          .reduce((sum, s) => sum + (s.duration || 0), 0);
        const totalMinutes = this.data.studySessions.reduce((sum, s) => sum + (s.duration || 0), 0);

        const bySubject = {};
        this.data.studySessions.filter(s => s.subjectId).forEach(s => { bySubject[s.subjectId] = (bySubject[s.subjectId] || 0) + (s.duration || 0); });
        const topSubjectEntry = Object.entries(bySubject).sort((a, b) => b[1] - a[1])[0];
        const topSubject = topSubjectEntry ? this.data.subjects.find(s => s.id === topSubjectEntry[0]) : null;

        let msg = `Nos últimos 7 dias você estudou ${(recentMinutes / 60).toFixed(1)}h. No total, já são ${(totalMinutes / 60).toFixed(1)}h registradas.`;
        if (topSubject) msg += `\nSua disciplina mais estudada é ${topSubject.name} 📘`;
        msg += ' Continue assim! 📚';
        return msg;
      }

      case 'motivate': {
        const messages = [
          'Cada pequena tarefa concluída é um passo mais perto do seu objetivo. Continue! 💪',
          'Você já chegou até aqui — isso já diz muito sobre sua disciplina. Vamos em frente! 🚀',
          'Não existe progresso sem consistência. Um dia de cada vez! 🌱',
          'Lembre-se: o personagem mais forte é aquele que não desiste. Você consegue! ⚔️',
          'Grandes jornadas são feitas de pequenas missões diárias. Siga em frente! 🗺️'
        ];
        return messages[Math.floor(Math.random() * messages.length)];
      }

      case 'report': {
        const p = this.data.player;
        const completedTasks = this.data.tasks.filter(t => t.status === 'completed').length;
        const completedGoals = this.data.goals.filter(g => g.status === 'completed').length;
        const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
        const studyWeekMin = this.data.studySessions.filter(s => new Date(s.date) >= weekAgo).reduce((s, x) => s + (x.duration || 0), 0);
        const finance = this.getFinanceSummary();
        const pendingHabitsToday = this.data.habits.filter(h => !h.completedToday).length;
        const dm = this.data.dailyMission;

        return `📊 Relatório geral:\n` +
          `• Nível ${p.level} (${p.title}) — ${p.totalXp} XP total\n` +
          `• Sequência de login: ${this.data.loginStreak.current} dia(s)\n` +
          `• ${completedTasks} tarefa(s) e ${completedGoals} meta(s) concluídas\n` +
          `• Estudo nos últimos 7 dias: ${(studyWeekMin / 60).toFixed(1)}h\n` +
          `• Hábitos pendentes hoje: ${pendingHabitsToday}\n` +
          `• Saldo financeiro: ${this.formatCurrency(finance.balance)}\n` +
          (dm ? `• Missão do dia: ${dm.completed ? '✅ concluída' : `${dm.title} (${dm.progress}/${dm.target})`}\n` : '') +
          `• 🪙 ${p.coins || 0} moedas do jogo`;
      }

      case 'finance': {
        const f = this.getFinanceSummary();
        const goals = this.data.finance.goals;
        let msg = `💰 Suas finanças:\n` +
          `• Saldo atual: ${this.formatCurrency(f.balance)}\n` +
          `• Recebido no mês: ${this.formatCurrency(f.receivedMonth)}\n` +
          `• Gasto no mês: ${this.formatCurrency(f.spentMonth)}\n` +
          `• Economizado no mês: ${this.formatCurrency(f.savedMonth)}`;

        if (goals.length > 0) {
          const nextGoal = goals
            .map(g => ({ ...g, pct: g.targetValue > 0 ? g.savedValue / g.targetValue : 0 }))
            .filter(g => g.pct < 1)
            .sort((a, b) => b.pct - a.pct)[0];
          if (nextGoal) {
            msg += `\n\nSua meta mais próxima é "${nextGoal.name}": ${this.formatCurrency(nextGoal.savedValue)} de ${this.formatCurrency(nextGoal.targetValue)} (${Math.round(nextGoal.pct * 100)}%).`;
          }
        }
        return msg;
      }

      case 'tips': {
        const overdueCount = this.data.tasks.filter(t => t.status !== 'completed' && t.dueDate && new Date(t.dueDate) < today).length;
        const finance = this.getFinanceSummary();
        if (overdueCount > 3) return 'Você tem várias tarefas atrasadas. Que tal reservar 20 minutos agora para revisar e reorganizar as prioridades? 🗂️';
        if (finance.spentMonth > finance.receivedMonth && finance.receivedMonth > 0) return 'Este mês você está gastando mais do que recebeu. Vale a pena dar uma olhada nas Finanças para ver onde ajustar. 💰';
        if (this.data.habits.length === 0) return 'Você ainda não tem hábitos cadastrados. Comece com apenas um pequeno hábito diário — isso já faz diferença! 🌱';
        if (this.data.studySessions.length === 0) return 'Experimente usar o Pomodoro na página de Estudo: 25 minutos de foco total já rendem muito. ⏱️';
        return 'Dica: revise suas metas semanalmente na Reflexão — isso ajuda a manter o rumo certo. 💭';
      }

      case 'closest_achievement': {
        const closest = this.findClosestAchievement();
        if (!closest) return 'Você já desbloqueou tudo que consigo acompanhar por aqui — muito bem! 🎉';
        const pct = Math.round(closest.ratio * 100);
        return `Você está perto de desbloquear "${closest.name}" ${closest.icon}!\n${closest.current}/${closest.target} (${pct}%)\n${closest.desc}`;
      }

      case 'coins': {
        const coins = this.data.player.coins || 0;
        const items = this.getShopItems();
        const affordable = items.filter(i => coins >= i.price && !(i.type !== 'consumable' && this.playerOwnsItem(i.id))).length;
        let msg = `Você tem 🪙 ${coins} moeda(s) do jogo.`;
        msg += affordable > 0 ? ` Já dá pra comprar ${affordable} item(ns) na Loja!` : ' Continue completando tarefas, hábitos e metas para juntar mais.';
        return msg;
      }

      case 'streaks': {
        const login = this.data.loginStreak.current;
        const routine = this.getRoutineCurrentStreak();
        const bestHabit = this.data.habits.reduce((max, h) => Math.max(max, h.streak || 0), 0);
        return `🔥 Sequências ativas:\n• Login: ${login} dia(s)\n• Rotina: ${routine} dia(s)\n• Melhor hábito: ${bestHabit} dia(s)`;
      }

      default:
        return 'Ainda estou aprendendo a responder perguntas livres! Toque em uma das opções rápidas acima para eu te ajudar com dados reais do seu progresso. 🤖';
    }
  },

  detectAssistantIntent(text) {
    const t = text.toLowerCase();
    if (/priorid/.test(t)) return 'priorities';
    if (/atras/.test(t)) return 'overdue';
    if (/financ|saldo|gastei|gasto|receita|despesa/.test(t)) return 'finance';
    if (/estud|disciplina/.test(t)) return 'study';
    if (/motiv|ânimo|anim/.test(t)) return 'motivate';
    if (/relat[oó]rio|resumo/.test(t)) return 'report';
    if (/conquista/.test(t)) return 'closest_achievement';
    if (/moeda|coin/.test(t)) return 'coins';
    if (/streak|sequ[eê]ncia/.test(t)) return 'streaks';
    if (/dica/.test(t)) return 'tips';
    return 'unknown';
  },

  /* ═══════════════════════════════════════════════════════════
     MVP — TIMELINE DA VIDA
     ═══════════════════════════════════════════════════════════ */
  logTimelineEvent(type, icon, title, desc, date) {
    if (!this.data.timelineLog) this.data.timelineLog = [];
    this.data.timelineLog.unshift({ id: this.generateId(), type, icon, title, desc, date: date || new Date().toISOString() });
    if (this.data.timelineLog.length > 500) this.data.timelineLog.length = 500;
    this.saveData();
  },

  getTimelineFiltered(filter) {
    let items = this.data.timelineLog.slice();
    const now = new Date();

    if (filter === 'today') {
      const start = new Date(now.toDateString());
      items = items.filter(i => new Date(i.date) >= start);
    } else if (filter === 'week') {
      const start = new Date(now);
      start.setDate(start.getDate() - 7);
      items = items.filter(i => new Date(i.date) >= start);
    } else if (filter === 'month') {
      const start = new Date(now);
      start.setMonth(start.getMonth() - 1);
      items = items.filter(i => new Date(i.date) >= start);
    }

    return items.sort((a, b) => new Date(b.date) - new Date(a.date));
  },

  renderTimeline() {
    const main = document.getElementById('main-content');
    this.timelineFilter = this.timelineFilter || 'all';

    const filters = [
      { key: 'today', label: 'Hoje' },
      { key: 'week', label: 'Esta Semana' },
      { key: 'month', label: 'Este Mês' },
      { key: 'all', label: 'Tudo' }
    ];

    const items = this.getTimelineFiltered(this.timelineFilter);

    main.innerHTML = `
      <div class="page-header"><h2 class="page-title">Timeline</h2></div>
      <div class="filter-tabs" id="timeline-filter-tabs">
        ${filters.map(f => `<button class="filter-tab ${this.timelineFilter === f.key ? 'active' : ''}" data-filter="${f.key}">${f.label}</button>`).join('')}
      </div>
      <div class="section-list" id="timeline-list">
        ${items.length === 0 ? this.emptyStateHtml('🕒', 'Nada por aqui ainda. Complete tarefas, metas ou hábitos para ver sua jornada!') : items.map(i => this.renderTimelineItem(i)).join('')}
      </div>
    `;

    document.querySelectorAll('#timeline-filter-tabs .filter-tab').forEach(btn => {
      btn.addEventListener('click', () => { this.timelineFilter = btn.dataset.filter; this.renderTimeline(); });
    });
  },

  renderTimelineItem(item) {
    const d = new Date(item.date);
    const time = isNaN(d.getTime()) ? '' : d.toTimeString().slice(0, 5);
    return `
      <div class="list-item">
        <div class="list-item-icon">${item.icon}</div>
        <div class="list-item-body">
          <div class="list-item-title">${this.escapeHtml(item.title)}</div>
          <div class="list-item-sub">${this.escapeHtml(item.desc || '')}</div>
        </div>
        <div class="list-item-meta">${this.formatDate(item.date)}${time ? '<br>' + time : ''}</div>
      </div>`;
  },

  /* ═══════════════════════════════════════════════════════════
     MVP — PERSONALIZAÇÃO (tema, cor de destaque, avatar)
     ═══════════════════════════════════════════════════════════ */
  hexToRgb(hex) {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const num = parseInt(h, 16);
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  },

  rgbToHex(r, g, b) {
    const clamp = (x) => Math.max(0, Math.min(255, Math.round(x)));
    return '#' + [r, g, b].map(x => clamp(x).toString(16).padStart(2, '0')).join('');
  },

  shadeColor(hex, percent) {
    const { r, g, b } = this.hexToRgb(hex);
    const target = percent < 0 ? 0 : 255;
    const p = Math.abs(percent);
    return this.rgbToHex(r + (target - r) * p, g + (target - g) * p, b + (target - b) * p);
  },

  hexToRgba(hex, alpha) {
    const { r, g, b } = this.hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  },

  applyAccentColor(hex) {
    if (!hex) return;
    const root = document.documentElement;
    root.style.setProperty('--primary', hex);
    root.style.setProperty('--primary-light', this.shadeColor(hex, 0.22));
    root.style.setProperty('--primary-dark', this.shadeColor(hex, -0.18));
    root.style.setProperty('--shadow-glow', `0 0 24px ${this.hexToRgba(hex, 0.45)}`);
  },

  getAvatarOptions() {
    const defaults = [
      { emoji: '🧙‍♂️', name: 'Mago' },
      { emoji: '⚔️', name: 'Guerreiro' },
      { emoji: '🛡️', name: 'Paladino' },
      { emoji: '🏹', name: 'Arqueiro' },
      { emoji: '🔮', name: 'Vidente' },
      { emoji: '🗡️', name: 'Assassino' }
    ];
    const bonus = (this.data.player.inventory || [])
      .filter(i => i.type === 'avatar')
      .map(i => ({ emoji: i.effectValue, name: i.name }));
    return defaults.concat(bonus);
  },

  renderCustomize() {
    const main = document.getElementById('main-content');
    const s = this.data.settings;
    const accentOptions = ['#6c5ce7', '#0984e3', '#00cec9', '#00b894', '#fdcb6e', '#e17055', '#e74c3c', '#fd79a8'];
    const avatarOptions = this.getAvatarOptions();

    main.innerHTML = `
      <div class="page-header"><h2 class="page-title">Personalização</h2></div>

      <div class="settings-row">
        <div>
          <div class="settings-row-label">🌙 Modo Escuro</div>
          <div class="settings-row-desc">Alternar entre tema escuro e claro</div>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" id="customize-darkmode" ${s.darkMode ? 'checked' : ''}>
          <span class="toggle-switch-slider"></span>
        </label>
      </div>

      <div class="content-section">
        <div class="section-header"><span class="section-title">🎨 Cor Principal</span></div>
        <div class="color-swatches" id="customize-color-picker">
          ${accentOptions.map(c => `<button class="color-swatch ${c === s.accentColor ? 'selected' : ''}" style="background:${c}" data-color="${c}" aria-label="Cor ${c}"></button>`).join('')}
        </div>
      </div>

      <div class="content-section">
        <div class="section-header"><span class="section-title">🧝 Avatar</span></div>
        <div class="avatar-selector" id="customize-avatar-picker">
          ${avatarOptions.map(a => `
            <button type="button" class="avatar-option ${a.emoji === this.data.player.avatar ? 'selected' : ''}" data-avatar="${a.emoji}">
              <span class="avatar-emoji">${a.emoji}</span>
              <span class="avatar-name">${this.escapeHtml(a.name)}</span>
            </button>`).join('')}
        </div>
      </div>
    `;

    document.getElementById('customize-darkmode').addEventListener('change', (e) => {
      this.data.settings.darkMode = e.target.checked;
      document.body.classList.toggle('light-mode', !e.target.checked);
      this.saveData();
    });

    document.querySelectorAll('#customize-color-picker .color-swatch').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#customize-color-picker .color-swatch').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        this.data.settings.accentColor = btn.dataset.color;
        this.applyAccentColor(btn.dataset.color);
        this.saveData();
      });
    });

    document.querySelectorAll('#customize-avatar-picker .avatar-option').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#customize-avatar-picker .avatar-option').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        this.data.player.avatar = btn.dataset.avatar;
        this.saveData();
        this.updateUI();
        this.showToast('Avatar atualizado!', 'success');
      });
    });
  },

  /* ═══════════════════════════════════════════════════════════
     MVP — SISTEMA RPG: MOEDAS, LOJA E INVENTÁRIO
     ═══════════════════════════════════════════════════════════ */
  getShopItems() {
    return [
      { id: 'avatar_dragon', name: 'Avatar: Dragão', icon: '🐉', price: 150, type: 'avatar', effectValue: '🐉' },
      { id: 'avatar_phoenix', name: 'Avatar: Fênix', icon: '🦅', price: 150, type: 'avatar', effectValue: '🦅' },
      { id: 'title_lendario', name: 'Título: Lendário', icon: '📜', price: 200, type: 'title', effectValue: 'Lendário' },
      { id: 'badge_star', name: 'Insígnia: Estrela de Ouro', icon: '⭐', price: 80, type: 'badge', effectValue: 'Estrela de Ouro' },
      { id: 'medal_diamond', name: 'Medalha de Diamante', icon: '💎', price: 250, type: 'medal', effectValue: 'Medalha de Diamante' },
      { id: 'potion_xp', name: 'Poção de XP', icon: '🧪', price: 60, type: 'consumable', effectValue: 50 }
    ];
  },

  playerOwnsItem(itemId) {
    return (this.data.player.inventory || []).some(i => i.itemId === itemId);
  },

  buyShopItem(itemId) {
    const item = this.getShopItems().find(i => i.id === itemId);
    if (!item) return;

    if ((this.data.player.coins || 0) < item.price) {
      this.showToast('Moedas insuficientes para este item.', 'error');
      return;
    }
    if (item.type !== 'consumable' && this.playerOwnsItem(item.id)) {
      this.showToast('Você já possui este item.', 'info');
      return;
    }

    this.data.player.coins -= item.price;

    if (item.type === 'consumable') {
      const existing = this.data.player.inventory.find(i => i.itemId === item.id);
      if (existing) existing.qty += 1;
      else this.data.player.inventory.push({ id: this.generateId(), itemId: item.id, name: item.name, icon: item.icon, type: item.type, effectValue: item.effectValue, qty: 1 });
    } else {
      this.data.player.inventory.push({ id: this.generateId(), itemId: item.id, name: item.name, icon: item.icon, type: item.type, effectValue: item.effectValue, qty: 1 });
      if (item.type === 'title' && !this.data.player.titles.includes(item.effectValue)) this.data.player.titles.push(item.effectValue);
      if (item.type === 'badge' && !this.data.player.badges.includes(item.effectValue)) this.data.player.badges.push(item.effectValue);
      if (item.type === 'medal' && !this.data.player.medals.includes(item.effectValue)) this.data.player.medals.push(item.effectValue);
    }

    this.saveData();
    this.showToast(`${item.name} adquirido!`, 'success');
    this.playSound('complete');
    if (this.currentPage === 'shop') this.renderShop();
  },

  useInventoryItem(entryId) {
    const entry = this.data.player.inventory.find(i => i.id === entryId);
    if (!entry || entry.type !== 'consumable') return;

    entry.qty -= 1;
    if (entry.qty <= 0) {
      this.data.player.inventory = this.data.player.inventory.filter(i => i.id !== entryId);
    }
    this.saveData();
    this.addXp(entry.effectValue);
    this.showToast(`Usou ${entry.name}! +${entry.effectValue} XP`, 'success');
    if (this.currentPage === 'shop') this.renderShop();
  },

  renderShop() {
    const main = document.getElementById('main-content');
    const coins = this.data.player.coins || 0;
    const items = this.getShopItems();
    const inventory = this.data.player.inventory || [];

    main.innerHTML = `
      <div class="page-header-row">
        <h2 class="page-title">Loja</h2>
        <div class="header-xp-total" style="position:static;">
          <span class="xp-total-icon">🪙</span><span>${coins} moedas</span>
        </div>
      </div>

      <div class="areas-grid" style="margin-bottom:22px;">
        ${items.map(item => {
          const owned = item.type !== 'consumable' && this.playerOwnsItem(item.id);
          const canAfford = coins >= item.price;
          return `
            <div class="area-card" style="cursor:default;">
              <div class="area-card-icon" style="background:rgba(108,92,231,0.14); color:var(--primary-light);">${item.icon}</div>
              <div class="area-card-name">${this.escapeHtml(item.name)}</div>
              <div class="area-card-xp" style="margin-bottom:10px;">🪙 ${item.price}</div>
              <button class="btn btn-sm ${owned ? 'btn-outline' : 'btn-primary'} btn-block" data-buy-item="${item.id}" ${owned || !canAfford ? 'disabled' : ''} style="${owned || !canAfford ? 'opacity:0.5;' : ''}">
                ${owned ? 'Possuído' : 'Comprar'}
              </button>
            </div>`;
        }).join('')}
      </div>

      <div class="content-section">
        <div class="section-header"><span class="section-title">🎒 Meu Inventário</span></div>
        <div class="section-list">
          ${inventory.length === 0 ? this.emptyStateHtml('🎒', 'Seu inventário está vazio') : inventory.map(entry => `
            <div class="list-item">
              <div class="list-item-icon">${entry.icon}</div>
              <div class="list-item-body">
                <div class="list-item-title">${this.escapeHtml(entry.name)}</div>
                <div class="list-item-sub">${entry.type === 'consumable' ? `Quantidade: ${entry.qty}` : this.capitalize(entry.type)}</div>
              </div>
              ${entry.type === 'consumable' ? `<button class="btn btn-secondary btn-sm" data-use-item="${entry.id}">Usar</button>` : ''}
            </div>`).join('')}
        </div>
      </div>
    `;

    document.querySelectorAll('[data-buy-item]').forEach(btn => {
      btn.addEventListener('click', () => this.buyShopItem(btn.dataset.buyItem));
    });
    document.querySelectorAll('[data-use-item]').forEach(btn => {
      btn.addEventListener('click', () => this.useInventoryItem(btn.dataset.useItem));
    });
  },

  /* ═══════════════════════════════════════════════════════════
     MVP — CONQUISTA MAIS PRÓXIMA (usado pelo assistente)
     ═══════════════════════════════════════════════════════════ */
  getAchievementProgress(id) {
    const d = this.data;
    const completedTasks = d.tasks.filter(t => t.status === 'completed').length;
    const completedGoals = d.goals.filter(g => g.status === 'completed').length;
    const totalHabitCompletions = d.habits.reduce((sum, h) => sum + (h.totalCompletions || 0), 0);
    const bestHabitStreak = d.habits.reduce((max, h) => Math.max(max, h.bestStreak || 0), 0);
    const totalStudyMinutes = d.studySessions.reduce((sum, s) => sum + (s.duration || 0), 0);

    switch (id) {
      case 'first_task': return { current: Math.min(completedTasks, 1), target: 1 };
      case 'task_master_50': return { current: completedTasks, target: 50 };
      case 'productivity_100': return { current: completedTasks, target: 100 };
      case 'first_goal': return { current: Math.min(completedGoals, 1), target: 1 };
      case 'goal_conqueror_10': return { current: completedGoals, target: 10 };
      case 'streak_7': return { current: d.loginStreak.current, target: 7 };
      case 'streak_30': return { current: d.loginStreak.current, target: 30 };
      case 'habit_formed_21': return { current: bestHabitStreak, target: 21 };
      case 'habit_master_100': return { current: totalHabitCompletions, target: 100 };
      case 'level_5': return { current: d.player.level, target: 5 };
      case 'level_10': return { current: d.player.level, target: 10 };
      case 'level_25': return { current: d.player.level, target: 25 };
      case 'level_50': return { current: d.player.level, target: 50 };
      case 'study_10h': return { current: totalStudyMinutes, target: 600 };
      case 'study_50h': return { current: totalStudyMinutes, target: 3000 };
      case 'routine_streak_7': return { current: this.getRoutineCurrentStreak(), target: 7 };
      case 'diary_10': return { current: d.diaryEntries.length, target: 10 };
      case 'reflection_5': return { current: d.reflections.length, target: 5 };
      case 'areas_6': return { current: d.areas.length, target: 6 };
      case 'legend_100': return { current: d.player.level, target: 100 };
      default: return null;
    }
  },

  findClosestAchievement() {
    let best = null;
    this.data.achievements.forEach(a => {
      if (a.unlocked) return;
      const prog = this.getAchievementProgress(a.id);
      if (!prog || prog.target === 0) return;
      const ratio = Math.min(1, prog.current / prog.target);
      if (!best || ratio > best.ratio) {
        best = { ...a, ...prog, ratio };
      }
    });
    return best;
  },

  /* ═══════════════════════════════════════════════════════════
     MISSÃO DIÁRIA — sugestão aleatória baseada nos dados reais
     ═══════════════════════════════════════════════════════════ */
  getDailyMissionCandidates() {
    const candidates = [];

    const pendingTasks = this.data.tasks.filter(t => t.status !== 'completed');
    if (pendingTasks.length > 0) {
      const n = Math.min(3, Math.max(1, Math.ceil(pendingTasks.length / 2)));
      candidates.push({ type: 'tasks', icon: '✅', title: `Complete ${n} tarefa${n > 1 ? 's' : ''} hoje`, desc: `Você tem ${pendingTasks.length} tarefa(s) pendente(s).`, target: n, xpReward: 25, coinReward: 5 });
    }

    if (this.data.habits.length > 0) {
      candidates.push({ type: 'habits', icon: '🔥', title: 'Complete todos os seus hábitos de hoje', desc: `Você tem ${this.data.habits.length} hábito(s) cadastrado(s).`, target: this.data.habits.length, xpReward: 30, coinReward: 6 });
    }

    if (this.data.areas.length > 0 || this.data.subjects.length > 0) {
      candidates.push({ type: 'study', icon: '📖', title: 'Estude por 20 minutos', desc: 'Use o Pomodoro ou o Timer Livre na página de Estudo.', target: 20, xpReward: 25, coinReward: 5 });
    }

    const hasPendingMission = this.data.goals.some(g => (g.missions || []).some(m => m.status !== 'completed'));
    if (hasPendingMission) {
      candidates.push({ type: 'mission', icon: '🧩', title: 'Complete uma missão de uma meta', desc: 'Avance em uma das suas metas.', target: 1, xpReward: 20, coinReward: 4 });
    }

    if (this.data.routines.length > 0) {
      candidates.push({ type: 'routine', icon: '🔁', title: 'Complete uma atividade da sua rotina', desc: 'Marque uma atividade de hoje como concluída.', target: 1, xpReward: 20, coinReward: 4 });
    }

    candidates.push({ type: 'diary', icon: '📔', title: 'Escreva no Diário ou na Reflexão', desc: 'Registre como está o seu dia.', target: 1, xpReward: 15, coinReward: 3 });
    candidates.push({ type: 'finance', icon: '💰', title: 'Registre uma movimentação financeira', desc: 'Adicione uma receita ou despesa em Finanças.', target: 1, xpReward: 15, coinReward: 3 });

    return candidates;
  },

  generateDailyMission(excludeType) {
    const todayStr = new Date().toDateString();
    if (!excludeType && this.data.dailyMission && this.data.dailyMission.date === todayStr) return;

    let candidates = this.getDailyMissionCandidates();
    if (excludeType && candidates.length > 1) candidates = candidates.filter(c => c.type !== excludeType);

    // seed simples baseado na data para não sortear algo diferente a cada chamada no mesmo dia
    const seedBase = todayStr + (excludeType ? '-reroll' : '');
    const seed = seedBase.split('').reduce((s, c) => s + c.charCodeAt(0), 0);
    const chosen = candidates[seed % candidates.length];

    this.data.dailyMission = {
      id: this.generateId(),
      date: todayStr,
      ...chosen,
      progress: 0,
      completed: false,
      rerolled: !!excludeType
    };
    this.saveData();
  },

  rerollDailyMission() {
    const dm = this.data.dailyMission;
    if (!dm || dm.completed || dm.rerolled) return;
    this.generateDailyMission(dm.type);
    this.showToast('Missão do dia trocada!', 'info');
    if (this.currentPage === 'dashboard') this.renderDashboard();
  },

  checkDailyMissionProgress() {
    const dm = this.data.dailyMission;
    if (!dm || dm.completed) return;
    const todayStr = new Date().toDateString();
    if (dm.date !== todayStr) return;

    let progress = 0;
    switch (dm.type) {
      case 'tasks':
        progress = this.data.tasks.filter(t => t.completedAt && new Date(t.completedAt).toDateString() === todayStr).length;
        break;
      case 'habits':
        progress = this.data.habits.filter(h => h.completedToday).length;
        break;
      case 'study':
        progress = this.data.studySessions.filter(s => new Date(s.date).toDateString() === todayStr).reduce((sum, s) => sum + (s.duration || 0), 0);
        break;
      case 'mission':
        progress = this.data.goals.some(g => (g.missions || []).some(m => m.completedAt && new Date(m.completedAt).toDateString() === todayStr)) ? 1 : 0;
        break;
      case 'routine':
        progress = (this.data.routineHistory[todayStr] || []).length > 0 ? 1 : 0;
        break;
      case 'diary':
        progress = (this.data.diaryEntries.some(e => new Date(e.date).toDateString() === todayStr) || this.data.reflections.some(e => new Date(e.date).toDateString() === todayStr)) ? 1 : 0;
        break;
      case 'finance':
        progress = this.data.finance.transactions.some(t => new Date(t.date).toDateString() === todayStr) ? 1 : 0;
        break;
      default:
        progress = dm.progress || 0;
    }

    dm.progress = progress;
    const done = progress >= dm.target;

    if (done && !dm.completed) {
      dm.completed = true;
      this.data.player.coins = (this.data.player.coins || 0) + (dm.coinReward || 0);
      this.saveData();
      this.showToast(`🎯 Missão do dia concluída! +${dm.xpReward} XP, +${dm.coinReward} moedas`, 'success');
      this.addNotification('Missão do dia concluída!', dm.title);
      this.logTimelineEvent('achievement', dm.icon, `Missão do dia: ${dm.title}`, 'Concluída', new Date().toISOString());
      this.addXp(dm.xpReward);
      if (this.currentPage === 'dashboard') this.renderDashboard();
    } else {
      this.saveData();
    }
  },

  /* ═══════════════════════════════════════════════════════════
     ASSISTENTE VIVO — reações contextuais reais baseadas em dados
     (inspirado no Habitica, sem depender de nenhuma IA externa)
     ═══════════════════════════════════════════════════════════ */
  checkContextualEvents() {
    const todayStr = new Date().toDateString();
    if (!this.data.contextualEventsLog || this.data.contextualEventsLog.date !== todayStr) {
      this.data.contextualEventsLog = { date: todayStr, shownKeys: [] };
    }
    const log = this.data.contextualEventsLog;
    const p = this.data.player;
    const candidates = [];

    // 1) retorno após ausência de 3+ dias
    if (p.lastActiveDate) {
      const daysInactive = Math.round(
        (new Date(todayStr) - new Date(new Date(p.lastActiveDate).toDateString())) / 86400000
      );
      if (daysInactive >= 3) {
        candidates.push({
          key: 'returned-' + todayStr,
          title: 'Bem-vindo de volta!',
          message: `Ficou ${daysInactive} dias fora. Vamos recuperar o ritmo? Seu eu do futuro agradece essa decisão. 💪`,
        });
      }
    }

    // 2) HP baixo
    if (p.hpMax > 0 && p.hp / p.hpMax <= 0.25) {
      candidates.push({
        key: 'hp-low-' + todayStr,
        title: 'HP baixo!',
        message: `Seu HP está em ${p.hp}/${p.hpMax}. Complete tarefas, hábitos ou estude um pouco para recuperar.`,
      });
    }

    // 3) perto do recorde de sequência de login
    const ls = this.data.loginStreak;
    if (ls.best >= 3 && ls.current < ls.best && ls.best - ls.current <= 2) {
      candidates.push({
        key: 'streak-close-' + todayStr,
        title: 'Quase lá!',
        message: `Faltam apenas ${ls.best - ls.current} dia(s) para bater seu recorde de sequência (${ls.best} dias)!`,
      });
    }

    // 4) combo de tarefas concluídas hoje
    const tasksToday = this.data.tasks.filter(
      (t) => t.completedAt && new Date(t.completedAt).toDateString() === todayStr
    ).length;
    if (tasksToday >= 3) {
      candidates.push({
        key: 'combo-' + todayStr,
        title: 'Combo ativo!',
        message: `Combo de produtividade ativo — você já completou ${tasksToday} tarefas hoje. 🔥`,
      });
    }

    // 5) área sem atividade há 7+ dias (mas que já teve uso antes)
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    for (const area of this.data.areas) {
      if (!area.totalXp) continue;
      const recentTask = this.data.tasks.some((t) => t.areaId === area.id && t.completedAt && new Date(t.completedAt) >= weekAgo);
      const recentStudy = this.data.studySessions.some((s) => s.areaId === area.id && new Date(s.date) >= weekAgo);
      const recentHabit = this.data.habits.some((h) => h.areaId === area.id && h.lastCompleted && new Date(h.lastCompleted) >= weekAgo);
      if (!recentTask && !recentStudy && !recentHabit) {
        candidates.push({
          key: 'neglected-' + area.id + '-' + todayStr,
          title: 'Área esquecida',
          message: `Sua área "${area.name}" está ficando para trás — já não tem atividade há uns dias.`,
        });
        break;
      }
    }

    // 6) baixo cumprimento do Plano de Estudos nesta semana
    const spStats = this.getStudyPlanWeekStats();
    if (spStats.plannedMin >= 60 && spStats.complianceRate < 40) {
      candidates.push({
        key: 'studyplan-low-' + todayStr,
        title: 'Plano de Estudos atrasado',
        message: `Você cumpriu só ${spStats.complianceRate}% do seu Plano de Estudos esta semana. Que tal encaixar um bloco hoje?`,
      });
    }

    const chosen = candidates.find((c) => !log.shownKeys.includes(c.key));
    if (chosen) {
      log.shownKeys.push(chosen.key);
      this.addNotification(chosen.title, chosen.message);
      this.data.pendingAssistantMessage = chosen.message;
      this.updateAssistantBadge();
    }
    this.saveData();
  },

  /**
   * Eventos aleatórios ocasionais (bônus de XP, moedas ou multiplicador
   * temporário) — no máximo um por dia, com 30% de chance de acontecer.
   */
  generateRandomEvent() {
    const todayStr = new Date().toDateString();
    if (this.data.lastRandomEventDate === todayStr) return;
    this.data.lastRandomEventDate = todayStr;

    if (Math.random() > 0.3) {
      this.saveData();
      return;
    }

    const events = [
      {
        icon: '✨',
        label: 'Bônus de XP surpresa!',
        run: () => { this.addXp(30); return '+30 XP de bônus surpresa!'; },
      },
      {
        icon: '🪙',
        label: 'Moedas encontradas!',
        run: () => {
          this.data.player.coins = (this.data.player.coins || 0) + 15;
          return '+15 moedas encontradas pelo caminho!';
        },
      },
      {
        icon: '⚡',
        label: 'Multiplicador de XP ativo!',
        run: () => {
          this.data.player.xpMultiplier = 1.5;
          this.data.player.xpMultiplierExpiry = new Date(Date.now() + 60 * 60 * 1000).toISOString();
          return 'XP em dobro (1.5x) pela próxima hora!';
        },
      },
    ];

    const chosen = events[Math.floor(Math.random() * events.length)];
    const resultMessage = chosen.run();
    this.saveData();
    this.addNotification(chosen.label, resultMessage);
    this.showToast(`${chosen.icon} ${resultMessage}`, 'success');
  },

  /**
   * XP e HP lado a lado, com o mesmo estilo visual de barra —
   * XP sobe devagar e raramente diminui; HP varia com a atividade.
   */
  renderStatBarsCard() {
    const p = this.data.player;
    const xpNeeded = this.getXpForLevel(p.level);
    const xpPct = Math.min(100, Math.round((p.xp / xpNeeded) * 100));
    const hpPct = p.hpMax > 0 ? Math.min(100, Math.round((p.hp / p.hpMax) * 100)) : 0;
    const hpLow = hpPct <= 25;

    return `
      <div class="card stat-bars-card" style="margin-bottom:18px;">
        <div class="stat-bar-row">
          <div class="stat-bar-label"><span>⭐ XP — Nível ${p.level}</span><span>${p.xp}/${xpNeeded}</span></div>
          <div class="xp-bar-track"><div class="xp-bar-fill" style="width:${xpPct}%"></div></div>
        </div>
        <div class="stat-bar-row" style="margin-top:12px;">
          <div class="stat-bar-label"><span>❤️ HP</span><span>${p.hp}/${p.hpMax}</span></div>
          <div class="hp-bar-track"><div class="hp-bar-fill ${hpLow ? 'low' : ''}" style="width:${hpPct}%"></div></div>
        </div>
        ${hpLow ? '<p class="hp-low-hint">HP baixo — complete tarefas, hábitos ou estude para recuperar.</p>' : ''}
      </div>`;
  },

  renderDailyMissionCard() {
    const dm = this.data.dailyMission;
    if (!dm) return '';
    const pct = Math.min(100, Math.round((dm.progress / dm.target) * 100));

    return `
      <div class="daily-mission-card ${dm.completed ? 'completed' : ''}">
        <div class="daily-mission-top">
          <div class="daily-mission-icon">${dm.completed ? '🎉' : dm.icon}</div>
          <div style="flex:1; min-width:0;">
            <div class="daily-mission-label">Missão do Dia</div>
            <div class="daily-mission-title">${this.escapeHtml(dm.title)}</div>
          </div>
          ${!dm.completed && !dm.rerolled ? `<button class="icon-btn" id="btn-reroll-mission" aria-label="Trocar missão" title="Trocar missão (1x por dia)">🎲</button>` : ''}
        </div>
        <div class="daily-mission-desc">${this.escapeHtml(dm.desc)}</div>
        <div class="progress-track" style="margin-top:10px;"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div class="daily-mission-footer">
          <span>${dm.completed ? 'Concluída! 🏆' : `${dm.progress}/${dm.target}`}</span>
          <span>+${dm.xpReward} XP • +${dm.coinReward} 🪙</span>
        </div>
      </div>`;
  },

  /* ═══════════════════════════════════════════════════════════
     PLANO DE ESTUDOS — grade semanal de estudo por disciplina,
     independente da Rotina. Compara planejado x realizado.
     ═══════════════════════════════════════════════════════════ */
  getMinutesFromRange(start, end) {
    const [sh, sm] = (start || '00:00').split(':').map(Number);
    const [eh, em] = (end || '00:00').split(':').map(Number);
    let mins = (eh * 60 + em) - (sh * 60 + sm);
    if (mins <= 0) mins += 24 * 60;
    return mins;
  },

  getStudyPlanWeekStats() {
    const blocks = this.data.studyPlan.blocks;
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    let plannedMin = 0, doneMin = 0;
    const doneDates = new Set();
    blocks.forEach((b) => {
      const dur = this.getMinutesFromRange(b.startTime, b.endTime);
      plannedMin += dur;
      (b.completions || []).forEach((ds) => {
        const d = new Date(ds);
        if (d >= startOfWeek) { doneMin += dur; doneDates.add(ds); }
      });
    });
    const complianceRate = plannedMin > 0 ? Math.round((doneMin / plannedMin) * 100) : 0;
    return { plannedMin, doneMin, complianceRate, activeDays: doneDates.size };
  },

  renderStudyPlan() {
    const main = document.getElementById('main-content');
    const dayNames = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    const dayShort = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const todayStr = new Date().toDateString();
    const stats = this.getStudyPlanWeekStats();

    const blocksForDay = this.data.studyPlan.blocks
      .filter((b) => b.day === this.studyPlanDayFilter)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    main.innerHTML = `
      <div class="page-header-row">
        <h2 class="page-title">📘 Plano de Estudos</h2>
        <button id="btn-new-studyplan-block" class="btn btn-primary btn-sm">+ Bloco</button>
      </div>
      <p class="page-date" style="margin-bottom:14px;">Monte sua grade semanal de estudo por disciplina e acompanhe o que foi realmente cumprido.</p>

      <div class="card" style="margin-bottom:16px;">
        <div class="chart-card-title">📊 Esta semana</div>
        <div class="study-stats-grid">
          <div class="study-stat-box"><div class="study-stat-value">${Math.round(stats.plannedMin / 60 * 10) / 10}h</div><div class="study-stat-label">Planejadas</div></div>
          <div class="study-stat-box"><div class="study-stat-value">${Math.round(stats.doneMin / 60 * 10) / 10}h</div><div class="study-stat-label">Realizadas</div></div>
          <div class="study-stat-box"><div class="study-stat-value">${stats.complianceRate}%</div><div class="study-stat-label">Cumprimento</div></div>
          <div class="study-stat-box"><div class="study-stat-value">${stats.activeDays}</div><div class="study-stat-label">Dias ativos</div></div>
        </div>
        <div class="progress-track" style="margin-top:10px;"><div class="progress-fill" style="width:${Math.min(100, stats.complianceRate)}%"></div></div>
      </div>

      <div class="filter-tabs" id="studyplan-day-tabs">
        ${dayShort.map((l, i) => `<button class="filter-tab ${this.studyPlanDayFilter === i ? 'active' : ''}" data-day="${i}">${l}</button>`).join('')}
      </div>

      <h3 style="margin:14px 0 8px; font-size:14px; color:var(--text-secondary);">${dayNames[this.studyPlanDayFilter]}</h3>
      <div id="studyplan-list" class="section-list">
        ${blocksForDay.length === 0 ? this.emptyStateHtml('📘', 'Nenhum bloco de estudo neste dia') : blocksForDay.map((b) => this.renderStudyPlanBlockCard(b, todayStr)).join('')}
      </div>
    `;

    document.getElementById('btn-new-studyplan-block').addEventListener('click', () => this.openStudyPlanBlockModal(null));
    document.querySelectorAll('#studyplan-day-tabs .filter-tab').forEach((btn) => {
      btn.addEventListener('click', () => { this.studyPlanDayFilter = parseInt(btn.dataset.day, 10); this.renderStudyPlan(); });
    });
    document.querySelectorAll('[data-complete-studyplan]').forEach((btn) => {
      btn.addEventListener('click', () => this.toggleStudyPlanCompletion(btn.dataset.completeStudyplan));
    });
    document.querySelectorAll('[data-edit-studyplan]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const block = this.data.studyPlan.blocks.find((b) => b.id === btn.dataset.editStudyplan);
        if (block) this.openStudyPlanBlockModal(block);
      });
    });
    document.querySelectorAll('[data-delete-studyplan]').forEach((btn) => {
      btn.addEventListener('click', () => this.deleteStudyPlanBlock(btn.dataset.deleteStudyplan));
    });
  },

  renderStudyPlanBlockCard(b, todayStr) {
    const subject = this.data.subjects.find((s) => s.id === b.subjectId);
    const area = this.data.areas.find((a) => a.id === b.areaId);
    const doneToday = (b.completions || []).includes(todayStr);
    const dur = this.getMinutesFromRange(b.startTime, b.endTime);
    const priorityLabel = { baixa: 'Baixa', media: 'Média', alta: 'Alta' }[b.priority] || 'Média';

    return `
      <div class="goal-card">
        <div class="goal-card-top">
          <div class="goal-card-icon">${area ? area.icon : '📘'}</div>
          <div style="flex:1; min-width:0;">
            <div class="goal-card-name">${this.escapeHtml(subject ? subject.name : 'Estudo livre')}</div>
            <div class="goal-card-desc">${b.startTime} – ${b.endTime} • ${dur} min</div>
            <span class="badge badge-${b.priority}">${priorityLabel}</span>
            ${b.notes ? `<div class="goal-card-desc" style="margin-top:4px;">${this.escapeHtml(b.notes)}</div>` : ''}
          </div>
        </div>
        <div class="goal-actions">
          ${doneToday
            ? `<button class="btn btn-secondary btn-sm" disabled>✓ Concluído hoje</button>`
            : `<button class="btn btn-primary btn-sm" data-complete-studyplan="${b.id}">Concluir hoje</button>`}
          <button class="btn btn-outline btn-sm" data-edit-studyplan="${b.id}">Editar</button>
          <button class="btn btn-danger btn-sm" data-delete-studyplan="${b.id}">Excluir</button>
        </div>
      </div>`;
  },

  openStudyPlanBlockModal(existing) {
    this.editingStudyPlanBlockId = existing ? existing.id : null;
    this.openModal('studyplan-block', existing ? 'Editar Bloco' : 'Novo Bloco de Estudo', this.getStudyPlanBlockForm(existing));
    document.getElementById('btn-cancel-studyplan-block').addEventListener('click', () => {
      this.editingStudyPlanBlockId = null;
      this.closeModal();
    });
    const delBtn = document.getElementById('btn-delete-studyplan-block');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        const id = this.editingStudyPlanBlockId;
        this.editingStudyPlanBlockId = null;
        this.closeModal();
        this.deleteStudyPlanBlock(id);
      });
    }
    document.getElementById('form-studyplan-block').addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveStudyPlanBlockForm();
    });
  },

  getStudyPlanBlockForm(existing) {
    const isEdit = !!existing;
    const dayNames = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    return `
      <form id="form-studyplan-block">
        <div class="form-group">
          <label class="field-label" for="sp-subject">Disciplina</label>
          <select id="sp-subject" class="input-field">
            <option value="">Estudo livre</option>
            ${this.data.subjects.map((s) => `<option value="${s.id}" ${isEdit && existing.subjectId === s.id ? 'selected' : ''}>${this.escapeHtml(s.name)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="field-label" for="sp-area">Área</label>
          <select id="sp-area" class="input-field">
            <option value="">Sem área</option>
            ${this.getAreaOptions(isEdit ? existing.areaId : null)}
          </select>
        </div>
        <div class="form-group">
          <label class="field-label" for="sp-day">Dia da semana</label>
          <select id="sp-day" class="input-field">
            ${dayNames.map((d, i) => `<option value="${i}" ${isEdit && existing.day === i ? 'selected' : ''}>${d}</option>`).join('')}
          </select>
        </div>
        <div class="form-group" style="display:flex; gap:10px;">
          <div style="flex:1;">
            <label class="field-label" for="sp-start">Início</label>
            <input type="time" id="sp-start" class="input-field" value="${isEdit ? existing.startTime : '19:00'}" required>
          </div>
          <div style="flex:1;">
            <label class="field-label" for="sp-end">Fim</label>
            <input type="time" id="sp-end" class="input-field" value="${isEdit ? existing.endTime : '20:00'}" required>
          </div>
        </div>
        <div class="form-group">
          <label class="field-label" for="sp-priority">Prioridade</label>
          <select id="sp-priority" class="input-field">
            <option value="baixa" ${isEdit && existing.priority === 'baixa' ? 'selected' : ''}>Baixa</option>
            <option value="media" ${!isEdit || existing.priority === 'media' ? 'selected' : ''}>Média</option>
            <option value="alta" ${isEdit && existing.priority === 'alta' ? 'selected' : ''}>Alta</option>
          </select>
        </div>
        <div class="form-group">
          <label class="field-label" for="sp-notes">Objetivo da sessão</label>
          <textarea id="sp-notes" class="input-field" maxlength="140" placeholder="Ex: revisar capítulo 3 (opcional)">${isEdit ? this.escapeHtml(existing.notes || '') : ''}</textarea>
        </div>
        <div class="form-actions">
          ${isEdit ? `<button type="button" class="btn btn-danger" id="btn-delete-studyplan-block">Excluir</button>` : ''}
          <button type="button" class="btn btn-outline" id="btn-cancel-studyplan-block">Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar' : 'Criar'}</button>
        </div>
      </form>`;
  },

  saveStudyPlanBlockForm() {
    const subjectId = document.getElementById('sp-subject').value || null;
    const areaId = document.getElementById('sp-area').value || null;
    const day = parseInt(document.getElementById('sp-day').value, 10);
    const startTime = document.getElementById('sp-start').value;
    const endTime = document.getElementById('sp-end').value;
    const priority = document.getElementById('sp-priority').value;
    const notes = document.getElementById('sp-notes').value.trim();

    if (!startTime || !endTime) { this.showToast('Defina o horário do bloco.', 'error'); return; }

    if (this.editingStudyPlanBlockId) {
      const block = this.data.studyPlan.blocks.find((b) => b.id === this.editingStudyPlanBlockId);
      if (block) Object.assign(block, { subjectId, areaId, day, startTime, endTime, priority, notes });
      this.showToast('Bloco atualizado!', 'success');
    } else {
      this.data.studyPlan.blocks.push({
        id: this.generateId(), subjectId, areaId, day, startTime, endTime, priority, notes, completions: []
      });
      this.showToast('Bloco de estudo criado!', 'success');
    }
    this.editingStudyPlanBlockId = null;
    this.saveData();
    this.closeModal();
    this.playSound('complete');
    if (this.currentPage === 'studyplan') this.renderStudyPlan();
  },

  deleteStudyPlanBlock(id) {
    this.data.studyPlan.blocks = this.data.studyPlan.blocks.filter((b) => b.id !== id);
    this.saveData();
    this.showToast('Bloco removido.', 'info');
    if (this.currentPage === 'studyplan') this.renderStudyPlan();
  },

  toggleStudyPlanCompletion(blockId) {
    const block = this.data.studyPlan.blocks.find((b) => b.id === blockId);
    if (!block) return;
    const todayStr = new Date().toDateString();
    if (!block.completions) block.completions = [];
    if (block.completions.includes(todayStr)) return;

    const duration = this.getMinutesFromRange(block.startTime, block.endTime);
    block.completions.push(todayStr);

    let subject = null;
    if (block.subjectId) {
      subject = this.data.subjects.find((s) => s.id === block.subjectId);
      if (subject) subject.studyHours = (subject.studyHours || 0) + duration / 60;
    }

    this.data.studySessions.unshift({
      id: this.generateId(), areaId: block.areaId || null, subjectId: block.subjectId || null,
      date: new Date().toISOString(), startTime: block.startTime, endTime: block.endTime,
      duration, notes: 'Plano de Estudos'
    });
    if (this.data.studySessions.length > 3000) this.data.studySessions.length = 3000;

    const xp = Math.max(5, Math.round(duration * 3));
    this.addXp(xp, block.areaId || null);
    this.recoverHp(Math.min(8, Math.round(duration / 12)));
    this.playSound('complete');
    const label = subject ? `Plano de Estudos: ${subject.name}` : 'Plano de Estudos';
    this.logTimelineEvent('study', '📘', label, `${duration} min`, new Date().toISOString());
    this.checkDailyMissionProgress();
    this.saveData();
    this.showToast(`Sessão cumprida! +${xp} XP`, 'xp');
    if (this.currentPage === 'studyplan') this.renderStudyPlan();
  },

  /* ═══════════════════════════════════════════════════════════
     PLANEJAMENTO — Ano → Temporada (90d) → Mês → Semana → Dia → Sessão
     ═══════════════════════════════════════════════════════════ */
  rebuildChecklist(existingItems, textareaValue) {
    const lines = (textareaValue || '').split('\n').map((l) => l.trim()).filter(Boolean);
    return lines.map((text) => {
      const prev = (existingItems || []).find((i) => i.text === text);
      return prev ? prev : { id: this.generateId(), text, done: false };
    });
  },

  checklistToText(items) {
    return (items || []).map((i) => i.text).join('\n');
  },

  getPlanningContext() {
    const v = this.planningView;
    const year = v.yearId ? this.data.planning.years.find((y) => y.id === v.yearId) : null;
    const season = year && v.seasonId ? (year.seasons || []).find((s) => s.id === v.seasonId) : null;
    const month = season && v.monthId ? (season.months || []).find((m) => m.id === v.monthId) : null;
    const week = month && v.weekId ? (month.weeks || []).find((w) => w.id === v.weekId) : null;
    const day = week && v.dayId ? (week.days || []).find((d) => d.id === v.dayId) : null;
    return { year, season, month, week, day };
  },

  collectPlanningDays(node) {
    let days = [];
    if (!node) return days;
    if (node.days) days = days.concat(node.days);
    ['seasons', 'months', 'weeks'].forEach((key) => {
      if (node[key]) node[key].forEach((child) => { days = days.concat(this.collectPlanningDays(child)); });
    });
    return days;
  },

  computePlanningStats(days) {
    let xp = 0, plannedHours = 0, actualHours = 0, missionsTotal = 0, missionsDone = 0;
    days.forEach((day) => {
      plannedHours += (day.plannedHours || 0);
      actualHours += (day.actualHours || 0);
      ['criticalMissions', 'normalMissions', 'extraMissions'].forEach((k) => {
        (day[k] || []).forEach((m) => {
          missionsTotal += 1;
          if (m.status === 'completed') { missionsDone += 1; xp += (m.xp || 0); }
        });
      });
      (day.sessions || []).forEach((s) => {
        if (s.completed) { xp += (s.xp || 0); actualHours += (s.duration || 0) / 60; }
      });
    });
    return { xp, plannedHours: Math.round(plannedHours * 10) / 10, actualHours: Math.round(actualHours * 10) / 10, missionsTotal, missionsDone, pct: missionsTotal ? Math.round((missionsDone / missionsTotal) * 100) : 0 };
  },

  navigatePlanning(level, ids) {
    this.planningView = Object.assign({}, this.planningView, { level }, ids || {});
    this.renderPlanning();
  },

  renderPlanningBreadcrumb(ctx) {
    const items = [{ label: '🗓️ Planejamento', level: 'years' }];
    if (ctx.year) items.push({ label: ctx.year.name, level: 'year' });
    if (ctx.season) items.push({ label: ctx.season.name, level: 'season' });
    if (ctx.month) items.push({ label: ctx.month.monthKey, level: 'month' });
    if (ctx.week) items.push({ label: `Semana ${this.formatDate(ctx.week.weekStart)}`, level: 'week' });
    if (ctx.day) items.push({ label: this.formatDate(ctx.day.date), level: 'day' });

    return `<div class="planning-breadcrumb">${items.map((it, idx) => `<button class="planning-crumb-btn ${idx === items.length - 1 ? 'active' : ''}" data-crumb-level="${it.level}">${this.escapeHtml(it.label)}</button>`).join('<span class="planning-crumb-sep">›</span>')}</div>`;
  },

  attachPlanningBreadcrumbListeners() {
    document.querySelectorAll('.planning-crumb-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.planningView.level = btn.dataset.crumbLevel;
        this.renderPlanning();
      });
    });
  },

  renderPlanning() {
    const level = this.planningView.level;
    if (level === 'year') return this.renderPlanningYearDetail();
    if (level === 'season') return this.renderPlanningSeasonDetail();
    if (level === 'month') return this.renderPlanningMonthDetail();
    if (level === 'week') return this.renderPlanningWeekDetail();
    if (level === 'day') return this.renderPlanningDayDetail();
    return this.renderPlanningYears();
  },

  /* ---------- NÍVEL: ANOS ---------- */
  renderPlanningYears() {
    const main = document.getElementById('main-content');
    const years = this.data.planning.years;

    main.innerHTML = `
      <div class="page-header-row">
        <h2 class="page-title">🗓️ Planejamento</h2>
        <button id="btn-new-planning-year" class="btn btn-primary btn-sm">+ Novo Ano</button>
      </div>
      <p class="page-date" style="margin-bottom:14px;">Conecte sua visão de longo prazo às sessões do dia a dia: Ano → Temporada → Mês → Semana → Dia → Sessão de Foco.</p>
      <div id="planning-years-list" class="section-list">
        ${years.length === 0 ? this.emptyStateHtml('🗓️', 'Nenhum ano de planejamento criado ainda') : years.map((y) => {
          const stats = this.computePlanningStats(this.collectPlanningDays(y));
          return `
            <div class="goal-card" data-open-year="${y.id}" style="cursor:pointer;">
              <div class="goal-card-top">
                <div class="goal-card-icon">🗓️</div>
                <div style="flex:1; min-width:0;">
                  <div class="goal-card-name">${this.escapeHtml(y.name)}</div>
                  ${y.theme ? `<div class="goal-card-desc">${this.escapeHtml(y.theme)}</div>` : ''}
                </div>
              </div>
              <div class="skill-node-meta" style="margin-top:8px;">🧩 ${stats.missionsDone}/${stats.missionsTotal} missões • ✦ ${stats.xp} XP • ⏱️ ${stats.actualHours}h/${stats.plannedHours}h</div>
              <div class="progress-track"><div class="progress-fill" style="width:${stats.pct}%"></div></div>
            </div>`;
        }).join('')}
      </div>
    `;

    document.getElementById('btn-new-planning-year').addEventListener('click', () => this.openPlanningYearModal(null));
    document.querySelectorAll('[data-open-year]').forEach((el) => {
      el.addEventListener('click', () => this.navigatePlanning('year', { yearId: el.dataset.openYear }));
    });
  },

  openPlanningYearModal(existing) {
    this.planningEditing = existing ? existing.id : null;
    const isEdit = !!existing;
    this.openModal('planning-year', isEdit ? 'Editar Ano' : 'Novo Ano', `
      <form id="form-planning-year">
        <div class="form-group"><label class="field-label" for="py-name">Nome do ano</label>
          <input type="text" id="py-name" class="input-field" placeholder="Ex: Ano da Construção" maxlength="60" required value="${isEdit ? this.escapeHtml(existing.name) : ''}"></div>
        <div class="form-group"><label class="field-label" for="py-theme">Tema principal</label>
          <input type="text" id="py-theme" class="input-field" placeholder="Ex: Consistência e fundamentos" maxlength="100" value="${isEdit ? this.escapeHtml(existing.theme || '') : ''}"></div>
        <div class="form-group"><label class="field-label" for="py-objectives">Objetivos anuais (um por linha)</label>
          <textarea id="py-objectives" class="input-field" rows="4">${isEdit ? this.escapeHtml(this.checklistToText(existing.objectives)) : ''}</textarea></div>
        <div class="form-group"><label class="field-label">Áreas prioritárias</label>
          <div class="checkbox-chip-row">${this.data.areas.map((a) => `<label class="chip-checkbox"><input type="checkbox" value="${a.id}" ${isEdit && (existing.priorityAreas || []).includes(a.id) ? 'checked' : ''}> ${a.icon} ${this.escapeHtml(a.name)}</label>`).join('')}</div></div>
        <div class="form-actions">
          ${isEdit ? `<button type="button" class="btn btn-danger" id="btn-delete-planning-year">Excluir</button>` : ''}
          <button type="button" class="btn btn-outline" id="btn-cancel-planning-year">Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar' : 'Criar'}</button>
        </div>
      </form>
    `);
    document.getElementById('btn-cancel-planning-year').addEventListener('click', () => { this.planningEditing = null; this.closeModal(); });
    const delBtn = document.getElementById('btn-delete-planning-year');
    if (delBtn) delBtn.addEventListener('click', () => { const id = this.planningEditing; this.planningEditing = null; this.closeModal(); this.deletePlanningYear(id); });
    document.getElementById('form-planning-year').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('py-name').value.trim();
      const theme = document.getElementById('py-theme').value.trim();
      const objectives = this.rebuildChecklist(isEdit ? existing.objectives : [], document.getElementById('py-objectives').value);
      const priorityAreas = Array.from(document.querySelectorAll('.checkbox-chip-row input:checked')).map((c) => c.value);
      if (!name) { this.showToast('Digite um nome para o ano.', 'error'); return; }
      if (isEdit) {
        Object.assign(existing, { name, theme, objectives, priorityAreas });
        this.showToast('Ano atualizado!', 'success');
      } else {
        this.data.planning.years.push({ id: this.generateId(), name, theme, objectives, priorityAreas, createdAt: new Date().toISOString(), seasons: [] });
        this.showToast('Ano criado!', 'success');
      }
      this.planningEditing = null;
      this.saveData();
      this.closeModal();
      this.renderPlanning();
    });
  },

  deletePlanningYear(yearId) {
    if (!window.confirm('Excluir este ano e tudo dentro dele (temporadas, meses, semanas, dias)? Esta ação não pode ser desfeita.')) return;
    this.data.planning.years = this.data.planning.years.filter((y) => y.id !== yearId);
    this.saveData();
    this.showToast('Ano removido.', 'info');
    this.navigatePlanning('years', {});
  },

  /* ---------- NÍVEL: ANO (detalhe) ---------- */
  renderPlanningYearDetail() {
    const { year } = this.getPlanningContext();
    if (!year) { this.navigatePlanning('years', {}); return; }
    const main = document.getElementById('main-content');
    const stats = this.computePlanningStats(this.collectPlanningDays(year));
    const seasons = year.seasons || [];

    main.innerHTML = `
      ${this.renderPlanningBreadcrumb({ year })}
      <div class="card" style="margin:14px 0;">
        <div class="goal-card-top">
          <div style="flex:1;">
            <div class="goal-card-name" style="font-size:18px;">${this.escapeHtml(year.name)}</div>
            ${year.theme ? `<div class="goal-card-desc">${this.escapeHtml(year.theme)}</div>` : ''}
          </div>
          <div class="item-actions">
            <button class="item-delete-btn" id="btn-edit-planning-year" aria-label="Editar">✏️</button>
          </div>
        </div>
        <div class="skill-node-meta" style="margin-top:8px;">🧩 ${stats.missionsDone}/${stats.missionsTotal} missões • ✦ ${stats.xp} XP acumulado • ⏱️ ${stats.actualHours}h/${stats.plannedHours}h</div>
        <div class="progress-track"><div class="progress-fill" style="width:${stats.pct}%"></div></div>
        ${(year.priorityAreas || []).length ? `<div class="checkbox-chip-row" style="margin-top:10px;">${year.priorityAreas.map((aid) => { const a = this.data.areas.find((x) => x.id === aid); return a ? `<span class="badge badge-media">${a.icon} ${this.escapeHtml(a.name)}</span>` : ''; }).join('')}</div>` : ''}
        ${(year.objectives || []).length ? `<div class="goal-missions-list" style="margin-top:10px;">${year.objectives.map((o) => `
          <div class="goal-mission-mini ${o.done ? 'done' : ''}">
            <button class="task-checkbox ${o.done ? 'checked' : ''}" data-toggle-year-obj="${o.id}">${o.done ? '✓' : ''}</button>
            <span>${this.escapeHtml(o.text)}</span>
          </div>`).join('')}</div>` : ''}
      </div>

      <div class="page-header-row">
        <h3 class="page-title" style="font-size:16px;">Temporadas (ciclos de 90 dias)</h3>
        <button id="btn-new-planning-season" class="btn btn-primary btn-sm">+ Temporada</button>
      </div>
      <div class="section-list">
        ${seasons.length === 0 ? this.emptyStateHtml('🎯', 'Nenhuma temporada criada ainda') : seasons.map((s) => {
          const sStats = this.computePlanningStats(this.collectPlanningDays(s));
          return `
            <div class="goal-card" data-open-season="${s.id}" style="cursor:pointer;">
              <div class="goal-card-name">${this.escapeHtml(s.name)}</div>
              <div class="goal-card-desc">${s.startDate ? this.formatDate(s.startDate) : '?'} — ${s.endDate ? this.formatDate(s.endDate) : '?'}</div>
              ${s.mainMission ? `<div class="goal-card-desc">🎯 ${this.escapeHtml(s.mainMission)}</div>` : ''}
              <div class="skill-node-meta" style="margin-top:6px;">✦ ${sStats.xp}/${s.xpGoal || 0} XP • ⏱️ ${sStats.actualHours}h/${s.studyHoursGoal || 0}h</div>
              <div class="progress-track"><div class="progress-fill" style="width:${sStats.pct}%"></div></div>
            </div>`;
        }).join('')}
      </div>
    `;

    this.attachPlanningBreadcrumbListeners();
    document.getElementById('btn-edit-planning-year').addEventListener('click', () => this.openPlanningYearModal(year));
    document.getElementById('btn-new-planning-season').addEventListener('click', () => this.openPlanningSeasonModal(year, null));
    document.querySelectorAll('[data-toggle-year-obj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const it = year.objectives.find((o) => o.id === btn.dataset.toggleYearObj);
        if (it) it.done = !it.done;
        this.saveData();
        this.renderPlanningYearDetail();
      });
    });
    document.querySelectorAll('[data-open-season]').forEach((el) => {
      el.addEventListener('click', () => this.navigatePlanning('season', { yearId: year.id, seasonId: el.dataset.openSeason }));
    });
  },

  openPlanningSeasonModal(year, existing) {
    this.planningEditing = existing ? existing.id : null;
    const isEdit = !!existing;
    this.openModal('planning-season', isEdit ? 'Editar Temporada' : 'Nova Temporada', `
      <form id="form-planning-season">
        <div class="form-group"><label class="field-label" for="ps-name">Nome da temporada</label>
          <input type="text" id="ps-name" class="input-field" placeholder="Ex: Temporada 5" maxlength="60" required value="${isEdit ? this.escapeHtml(existing.name) : ''}"></div>
        <div class="form-group" style="display:flex; gap:10px;">
          <div style="flex:1;"><label class="field-label" for="ps-start">Início</label><input type="date" id="ps-start" class="input-field" value="${isEdit ? existing.startDate || '' : ''}" required></div>
          <div style="flex:1;"><label class="field-label" for="ps-end">Término</label><input type="date" id="ps-end" class="input-field" value="${isEdit ? existing.endDate || '' : ''}" required></div>
        </div>
        <div class="form-group"><label class="field-label" for="ps-main">Missão principal</label>
          <input type="text" id="ps-main" class="input-field" placeholder="Ex: Aprender Desenvolvimento Backend" maxlength="100" value="${isEdit ? this.escapeHtml(existing.mainMission || '') : ''}"></div>
        <div class="form-group"><label class="field-label" for="ps-secondary">Missões secundárias (uma por linha)</label>
          <textarea id="ps-secondary" class="input-field" rows="3">${isEdit ? this.escapeHtml(this.checklistToText(existing.secondaryMissions)) : ''}</textarea></div>
        <div class="form-group"><label class="field-label">Áreas prioritárias</label>
          <div class="checkbox-chip-row">${this.data.areas.map((a) => `<label class="chip-checkbox"><input type="checkbox" value="${a.id}" ${isEdit && (existing.priorityAreas || []).includes(a.id) ? 'checked' : ''}> ${a.icon} ${this.escapeHtml(a.name)}</label>`).join('')}</div></div>
        <div class="form-group" style="display:flex; gap:10px;">
          <div style="flex:1;"><label class="field-label" for="ps-xpgoal">Objetivo de XP</label><input type="number" id="ps-xpgoal" class="input-field" min="0" value="${isEdit ? existing.xpGoal || 0 : 500}"></div>
          <div style="flex:1;"><label class="field-label" for="ps-hoursgoal">Objetivo de horas de estudo</label><input type="number" id="ps-hoursgoal" class="input-field" min="0" value="${isEdit ? existing.studyHoursGoal || 0 : 40}"></div>
        </div>
        <div class="form-actions">
          ${isEdit ? `<button type="button" class="btn btn-danger" id="btn-delete-planning-season">Excluir</button>` : ''}
          <button type="button" class="btn btn-outline" id="btn-cancel-planning-season">Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar' : 'Criar'}</button>
        </div>
      </form>
    `);
    document.getElementById('btn-cancel-planning-season').addEventListener('click', () => { this.planningEditing = null; this.closeModal(); });
    const delBtn = document.getElementById('btn-delete-planning-season');
    if (delBtn) delBtn.addEventListener('click', () => { const id = this.planningEditing; this.planningEditing = null; this.closeModal(); this.deletePlanningSeason(year, id); });
    document.getElementById('form-planning-season').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('ps-name').value.trim();
      const startDate = document.getElementById('ps-start').value;
      const endDate = document.getElementById('ps-end').value;
      const mainMission = document.getElementById('ps-main').value.trim();
      const secondaryMissions = this.rebuildChecklist(isEdit ? existing.secondaryMissions : [], document.getElementById('ps-secondary').value);
      const priorityAreas = Array.from(document.querySelectorAll('.checkbox-chip-row input:checked')).map((c) => c.value);
      const xpGoal = parseInt(document.getElementById('ps-xpgoal').value, 10) || 0;
      const studyHoursGoal = parseInt(document.getElementById('ps-hoursgoal').value, 10) || 0;
      if (!name) { this.showToast('Digite um nome para a temporada.', 'error'); return; }
      if (isEdit) {
        Object.assign(existing, { name, startDate, endDate, mainMission, secondaryMissions, priorityAreas, xpGoal, studyHoursGoal });
        this.showToast('Temporada atualizada!', 'success');
      } else {
        if (!year.seasons) year.seasons = [];
        year.seasons.push({ id: this.generateId(), name, startDate, endDate, mainMission, secondaryMissions, priorityAreas, xpGoal, studyHoursGoal, months: [] });
        this.showToast('Temporada criada!', 'success');
      }
      this.planningEditing = null;
      this.saveData();
      this.closeModal();
      this.renderPlanning();
    });
  },

  deletePlanningSeason(year, seasonId) {
    if (!window.confirm('Excluir esta temporada e tudo dentro dela?')) return;
    year.seasons = (year.seasons || []).filter((s) => s.id !== seasonId);
    this.saveData();
    this.showToast('Temporada removida.', 'info');
    this.navigatePlanning('year', { yearId: year.id });
  },

  /* ---------- NÍVEL: TEMPORADA (detalhe) ---------- */
  renderPlanningSeasonDetail() {
    const { year, season } = this.getPlanningContext();
    if (!year || !season) { this.navigatePlanning('years', {}); return; }
    const main = document.getElementById('main-content');
    const stats = this.computePlanningStats(this.collectPlanningDays(season));
    const months = season.months || [];

    main.innerHTML = `
      ${this.renderPlanningBreadcrumb({ year, season })}
      <div class="card" style="margin:14px 0;">
        <div class="goal-card-top">
          <div style="flex:1;">
            <div class="goal-card-name" style="font-size:18px;">${this.escapeHtml(season.name)}</div>
            <div class="goal-card-desc">${season.startDate ? this.formatDate(season.startDate) : '?'} — ${season.endDate ? this.formatDate(season.endDate) : '?'}</div>
            ${season.mainMission ? `<div class="goal-card-desc">🎯 ${this.escapeHtml(season.mainMission)}</div>` : ''}
          </div>
          <div class="item-actions"><button class="item-delete-btn" id="btn-edit-planning-season" aria-label="Editar">✏️</button></div>
        </div>
        <div class="skill-node-meta" style="margin-top:8px;">✦ ${stats.xp}/${season.xpGoal || 0} XP • ⏱️ ${stats.actualHours}h/${season.studyHoursGoal || 0}h • 🧩 ${stats.missionsDone}/${stats.missionsTotal}</div>
        <div class="progress-track"><div class="progress-fill" style="width:${stats.pct}%"></div></div>
        ${(season.secondaryMissions || []).length ? `<div class="goal-missions-list" style="margin-top:10px;">${season.secondaryMissions.map((o) => `
          <div class="goal-mission-mini ${o.done ? 'done' : ''}"><button class="task-checkbox ${o.done ? 'checked' : ''}" data-toggle-season-mission="${o.id}">${o.done ? '✓' : ''}</button><span>${this.escapeHtml(o.text)}</span></div>`).join('')}</div>` : ''}
      </div>

      <div class="page-header-row">
        <h3 class="page-title" style="font-size:16px;">Meses</h3>
        <button id="btn-new-planning-month" class="btn btn-primary btn-sm">+ Mês</button>
      </div>
      <div class="section-list">
        ${months.length === 0 ? this.emptyStateHtml('📆', 'Nenhum mês planejado ainda') : months.map((m) => {
          const mStats = this.computePlanningStats(this.collectPlanningDays(m));
          return `
            <div class="goal-card" data-open-month="${m.id}" style="cursor:pointer;">
              <div class="goal-card-name">${this.escapeHtml(m.monthKey)}</div>
              <div class="skill-node-meta" style="margin-top:6px;">⏱️ ${mStats.actualHours}h/${m.plannedStudyHours || 0}h • 🧩 ${mStats.missionsDone}/${mStats.missionsTotal}</div>
              <div class="progress-track"><div class="progress-fill" style="width:${mStats.pct}%"></div></div>
            </div>`;
        }).join('')}
      </div>
    `;

    this.attachPlanningBreadcrumbListeners();
    document.getElementById('btn-edit-planning-season').addEventListener('click', () => this.openPlanningSeasonModal(year, season));
    document.getElementById('btn-new-planning-month').addEventListener('click', () => this.openPlanningMonthModal(season, null));
    document.querySelectorAll('[data-toggle-season-mission]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const it = season.secondaryMissions.find((o) => o.id === btn.dataset.toggleSeasonMission);
        if (it) it.done = !it.done;
        this.saveData();
        this.renderPlanningSeasonDetail();
      });
    });
    document.querySelectorAll('[data-open-month]').forEach((el) => {
      el.addEventListener('click', () => this.navigatePlanning('month', { yearId: year.id, seasonId: season.id, monthId: el.dataset.openMonth }));
    });
  },

  openPlanningMonthModal(season, existing) {
    this.planningEditing = existing ? existing.id : null;
    const isEdit = !!existing;
    this.openModal('planning-month', isEdit ? 'Editar Mês' : 'Novo Mês', `
      <form id="form-planning-month">
        <div class="form-group"><label class="field-label" for="pm-key">Mês</label>
          <input type="month" id="pm-key" class="input-field" required value="${isEdit ? existing.monthKey : new Date().toISOString().slice(0, 7)}"></div>
        <div class="form-group"><label class="field-label" for="pm-goals">Metas do mês (uma por linha)</label>
          <textarea id="pm-goals" class="input-field" rows="3">${isEdit ? this.escapeHtml(this.checklistToText(existing.goals)) : ''}</textarea></div>
        <div class="form-group" style="display:flex; gap:10px;">
          <div style="flex:1;"><label class="field-label" for="pm-hours">Horas previstas de estudo</label><input type="number" id="pm-hours" class="input-field" min="0" value="${isEdit ? existing.plannedStudyHours || 0 : 20}"></div>
          <div style="flex:1;"><label class="field-label" for="pm-financial">Objetivo financeiro (R$)</label><input type="number" id="pm-financial" class="input-field" min="0" value="${isEdit ? existing.financialGoal || 0 : 0}"></div>
        </div>
        <div class="form-group"><label class="field-label" for="pm-habits">Objetivos de hábitos (um por linha)</label>
          <textarea id="pm-habits" class="input-field" rows="3">${isEdit ? this.escapeHtml(this.checklistToText(existing.habitGoals)) : ''}</textarea></div>
        <div class="form-group"><label class="field-label" for="pm-review">Revisão mensal</label>
          <textarea id="pm-review" class="input-field" rows="3" placeholder="Comparação entre planejado e realizado...">${isEdit ? this.escapeHtml(existing.review || '') : ''}</textarea></div>
        <div class="form-actions">
          ${isEdit ? `<button type="button" class="btn btn-danger" id="btn-delete-planning-month">Excluir</button>` : ''}
          <button type="button" class="btn btn-outline" id="btn-cancel-planning-month">Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar' : 'Criar'}</button>
        </div>
      </form>
    `);
    document.getElementById('btn-cancel-planning-month').addEventListener('click', () => { this.planningEditing = null; this.closeModal(); });
    const delBtn = document.getElementById('btn-delete-planning-month');
    if (delBtn) delBtn.addEventListener('click', () => { const id = this.planningEditing; this.planningEditing = null; this.closeModal(); this.deletePlanningMonth(season, id); });
    document.getElementById('form-planning-month').addEventListener('submit', (e) => {
      e.preventDefault();
      const monthKey = document.getElementById('pm-key').value;
      const goals = this.rebuildChecklist(isEdit ? existing.goals : [], document.getElementById('pm-goals').value);
      const plannedStudyHours = parseInt(document.getElementById('pm-hours').value, 10) || 0;
      const financialGoal = parseInt(document.getElementById('pm-financial').value, 10) || 0;
      const habitGoals = this.rebuildChecklist(isEdit ? existing.habitGoals : [], document.getElementById('pm-habits').value);
      const review = document.getElementById('pm-review').value.trim();
      if (!monthKey) { this.showToast('Selecione o mês.', 'error'); return; }
      if (isEdit) {
        Object.assign(existing, { monthKey, goals, plannedStudyHours, financialGoal, habitGoals, review });
        this.showToast('Mês atualizado!', 'success');
      } else {
        if (!season.months) season.months = [];
        season.months.push({ id: this.generateId(), monthKey, goals, plannedStudyHours, financialGoal, habitGoals, review, weeks: [] });
        this.showToast('Mês criado!', 'success');
      }
      this.planningEditing = null;
      this.saveData();
      this.closeModal();
      this.renderPlanning();
    });
  },

  deletePlanningMonth(season, monthId) {
    if (!window.confirm('Excluir este mês e tudo dentro dele?')) return;
    season.months = (season.months || []).filter((m) => m.id !== monthId);
    this.saveData();
    this.showToast('Mês removido.', 'info');
    this.navigatePlanning('season', { seasonId: season.id });
  },

  /* ---------- NÍVEL: MÊS (detalhe) ---------- */
  renderPlanningMonthDetail() {
    const { year, season, month } = this.getPlanningContext();
    if (!year || !season || !month) { this.navigatePlanning('years', {}); return; }
    const main = document.getElementById('main-content');
    const stats = this.computePlanningStats(this.collectPlanningDays(month));
    const weeks = month.weeks || [];

    main.innerHTML = `
      ${this.renderPlanningBreadcrumb({ year, season, month })}
      <div class="card" style="margin:14px 0;">
        <div class="goal-card-top">
          <div style="flex:1;"><div class="goal-card-name" style="font-size:18px;">📆 ${this.escapeHtml(month.monthKey)}</div></div>
          <div class="item-actions"><button class="item-delete-btn" id="btn-edit-planning-month" aria-label="Editar">✏️</button></div>
        </div>
        <div class="skill-node-meta" style="margin-top:8px;">⏱️ ${stats.actualHours}h/${month.plannedStudyHours || 0}h • 💰 meta R$ ${month.financialGoal || 0} • 🧩 ${stats.missionsDone}/${stats.missionsTotal}</div>
        <div class="progress-track"><div class="progress-fill" style="width:${stats.pct}%"></div></div>
        ${(month.goals || []).length ? `<div class="goal-missions-list" style="margin-top:10px;">${month.goals.map((o) => `<div class="goal-mission-mini ${o.done ? 'done' : ''}"><button class="task-checkbox ${o.done ? 'checked' : ''}" data-toggle-month-goal="${o.id}">${o.done ? '✓' : ''}</button><span>${this.escapeHtml(o.text)}</span></div>`).join('')}</div>` : ''}
        ${(month.habitGoals || []).length ? `<div class="goal-missions-list" style="margin-top:6px;">${month.habitGoals.map((o) => `<div class="goal-mission-mini ${o.done ? 'done' : ''}"><button class="task-checkbox ${o.done ? 'checked' : ''}" data-toggle-month-habit="${o.id}">${o.done ? '✓' : ''}</button><span>🔥 ${this.escapeHtml(o.text)}</span></div>`).join('')}</div>` : ''}
        ${month.review ? `<div class="goal-card-desc" style="margin-top:10px;">📝 ${this.escapeHtml(month.review)}</div>` : ''}
      </div>

      <div class="page-header-row">
        <h3 class="page-title" style="font-size:16px;">Semanas</h3>
        <button id="btn-new-planning-week" class="btn btn-primary btn-sm">+ Semana</button>
      </div>
      <div class="section-list">
        ${weeks.length === 0 ? this.emptyStateHtml('📅', 'Nenhuma semana planejada ainda') : weeks.map((w) => {
          const wStats = this.computePlanningStats(this.collectPlanningDays(w));
          return `
            <div class="goal-card" data-open-week="${w.id}" style="cursor:pointer;">
              <div class="goal-card-name">Semana de ${this.formatDate(w.weekStart)}</div>
              <div class="skill-node-meta" style="margin-top:6px;">⏱️ ${wStats.actualHours}h/${w.plannedHours || 0}h • 🧩 ${wStats.missionsDone}/${wStats.missionsTotal}</div>
              <div class="progress-track"><div class="progress-fill" style="width:${wStats.pct}%"></div></div>
            </div>`;
        }).join('')}
      </div>
    `;

    this.attachPlanningBreadcrumbListeners();
    document.getElementById('btn-edit-planning-month').addEventListener('click', () => this.openPlanningMonthModal(season, month));
    document.getElementById('btn-new-planning-week').addEventListener('click', () => this.openPlanningWeekModal(month, null));
    document.querySelectorAll('[data-toggle-month-goal]').forEach((btn) => {
      btn.addEventListener('click', () => { const it = month.goals.find((o) => o.id === btn.dataset.toggleMonthGoal); if (it) it.done = !it.done; this.saveData(); this.renderPlanningMonthDetail(); });
    });
    document.querySelectorAll('[data-toggle-month-habit]').forEach((btn) => {
      btn.addEventListener('click', () => { const it = month.habitGoals.find((o) => o.id === btn.dataset.toggleMonthHabit); if (it) it.done = !it.done; this.saveData(); this.renderPlanningMonthDetail(); });
    });
    document.querySelectorAll('[data-open-week]').forEach((el) => {
      el.addEventListener('click', () => this.navigatePlanning('week', { yearId: year.id, seasonId: season.id, monthId: month.id, weekId: el.dataset.openWeek }));
    });
  },

  openPlanningWeekModal(month, existing) {
    this.planningEditing = existing ? existing.id : null;
    const isEdit = !!existing;
    this.openModal('planning-week', isEdit ? 'Editar Semana' : 'Nova Semana', `
      <form id="form-planning-week">
        <div class="form-group"><label class="field-label" for="pw-start">Início da semana</label>
          <input type="date" id="pw-start" class="input-field" required value="${isEdit ? existing.weekStart : ''}"></div>
        <div class="form-group"><label class="field-label" for="pw-big">Grandes objetivos da semana (um por linha)</label>
          <textarea id="pw-big" class="input-field" rows="3" placeholder="Ex: Finalizar módulo de HTML">${isEdit ? this.escapeHtml(this.checklistToText(existing.bigGoals)) : ''}</textarea></div>
        <div class="form-group"><label class="field-label" for="pw-tasks">Tarefas secundárias (uma por linha)</label>
          <textarea id="pw-tasks" class="input-field" rows="3">${isEdit ? this.escapeHtml(this.checklistToText(existing.secondaryTasks)) : ''}</textarea></div>
        <div class="form-group"><label class="field-label" for="pw-events">Eventos importantes (um por linha)</label>
          <textarea id="pw-events" class="input-field" rows="2">${isEdit ? this.escapeHtml(this.checklistToText(existing.events)) : ''}</textarea></div>
        <div class="form-group"><label class="field-label" for="pw-hours">Horas previstas</label>
          <input type="number" id="pw-hours" class="input-field" min="0" value="${isEdit ? existing.plannedHours || 0 : 8}"></div>
        <div class="form-actions">
          ${isEdit ? `<button type="button" class="btn btn-danger" id="btn-delete-planning-week">Excluir</button>` : ''}
          <button type="button" class="btn btn-outline" id="btn-cancel-planning-week">Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar' : 'Criar'}</button>
        </div>
      </form>
    `);
    document.getElementById('btn-cancel-planning-week').addEventListener('click', () => { this.planningEditing = null; this.closeModal(); });
    const delBtn = document.getElementById('btn-delete-planning-week');
    if (delBtn) delBtn.addEventListener('click', () => { const id = this.planningEditing; this.planningEditing = null; this.closeModal(); this.deletePlanningWeek(month, id); });
    document.getElementById('form-planning-week').addEventListener('submit', (e) => {
      e.preventDefault();
      const weekStart = document.getElementById('pw-start').value;
      const bigGoals = this.rebuildChecklist(isEdit ? existing.bigGoals : [], document.getElementById('pw-big').value);
      const secondaryTasks = this.rebuildChecklist(isEdit ? existing.secondaryTasks : [], document.getElementById('pw-tasks').value);
      const events = this.rebuildChecklist(isEdit ? existing.events : [], document.getElementById('pw-events').value);
      const plannedHours = parseInt(document.getElementById('pw-hours').value, 10) || 0;
      if (!weekStart) { this.showToast('Selecione a data de início.', 'error'); return; }
      if (isEdit) {
        Object.assign(existing, { weekStart, bigGoals, secondaryTasks, events, plannedHours });
        this.showToast('Semana atualizada!', 'success');
      } else {
        if (!month.weeks) month.weeks = [];
        month.weeks.push({ id: this.generateId(), weekStart, bigGoals, secondaryTasks, events, plannedHours, days: [] });
        this.showToast('Semana criada!', 'success');
      }
      this.planningEditing = null;
      this.saveData();
      this.closeModal();
      this.renderPlanning();
    });
  },

  deletePlanningWeek(month, weekId) {
    if (!window.confirm('Excluir esta semana e tudo dentro dela?')) return;
    month.weeks = (month.weeks || []).filter((w) => w.id !== weekId);
    this.saveData();
    this.showToast('Semana removida.', 'info');
    this.navigatePlanning('month', { monthId: month.id });
  },

  /* ---------- NÍVEL: SEMANA (detalhe) ---------- */
  renderPlanningWeekDetail() {
    const { year, season, month, week } = this.getPlanningContext();
    if (!year || !season || !month || !week) { this.navigatePlanning('years', {}); return; }
    const main = document.getElementById('main-content');
    const stats = this.computePlanningStats(this.collectPlanningDays(week));
    const days = week.days || [];

    main.innerHTML = `
      ${this.renderPlanningBreadcrumb({ year, season, month, week })}
      <div class="card" style="margin:14px 0;">
        <div class="goal-card-top">
          <div style="flex:1;"><div class="goal-card-name" style="font-size:18px;">Semana de ${this.formatDate(week.weekStart)}</div></div>
          <div class="item-actions"><button class="item-delete-btn" id="btn-edit-planning-week" aria-label="Editar">✏️</button></div>
        </div>
        <div class="skill-node-meta" style="margin-top:8px;">⏱️ ${stats.actualHours}h/${week.plannedHours || 0}h • 🧩 ${stats.missionsDone}/${stats.missionsTotal}</div>
        <div class="progress-track"><div class="progress-fill" style="width:${stats.pct}%"></div></div>
        ${(week.bigGoals || []).length ? `<div class="goal-missions-list" style="margin-top:10px;">${week.bigGoals.map((o) => `<div class="goal-mission-mini ${o.done ? 'done' : ''}"><button class="task-checkbox ${o.done ? 'checked' : ''}" data-toggle-week-big="${o.id}">${o.done ? '✓' : ''}</button><span>🏆 ${this.escapeHtml(o.text)}</span></div>`).join('')}</div>` : ''}
        ${(week.secondaryTasks || []).length ? `<div class="goal-missions-list" style="margin-top:6px;">${week.secondaryTasks.map((o) => `<div class="goal-mission-mini ${o.done ? 'done' : ''}"><button class="task-checkbox ${o.done ? 'checked' : ''}" data-toggle-week-task="${o.id}">${o.done ? '✓' : ''}</button><span>${this.escapeHtml(o.text)}</span></div>`).join('')}</div>` : ''}
        ${(week.events || []).length ? `<div class="goal-card-desc" style="margin-top:8px;">📌 ${week.events.map((e) => this.escapeHtml(e.text)).join(' • ')}</div>` : ''}
      </div>

      <div class="page-header-row">
        <h3 class="page-title" style="font-size:16px;">Dias</h3>
        <button id="btn-new-planning-day" class="btn btn-primary btn-sm">+ Dia</button>
      </div>
      <div class="section-list">
        ${days.length === 0 ? this.emptyStateHtml('☀️', 'Nenhum dia planejado ainda') : days.map((d) => {
          const dStats = this.computePlanningStats([d]);
          return `
            <div class="goal-card" data-open-day="${d.id}" style="cursor:pointer;">
              <div class="goal-card-name">${this.formatDate(d.date)}</div>
              <div class="skill-node-meta" style="margin-top:6px;">✦ ${dStats.xp} XP • ⏱️ ${dStats.actualHours}h/${d.plannedHours || 0}h • 🧩 ${dStats.missionsDone}/${dStats.missionsTotal}</div>
              <div class="progress-track"><div class="progress-fill" style="width:${dStats.pct}%"></div></div>
            </div>`;
        }).join('')}
      </div>
    `;

    this.attachPlanningBreadcrumbListeners();
    document.getElementById('btn-edit-planning-week').addEventListener('click', () => this.openPlanningWeekModal(month, week));
    document.getElementById('btn-new-planning-day').addEventListener('click', () => this.openPlanningDayModal(week, null));
    document.querySelectorAll('[data-toggle-week-big]').forEach((btn) => {
      btn.addEventListener('click', () => { const it = week.bigGoals.find((o) => o.id === btn.dataset.toggleWeekBig); if (it) it.done = !it.done; this.saveData(); this.renderPlanningWeekDetail(); });
    });
    document.querySelectorAll('[data-toggle-week-task]').forEach((btn) => {
      btn.addEventListener('click', () => { const it = week.secondaryTasks.find((o) => o.id === btn.dataset.toggleWeekTask); if (it) it.done = !it.done; this.saveData(); this.renderPlanningWeekDetail(); });
    });
    document.querySelectorAll('[data-open-day]').forEach((el) => {
      el.addEventListener('click', () => this.navigatePlanning('day', { yearId: year.id, seasonId: season.id, monthId: month.id, weekId: week.id, dayId: el.dataset.openDay }));
    });
  },

  openPlanningDayModal(week, existing) {
    this.planningEditing = existing ? existing.id : null;
    const isEdit = !!existing;
    this.openModal('planning-day', isEdit ? 'Editar Dia' : 'Novo Dia', `
      <form id="form-planning-day">
        <div class="form-group"><label class="field-label" for="pd-date">Data</label>
          <input type="date" id="pd-date" class="input-field" required value="${isEdit ? existing.date : week.weekStart}"></div>
        <div class="form-group" style="display:flex; gap:10px;">
          <div style="flex:1;"><label class="field-label" for="pd-hp">HP disponível</label><input type="number" id="pd-hp" class="input-field" min="0" max="100" value="${isEdit ? existing.hpAvailable || 100 : 100}"></div>
          <div style="flex:1;"><label class="field-label" for="pd-hours">Carga horária prevista</label><input type="number" id="pd-hours" class="input-field" min="0" value="${isEdit ? existing.plannedHours || 0 : 2}"></div>
        </div>
        <div class="form-actions">
          ${isEdit ? `<button type="button" class="btn btn-danger" id="btn-delete-planning-day">Excluir</button>` : ''}
          <button type="button" class="btn btn-outline" id="btn-cancel-planning-day">Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? 'Salvar' : 'Criar'}</button>
        </div>
      </form>
    `);
    document.getElementById('btn-cancel-planning-day').addEventListener('click', () => { this.planningEditing = null; this.closeModal(); });
    const delBtn = document.getElementById('btn-delete-planning-day');
    if (delBtn) delBtn.addEventListener('click', () => { const id = this.planningEditing; this.planningEditing = null; this.closeModal(); this.deletePlanningDay(week, id); });
    document.getElementById('form-planning-day').addEventListener('submit', (e) => {
      e.preventDefault();
      const date = document.getElementById('pd-date').value;
      const hpAvailable = parseInt(document.getElementById('pd-hp').value, 10) || 0;
      const plannedHours = parseInt(document.getElementById('pd-hours').value, 10) || 0;
      if (!date) { this.showToast('Selecione a data.', 'error'); return; }
      if (isEdit) {
        Object.assign(existing, { date, hpAvailable, plannedHours });
        this.showToast('Dia atualizado!', 'success');
      } else {
        if (!week.days) week.days = [];
        week.days.push({ id: this.generateId(), date, hpAvailable, plannedHours, actualHours: 0, criticalMissions: [], normalMissions: [], extraMissions: [], sessions: [] });
        this.showToast('Dia criado!', 'success');
      }
      this.planningEditing = null;
      this.saveData();
      this.closeModal();
      this.renderPlanning();
    });
  },

  deletePlanningDay(week, dayId) {
    if (!window.confirm('Excluir este dia e todas as suas missões/sessões?')) return;
    week.days = (week.days || []).filter((d) => d.id !== dayId);
    this.saveData();
    this.showToast('Dia removido.', 'info');
    this.navigatePlanning('week', { weekId: week.id });
  },

  /* ---------- NÍVEL: DIA (detalhe) ---------- */
  renderPlanningDayDetail() {
    const { year, season, month, week, day } = this.getPlanningContext();
    if (!year || !season || !month || !week || !day) { this.navigatePlanning('years', {}); return; }
    const main = document.getElementById('main-content');
    const dStats = this.computePlanningStats([day]);

    const missionGroup = (key, label, icon) => {
      const missions = day[key] || [];
      return `
        <div class="card" style="margin-bottom:12px;">
          <div class="page-header-row" style="margin-bottom:8px;">
            <span class="section-title">${icon} ${label}</span>
            <button class="btn btn-outline btn-sm" data-add-day-mission="${key}">+ Missão</button>
          </div>
          ${missions.length === 0 ? `<p class="field-hint">Nenhuma missão ${label.toLowerCase()}.</p>` : `
          <div class="goal-missions-list">
            ${missions.map((m) => `
              <div class="goal-mission-mini ${m.status === 'completed' ? 'done' : ''}">
                <button class="task-checkbox ${m.status === 'completed' ? 'checked' : ''}" data-complete-day-mission="${m.id}" data-group="${key}" ${m.status === 'completed' ? 'disabled' : ''}>${m.status === 'completed' ? '✓' : ''}</button>
                <span>${this.escapeHtml(m.name)} <span style="color:var(--accent); font-weight:700;">+${m.xp} XP</span></span>
                <button class="item-delete-btn" style="margin-left:auto;" data-delete-day-mission="${m.id}" data-group="${key}" aria-label="Remover">🗑️</button>
              </div>`).join('')}
          </div>`}
        </div>`;
    };

    const sessions = day.sessions || [];
    const sessionTypeLabels = { pomodoro: 'Pomodoro', livre: 'Estudo livre', profundo: 'Trabalho profundo', revisao: 'Revisão', exercicios: 'Exercícios', projeto: 'Projeto' };

    main.innerHTML = `
      ${this.renderPlanningBreadcrumb({ year, season, month, week, day })}
      <div class="card" style="margin:14px 0;">
        <div class="goal-card-top">
          <div style="flex:1;"><div class="goal-card-name" style="font-size:18px;">${this.formatDate(day.date)}</div></div>
          <div class="item-actions"><button class="item-delete-btn" id="btn-edit-planning-day" aria-label="Editar">✏️</button></div>
        </div>
        <div class="skill-node-meta" style="margin-top:8px;">❤️ HP disp. ${day.hpAvailable || 0} • ✦ XP esperado ${dStats.xp} • ⏱️ ${dStats.actualHours}h/${day.plannedHours || 0}h</div>
        <div class="progress-track"><div class="progress-fill" style="width:${dStats.pct}%"></div></div>
      </div>

      ${missionGroup('criticalMissions', 'Missões Críticas', '🔴')}
      ${missionGroup('normalMissions', 'Missões Normais', '🟡')}
      ${missionGroup('extraMissions', 'Missões Extras', '🟣')}

      <div class="card">
        <div class="page-header-row" style="margin-bottom:8px;">
          <span class="section-title">⏱️ Sessões de Foco</span>
          <button class="btn btn-primary btn-sm" id="btn-add-planning-session">+ Sessão</button>
        </div>
        ${sessions.length === 0 ? `<p class="field-hint">Nenhuma sessão registrada.</p>` : `
        <div class="section-list">
          ${sessions.map((s) => {
            const subject = this.data.subjects.find((su) => su.id === s.subjectId);
            const area = this.data.areas.find((a) => a.id === s.areaId);
            return `
              <div class="mission-row ${s.completed ? 'completed' : ''}">
                <div class="mission-icon">${area ? area.icon : '⏱️'}</div>
                <div style="flex:1; min-width:0;">
                  <div class="mission-name">${sessionTypeLabels[s.type] || s.type}${subject ? ' — ' + this.escapeHtml(subject.name) : ''}</div>
                  <div class="mission-parent">${s.duration} min${s.notes ? ' • ' + this.escapeHtml(s.notes) : ''}</div>
                </div>
                <div class="mission-xp">+${s.xp} XP</div>
                ${s.completed ? `<span class="badge badge-baixa">Feita</span>` : `<button class="btn btn-secondary btn-sm" data-complete-session="${s.id}">Concluir</button>`}
                <button class="item-delete-btn" data-delete-session="${s.id}" aria-label="Remover">🗑️</button>
              </div>`;
          }).join('')}
        </div>`}
      </div>
    `;

    this.attachPlanningBreadcrumbListeners();
    document.getElementById('btn-edit-planning-day').addEventListener('click', () => this.openPlanningDayModal(week, day));
    document.querySelectorAll('[data-add-day-mission]').forEach((btn) => {
      btn.addEventListener('click', () => this.openPlanningDayMissionModal(day, btn.dataset.addDayMission));
    });
    document.querySelectorAll('[data-complete-day-mission]').forEach((btn) => {
      btn.addEventListener('click', () => this.completePlanningDayMission(day, btn.dataset.group, btn.dataset.completeDayMission));
    });
    document.querySelectorAll('[data-delete-day-mission]').forEach((btn) => {
      btn.addEventListener('click', () => this.deletePlanningDayMission(day, btn.dataset.group, btn.dataset.deleteDayMission));
    });
    document.getElementById('btn-add-planning-session').addEventListener('click', () => this.openPlanningSessionModal(day));
    document.querySelectorAll('[data-complete-session]').forEach((btn) => {
      btn.addEventListener('click', () => this.completePlanningSession(day, btn.dataset.completeSession));
    });
    document.querySelectorAll('[data-delete-session]').forEach((btn) => {
      btn.addEventListener('click', () => this.deletePlanningSession(day, btn.dataset.deleteSession));
    });
  },

  openPlanningDayMissionModal(day, group) {
    this.openModal('planning-day-mission', 'Nova Missão', this.getMissionForm());
    document.getElementById('btn-cancel-mission').addEventListener('click', () => this.closeModal());
    document.getElementById('form-mission').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('mission-name').value.trim();
      const xp = parseInt(document.getElementById('mission-xp').value, 10) || 10;
      if (!name) { this.showToast('Digite um nome para a missão.', 'error'); return; }
      if (!day[group]) day[group] = [];
      day[group].push({ id: this.generateId(), name, xp, status: 'pending' });
      this.saveData();
      this.closeModal();
      this.showToast('Missão adicionada!', 'success');
      this.renderPlanningDayDetail();
    });
  },

  completePlanningDayMission(day, group, missionId) {
    const mission = (day[group] || []).find((m) => m.id === missionId);
    if (!mission || mission.status === 'completed') return;
    mission.status = 'completed';
    mission.completedAt = new Date().toISOString();
    this.addXp(mission.xp);
    this.recoverHp(4);
    this.playSound('complete');
    this.checkDailyMissionProgress();
    this.saveData();
    this.showToast(`Missão concluída! +${mission.xp} XP`, 'xp');
    this.renderPlanningDayDetail();
  },

  deletePlanningDayMission(day, group, missionId) {
    day[group] = (day[group] || []).filter((m) => m.id !== missionId);
    this.saveData();
    this.showToast('Missão removida.', 'info');
    this.renderPlanningDayDetail();
  },

  openPlanningSessionModal(day) {
    this.openModal('planning-session', 'Nova Sessão de Foco', `
      <form id="form-planning-session">
        <div class="form-group"><label class="field-label" for="psn-type">Tipo</label>
          <select id="psn-type" class="input-field">
            <option value="pomodoro">Pomodoro</option>
            <option value="livre">Estudo livre</option>
            <option value="profundo">Trabalho profundo</option>
            <option value="revisao">Revisão</option>
            <option value="exercicios">Exercícios</option>
            <option value="projeto">Projeto</option>
          </select></div>
        <div class="form-group"><label class="field-label" for="psn-subject">Disciplina</label>
          <select id="psn-subject" class="input-field"><option value="">Nenhuma</option>${this.data.subjects.map((s) => `<option value="${s.id}">${this.escapeHtml(s.name)}</option>`).join('')}</select></div>
        <div class="form-group"><label class="field-label" for="psn-area">Área</label>
          <select id="psn-area" class="input-field"><option value="">Sem área</option>${this.getAreaOptions()}</select></div>
        <div class="form-group"><label class="field-label" for="psn-duration">Duração (min)</label>
          <input type="number" id="psn-duration" class="input-field" min="5" value="25"></div>
        <div class="form-group"><label class="field-label" for="psn-notes">Objetivo da sessão</label>
          <input type="text" id="psn-notes" class="input-field" maxlength="100"></div>
        <div class="form-actions">
          <button type="button" class="btn btn-outline" id="btn-cancel-planning-session">Cancelar</button>
          <button type="submit" class="btn btn-primary">Criar</button>
        </div>
      </form>
    `);
    document.getElementById('btn-cancel-planning-session').addEventListener('click', () => this.closeModal());
    document.getElementById('form-planning-session').addEventListener('submit', (e) => {
      e.preventDefault();
      const type = document.getElementById('psn-type').value;
      const subjectId = document.getElementById('psn-subject').value || null;
      const areaId = document.getElementById('psn-area').value || null;
      const duration = parseInt(document.getElementById('psn-duration').value, 10) || 25;
      const notes = document.getElementById('psn-notes').value.trim();
      if (!day.sessions) day.sessions = [];
      day.sessions.push({ id: this.generateId(), type, subjectId, areaId, duration, notes, completed: false, xp: Math.max(5, Math.round(duration * 3)) });
      this.saveData();
      this.closeModal();
      this.showToast('Sessão criada!', 'success');
      this.renderPlanningDayDetail();
    });
  },

  completePlanningSession(day, sessionId) {
    const session = (day.sessions || []).find((s) => s.id === sessionId);
    if (!session || session.completed) return;
    session.completed = true;
    session.completedAt = new Date().toISOString();
    day.actualHours = (day.actualHours || 0) + session.duration / 60;

    let subject = null;
    if (session.subjectId) {
      subject = this.data.subjects.find((s) => s.id === session.subjectId);
      if (subject) subject.studyHours = (subject.studyHours || 0) + session.duration / 60;
    }
    this.data.studySessions.unshift({
      id: this.generateId(), areaId: session.areaId || null, subjectId: session.subjectId || null,
      date: new Date().toISOString(), startTime: '', endTime: '', duration: session.duration, notes: 'Sessão de Foco (Planejamento)'
    });
    if (this.data.studySessions.length > 3000) this.data.studySessions.length = 3000;

    this.addXp(session.xp, session.areaId || null);
    this.recoverHp(Math.min(8, Math.round(session.duration / 12)));
    this.playSound('complete');
    this.checkDailyMissionProgress();
    this.saveData();
    this.showToast(`Sessão concluída! +${session.xp} XP`, 'xp');
    this.renderPlanningDayDetail();
  },

  deletePlanningSession(day, sessionId) {
    day.sessions = (day.sessions || []).filter((s) => s.id !== sessionId);
    this.saveData();
    this.showToast('Sessão removida.', 'info');
    this.renderPlanningDayDetail();
  }
};

document.addEventListener('DOMContentLoaded', () => app.init());
