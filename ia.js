/* Estatísticas de estudo, IA partilhada e texto formatado */
(() => {
  const esc = s => app.escapeHtml(String(s ?? ''));
  function stats() {
    const d = app.data, all = d.studySessions || [], week = Date.now() - 7 * 864e5;
    const sum = l => l.reduce((n, x) => n + (+x.duration || 0), 0), by = {};
    all.forEach(x => { const n = (d.subjects || []).find(s => s.id === x.subjectId)?.name || 'Sem disciplina'; by[n] = (by[n] || 0) + (+x.duration || 0); });
    return { total: sum(all), week: sum(all.filter(x => new Date(x.date) >= week)), sessions: all.length,
      tasks: (d.tasks || []).filter(t => t.status === 'completed').length,
      habits: (d.habits || []).reduce((n, h) => n + (h.totalCompletions || 0), 0),
      subjects: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5),
      history: all.slice(0, 15).map(x => [String(x.date).slice(0, 10), +x.duration || 0]) };
  }
  window.glStats = stats;
  let last = '';
  async function sync() {
    if (!glSync.user() || !navigator.onLine || !app.data?.player) return;
    const dados = stats(), key = glSync.user().id + JSON.stringify(dados);
    if (key === last) return;
    try { if ((await glSync.api('/rest/v1/rpc/stats', { method: 'POST', body: { dados } })).ok) last = key; } catch {}
  }

  // Texto formatado (escapa primeiro, formata depois)
  const md = t => esc(t).split(/\n{2,}/).map(b => `<p style="margin:0 0 8px">${b
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/^#{1,4} (.+)$/gm, '<b>$1</b>').replace(/^\s*[*-] /gm, '• ')}</p>`).join('');
  const format = el => { if (el && !el.dataset.md) { el.dataset.md = 1; el.innerHTML = md(el.textContent); } };
  const show = app.addAssistantMessage.bind(app);
  app.addAssistantMessage = (role, text) => { show(role, text); if (role === 'bot') format(document.getElementById('assistant-messages').lastElementChild); };

  const previous = app.respondAssistant.bind(app);
  app.respondAssistant = async (input, isIntent) => {
    if (isIntent || localStorage.getItem('gl_ai_key') || !glSync.user()) return previous(input, isIntent);
    app.showAssistantTyping();
    let text = 'Sem internet ou a IA partilhada não está configurada.', ok = false;
    try {
      const chat = JSON.parse(localStorage.getItem('gl_chat') || '[]');
      const messages = chat.at(-1)?.[1] === input ? chat : [...chat, ['user', input]];
      const s = stats(), context = JSON.stringify({ nivel: app.data.player.level, minutosEstudo: s.total, minutosSemana: s.week, porDisciplina: s.subjects, tarefasFeitas: s.tasks, habitos: s.habits });
      const r = await glSync.api('/rest/v1/rpc/ask_ai', { method: 'POST', body: { mensagens: messages.slice(-6), contexto: context } });
      const j = await r.json(); ok = !!j.reply; text = j.reply || j.error || text;
    } catch {}
    app.hideAssistantTyping();
    app.addAssistantMessage('bot', text);
    if (!ok) previous(input); // o assistente local responde sempre, sem limite
  };
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.assistant-bubble.bot').forEach(format);
    setTimeout(sync, 3000); setInterval(sync, 60000);
  });
})();
