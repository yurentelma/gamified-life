/* Cartão de perfil */
(() => {
  const esc = s => app.escapeHtml(String(s ?? '')).replace(/"/g, '&quot;');
  const box = h => `<div style="background:#1a1a2e;border-radius:18px;padding:14px;margin:10px 0;overflow-wrap:anywhere">${h}</div>`;
  async function open(id) {
    let el = document.getElementById('cartao');
    if (!el) { el = document.createElement('div'); el.id = 'cartao'; document.body.appendChild(el); }
    el.style.cssText = 'position:fixed;inset:0;z-index:5480;overflow:auto;background:#0f0f1a;color:#fff;padding-bottom:40px';
    el.innerHTML = '<p style="padding:30px">A carregar…</p>';
    let p = null, extra = null, falha = '';
    try {
      const r = await glSync.api('/rest/v1/rpc/profile_card', { method: 'POST', body: { alvo: id || glSync.user().id } });
      if (r.ok) p = await r.json(); else falha = (await r.json()).message || 'Erro ' + r.status;
      const s = await glSync.api('/rest/v1/rpc/stats', { method: 'POST', body: { alvo: id || glSync.user().id } });
      if (s.ok) extra = await s.json();
    } catch { falha = 'Sem internet.'; }
    let chefe = false;
    if (p) try { const r = await glSync.api('/rest/v1/rpc/is_admin_id', { method: 'POST', body: { u: p.id } }); chefe = r.ok && await r.json() === true; } catch {}
    const close = '<button class="icon-btn" aria-label="Fechar" onclick="document.getElementById(\'cartao\').remove()" style="position:absolute;right:12px;top:max(12px,env(safe-area-inset-top));color:#fff">✕</button>';
    if (!p) { el.innerHTML = close + `<p style="padding:60px 20px">${falha ? 'Não carregou: ' + esc(falha) : 'Este perfil é privado.'}</p>`; return; }
    const stat = (i, n, t) => n == null ? '' : `<div style="background:#1a1a2e;border-radius:18px;padding:14px;text-align:center"><div style="font-size:24px;font-weight:800">${i} ${n}</div><small>${t}</small></div>`;
    const st = extra?.stats, h = m => (m / 60).toFixed(1) + ' h', mine = p.id === glSync.user().id;
    const estudo = st ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px">${stat('📚', h(st.total), 'Estudo total')}${stat('⏱️', h(st.week), 'Últimos 7 dias')}${stat('✅', +st.tasks, 'Tarefas feitas')}${stat('🔁', +st.habits, 'Hábitos cumpridos')}</div>` +
      (st.subjects.length ? box('<b>Por disciplina</b>' + st.subjects.map(([n, m]) => `<div style="text-align:left;margin-top:8px"><small>${esc(n)} · ${h(m)}</small><div style="height:7px;border-radius:6px;background:#00cec9;width:${Math.max(4, Math.round(m / (st.subjects[0][1] || 1) * 100))}%"></div></div>`).join('')) : '') +
      (st.history.length ? box('<b>Histórico de estudo</b>' + st.history.map(([d, m]) => `<div style="display:flex;justify-content:space-between;margin-top:6px"><small>${esc(d)}</small><small>${+m} min</small></div>`).join('')) : '') : '';
    const partilha = mine && extra ? `<button class="btn btn-block" id="partilha">${extra.share ? '👁️ Estudo visível aos amigos' : '🔒 Estudo só para ti (tocar para partilhar)'}</button>` : '';
    const max = Math.max(1, ...(p.weeks || []));
    const badges = [[p.best >= 7, '🔥 Semana de fogo'], [p.best >= 30, '🏆 Mês imparável'], [p.level >= 5, '⭐ Nível 5+'], [p.friends >= 3, '🤝 Sociável'], [p.guilds.length >= 2, '🛡️ Explorador']].filter(b => b[0]);
    el.innerHTML = close + `<div style="background:linear-gradient(135deg,${chefe ? '#f6c453,#d97706' : '#6c5ce7,#00cec9'});height:140px"></div>
      <div style="max-width:480px;margin:-56px auto 0;padding:0 16px;text-align:center">
      ${p.photo ? `<img src="${esc(p.photo)}" alt="" style="width:112px;height:112px;border-radius:50%;object-fit:cover;border:5px solid #0f0f1a">` : `<div style="width:112px;height:112px;margin:auto;border-radius:50%;background:#1a1a2e;border:5px solid #0f0f1a;display:grid;place-items:center;font-size:52px">${esc(p.avatar || '🙂')}</div>`}
      <h2 style="font-family:Cinzel,serif;margin:8px 0 0">${esc(p.name)}</h2><p style="color:#00cec9">${chefe ? '<b style="color:#f6c453">👑 Administrador</b><br>' : ''}Nível ${esc(p.level || 1)}</p><p style="white-space:pre-wrap">${esc(p.bio)}</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${stat('🔥', p.streak, 'Dias seguidos')}${stat('✦', p.xp, 'XP total')}${stat('📅', p.days, 'Dias de acesso')}${stat('🏅', p.best, 'Melhor sequência')}${stat('🤝', p.friends, 'Amigos')}</div>
      ${estudo}${partilha}
      ${p.weeks ? box(`<b>XP nas últimas 6 semanas</b><div style="display:flex;gap:8px;height:100px;align-items:flex-end;margin-top:10px">${p.weeks.map(x => `<div style="flex:1"><small>${x}</small><div style="height:${Math.round(x / max * 70) + 3}px;background:#8b7cf6;border-radius:6px"></div></div>`).join('')}</div>`) : ''}
      ${badges.length ? box(badges.map(b => `<span style="display:inline-block;margin:4px;padding:6px 10px;border-radius:99px;background:#2b2850">${b[1]}</span>`).join('')) : ''}
      ${p.guilds.length ? box('<b>Guildas</b><br>' + p.guilds.map(esc).join(' · ')) : ''}
      ${p.posts.length ? box('<b>Conquistas recentes</b>' + p.posts.map(t => `<p style="white-space:pre-wrap">${esc(t)}</p>`).join('')) : ''}</div>`;
    const b = document.getElementById('partilha');
    if (b) b.onclick = async () => { await glSync.api('/rest/v1/rpc/stats', { method: 'POST', body: { partilhar: !extra.share } }); open(id); };
  }
  document.addEventListener('click', e => { const t = e.target.closest('[data-perfil]'); if (t) open(t.dataset.perfil); });
  document.addEventListener('DOMContentLoaded', () => {
    const h = document.querySelector('.header-player');
    if (h) h.addEventListener('dblclick', () => open());
  });
})();
