// Player cards grid. Coaches/admins/managers see every squad plus attendance numbers and can assign squads.
// Players see only their own card until a coach puts them in a squad, then their squad-mates (no attendance data).
const sqName = id => squads.find(s => s.id === id)?.name || '';
const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const avgFmt = v => v == null ? '-' : Number(v).toFixed(1);

function checkIcon(status){
  const cls = status === 'eligible' ? 's-present' : status === 'not_eligible' ? 's-absent' : 's-pending';
  return `<svg class="${cls}" viewBox="0 0 24 24" style="width:22px;height:22px" aria-label="${esc(eligLabel(status))}"><circle cx="12" cy="12" r="10"/><path d="M8 12.5l2.7 2.7L16 9.5"/></svg>`;
}

function playerCard(c, staff){
  const url = c.photo_url ? photoUrls[c.photo_url] : null;
  const face = url ? `<img src="${esc(url)}" alt="" loading="lazy">` : `<span>${esc(initials(c.full_name))}</span>`;
  const badge = c.jersey_number != null
    ? `<div class="pc-jy">${jerseySVG(c.jersey_number, c.jersey_name || String(c.full_name || '').split(/\s+/).pop())}</div>` : '';
  const stat = (v, k) => `<div><b>${avgFmt(v)}</b><small>${t(k)}</small></div>`;
  const att = staff ? `<div class="pc-att">
      <div><b>${c.att_pct != null ? Math.round(c.att_pct) + '%' : '-'}</b><small>${t('attShort')}</small></div>
      <div><b class="s-absent">${c.absent_cnt ?? 0}</b><small>${t('absent')}</small></div>
      <div><b>${c.leave_cnt ?? 0}</b><small>${t('leave')}</small></div>
      <div><b class="s-late">${c.late_cnt ?? 0}</b><small>${t('late')}</small></div></div>
    <select data-act="squad" data-pid="${esc(c.player_id)}" aria-label="${t('squad')}">
      <option value="">${t('noSquad')}</option>${squads.map(s => `<option value="${esc(s.id)}" ${c.squad_id === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>` : '';
  return `<article class="pc">
    <div class="pc-head"><span class="pc-num">${c.jersey_number ?? '-'}</span>${staff ? checkIcon(c.elig_status) : ''}</div>
    <div class="pc-ph">${face}${badge}</div>
    <div><div class="pc-name">${esc(c.full_name)}</div>
      <div class="mut">${esc([c.player_position, c.squad_name].filter(Boolean).join(' · ') || '-')}</div></div>
    <div class="pc-stats">${stat(c.ppg,'pts')}${stat(c.rpg,'reb')}${stat(c.apg,'ast')}${stat(c.spg,'stl')}${stat(c.bpg,'blk')}
      <div><b>${c.games}</b><small>${t('gamesN')}</small></div></div>
    ${att}</article>`;
}

function filteredCards(){
  let list = cards;
  if(tab === 'none') list = list.filter(c => !c.squad_id);
  else if(tab !== 'all') list = list.filter(c => c.squad_id === tab);
  const needle = q.trim().toLowerCase();
  if(needle) list = list.filter(c => (c.full_name || '').toLowerCase().includes(needle));
  return list;
}

function teamView(){
  const staff = isStaff();
  const chips = staff ? `<div class="chips">${[['all',t('allPlayers')], ...squads.map(s => [s.id, s.name]), ['none',t('noSquad')]]
    .map(([k,l]) => `<button class="chip ${tab===k?'on':''}" data-tab="${esc(k)}">${esc(l)}</button>`).join('')}</div>` : '';
  const notice = !staff && !cards.find(c => c.player_id === me.playerId)?.squad_id ? `<div class="card mut">${t('noSquadYet')}</div>` : '';
  return `${topbar()}<h1>${t('players')}</h1>
  <p class="mut" style="margin:-8px 0 12px">${t('perGame')}</p>
  ${chips}${staff ? `<input id="q" type="search" placeholder="${t('search')}" value="${esc(q)}" style="margin-bottom:12px" aria-label="${t('search')}">` : ''}
  ${notice}<div class="pgrid" id="grid"></div>`;
}

function renderGrid(){
  const el = $('grid'); if(!el) return;
  const list = filteredCards(), staff = isStaff();
  el.innerHTML = list.length ? list.map(c => playerCard(c, staff)).join('') : `<div class="mut">${t('noPlayers')}</div>`;
}

async function handleSquad(select){
  const r = await apiSetSquad(select.dataset.pid, select.value || null);
  if(r.error) alert(r.error.message.includes('number_taken') ? t('errMove') : r.error.message);
  await refreshStaff();
  render();
}

// Staff overview of printed numbers, names and sizes (handy for ordering shirts).
function jerseyListView(){
  const rows = cards.slice().sort((a, b) => (a.squad_name || '~').localeCompare(b.squad_name || '~') || (a.jersey_number ?? 999) - (b.jersey_number ?? 999));
  const order = ['XS','S','M','L','XL','2XL','3XL'], count = {};
  rows.forEach(c => { if(c.jersey_size) count[c.jersey_size] = (count[c.jersey_size] || 0) + 1; });
  const noSize = rows.filter(c => !c.jersey_size).length;
  const sum = order.filter(s => count[s]).map(s => `<div><b>${count[s]}</b><small>${s}</small></div>`).join('') + (noSize ? `<div><b>${noSize}</b><small>${t('noSize')}</small></div>` : '');
  return `${topbar()}<h1>${t('jerseys')}</h1>
  <div class="card"><div class="mut" style="margin-bottom:6px">${t('sizeSummary')}</div><div class="pc-att" style="border:0;padding:0;grid-template-columns:repeat(auto-fit,minmax(56px,1fr))">${sum || `<div class="mut">${t('empty')}</div>`}</div></div>
  <div class="card list">${rows.length ? rows.map(c => `<div class="row"><span><b style="font:600 20px 'Barlow Condensed',sans-serif">${c.jersey_number ?? '-'}</b>
    <span style="margin-left:8px">${esc(c.jersey_name || '-')}</span><span class="mut"> · ${esc(c.full_name)}${c.squad_name ? ' · ' + esc(c.squad_name) : ''}</span></span>
    <span class="tag">${esc(c.jersey_size || '-')}</span></div>`).join('') : `<div class="mut">${t('empty')}</div>`}</div>`;
}
