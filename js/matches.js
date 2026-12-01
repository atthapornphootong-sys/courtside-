// Matches (staff): create a match, choose the roster with eligibility warnings, enter result + player stats.
// Eligibility rule: a player who fell below the minimum % in ANY recorded month is flagged "not eligible".
let matches = [], curMatch = null, mRoster = new Set(), mDraft = {}, notElig = {}, showNewM = false, mmsg = '';
const STAT_FIELDS = [['points','pts'], ['rebounds','reb'], ['assists','ast'], ['steals','stl'], ['blocks','blk']];
const monthLabel = m => new Date(m).toLocaleDateString(locale(), { month:'short', year:'2-digit' });

async function loadMatches(){
  const r = await sb.from('matches').select('*').order('match_at', { ascending:false }).limit(60);
  matches = r.data || [];
}

async function openMatch(id){
  curMatch = matches.find(m => m.id === id) || null;
  if(!curMatch) return;
  const [ro, st, el] = await Promise.all([
    sb.from('match_rosters').select('player_id').eq('match_id', id),
    sb.from('player_statistics').select('*').eq('match_id', id),
    sb.from('monthly_eligibility').select('player_id,month').eq('status', 'not_eligible')
  ]);
  mRoster = new Set((ro.data || []).map(r => r.player_id));
  mDraft = {};
  (st.data || []).forEach(s => mDraft[s.player_id] = { points:s.points, rebounds:s.rebounds, assists:s.assists, steals:s.steals, blocks:s.blocks });
  notElig = {};
  (el.data || []).forEach(e => (notElig[e.player_id] = notElig[e.player_id] || []).push(e.month));
  mmsg = '';
  render();
}

const matchPlayers = () => cards.filter(c => !curMatch.squad_id || c.squad_id === curMatch.squad_id)
  .sort((a, b) => (a.jersey_number ?? 999) - (b.jersey_number ?? 999) || (a.full_name || '').localeCompare(b.full_name || ''));

function matchTag(m){
  if(m.status === 'finished'){
    const w = m.score_us != null && m.score_them != null ? (m.score_us > m.score_them ? 's-present' : m.score_us < m.score_them ? 's-absent' : '') : '';
    return `<span class="${w}" style="font:600 22px 'Barlow Condensed',sans-serif">${m.score_us ?? '-'} - ${m.score_them ?? '-'}</span>`;
  }
  return `<span class="tag ${m.status === 'scheduled' ? 'on' : ''}">${t('ms_' + m.status)}</span>`;
}

function matchesView(){
  const up = matches.filter(m => m.status === 'scheduled').sort((a, b) => new Date(a.match_at) - new Date(b.match_at));
  const past = matches.filter(m => m.status !== 'scheduled');
  const card = m => `<div class="card" data-act="openMatch" data-id="${esc(m.id)}" style="cursor:pointer"><div class="row"><div>
    <div style="font-weight:600">vs ${esc(m.opponent)}</div>
    <div class="mut">${fmt(m.match_at)}${m.venue ? ', ' + esc(m.venue) : ''}${m.squad_id ? ' · ' + esc(sqName(m.squad_id)) : ''}</div></div>${matchTag(m)}</div></div>`;
  const form = showNewM
    ? `<div class="card"><form id="nm"><label for="mo">${t('opponent')}</label><input id="mo" required maxlength="80">
        <label for="mv">${t('venue')}</label><input id="mv" maxlength="80">
        <label for="mt">${t('when')}</label><input id="mt" type="datetime-local" required>
        <label for="mq">${t('squad')}</label><select id="mq" style="width:100%;padding:10px"><option value="">${t('allSquads')}</option>${squads.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select>
        <button class="btn">${t('save')}</button></form>${mmsg ? `<div class="msg">${esc(mmsg)}</div>` : ''}</div>`
    : `<button class="btn ghost" data-act="toggleNewM" style="margin-top:0;margin-bottom:12px">${t('newMatch')}</button>`;
  return `${topbar()}<h1>${t('matches')}</h1>${form}
    <div class="mut" style="margin:4px 0 8px">${t('upcoming')}</div>${up.length ? up.map(card).join('') : `<div class="card mut">${t('empty')}</div>`}
    ${past.length ? `<div class="mut" style="margin:12px 0 8px">${t('past')}</div>${past.map(card).join('')}` : ''}`;
}

function matchDetailView(){
  const m = curMatch, enter = canRun() && m.status !== 'cancelled';
  const eligBadge = c => notElig[c.player_id]
    ? `<span class="tag" style="border-color:var(--bad);color:var(--bad)" title="${esc(notElig[c.player_id].map(monthLabel).join(', '))}">${t('notEligW')}</span>`
    : c.elig_status === 'pending' ? `<span class="tag">${t('pendW')}</span>` : `<span class="tag a">${t('eligW')}</span>`;
  const rows = matchPlayers().map(c => {
    const inR = mRoster.has(c.player_id), d = mDraft[c.player_id] || {};
    const inputs = inR && enter ? `<div class="pc-att" style="grid-template-columns:repeat(5,1fr);border:0;padding:6px 0 0">${STAT_FIELDS.map(([f, k]) =>
      `<div><input class="si" type="number" min="0" max="200" inputmode="numeric" data-stat="${esc(c.player_id)}|${f}" value="${d[f] ?? ''}" aria-label="${t(k)}"><small>${t(k)}</small></div>`).join('')}</div>` : '';
    return `<div><div class="row"><span class="chk"><input type="checkbox" data-act="rost" data-pid="${esc(c.player_id)}" ${inR ? 'checked' : ''} aria-label="${esc(c.full_name)}">
      <b style="font:600 18px 'Barlow Condensed',sans-serif">${c.jersey_number ?? '-'}</b> ${esc(c.full_name)}</span>${eligBadge(c)}</div>${inputs}</div>`;
  }).join('');
  return `${topbar()}<button class="sm" data-act="matchBack" style="margin-bottom:10px">${t('back')}</button>
  <h1>vs ${esc(m.opponent)}</h1><div class="mut" style="margin:-8px 0 12px">${fmt(m.match_at)}${m.venue ? ', ' + esc(m.venue) : ''}${m.squad_id ? ' · ' + esc(sqName(m.squad_id)) : ''} · ${t('ms_' + m.status)}</div>
  ${enter ? `<div class="card"><div class="row" style="justify-content:center;gap:12px"><div style="text-align:center"><div class="mut">${t('ourScore')}</div><input id="sc_us" class="si" type="number" min="0" inputmode="numeric" value="${m.score_us ?? ''}" style="width:80px"></div>
    <b style="font-size:24px">-</b><div style="text-align:center"><div class="mut">${t('theirScore')}</div><input id="sc_them" class="si" type="number" min="0" inputmode="numeric" value="${m.score_them ?? ''}" style="width:80px"></div></div></div>` : ''}
  <div class="card"><div style="font-weight:600;margin-bottom:6px">${t('rosterT')} (${mRoster.size})</div><div class="list">${rows || `<div class="mut">${t('empty')}</div>`}</div></div>
  ${mmsg ? `<div class="msg ok" style="margin-bottom:8px">${esc(mmsg)}</div>` : ''}
  ${enter ? `<button class="btn" data-act="saveMatch" style="margin-top:0">${t('saveResult')}</button>` : ''}
  ${m.status !== 'cancelled' ? `<button class="btn ghost" data-act="cancelMatch">${t('cancelMatch')}</button>` : ''}`;
}

async function handleNewMatch(e){
  const row = { opponent:$('mo').value.trim(), venue:$('mv').value.trim() || null, match_at:new Date($('mt').value).toISOString(), squad_id:$('mq').value || null };
  e.target.querySelector('.btn').disabled = true;
  const r = await sb.from('matches').insert(row);
  if(r.error){ mmsg = r.error.message; return render(); }
  mmsg = ''; showNewM = false;
  await loadMatches(); render();
}

async function toggleRoster(box){
  const pid = box.dataset.pid, c = cards.find(x => x.player_id === pid);
  if(box.checked){
    const ne = notElig[pid];
    if(ne && !confirm(t('notEligConfirm').replace('{name}', c?.full_name || '').replace('{months}', ne.map(monthLabel).join(', ')))){ box.checked = false; return; }
    const r = await sb.from('match_rosters').insert({ match_id:curMatch.id, player_id:pid });
    if(r.error){ box.checked = false; return alert(r.error.message); }
    mRoster.add(pid);
  } else {
    const r = await sb.from('match_rosters').delete().eq('match_id', curMatch.id).eq('player_id', pid);
    if(r.error){ box.checked = true; return alert(r.error.message); }
    await sb.from('player_statistics').delete().eq('match_id', curMatch.id).eq('player_id', pid);
    mRoster.delete(pid); delete mDraft[pid];
  }
  render();
}

async function saveMatchResult(){
  const us = $('sc_us')?.value ?? '', them = $('sc_them')?.value ?? '';
  const n = (d, f) => Math.max(0, parseInt(d[f] || 0, 10) || 0);
  const rows = [...mRoster].map(pid => { const d = mDraft[pid] || {};
    return { match_id:curMatch.id, player_id:pid, points:n(d,'points'), rebounds:n(d,'rebounds'), assists:n(d,'assists'), steals:n(d,'steals'), blocks:n(d,'blocks') }; });
  if(rows.length){
    const r = await sb.from('player_statistics').upsert(rows, { onConflict:'match_id,player_id' });
    if(r.error) return alert(r.error.message);
  }
  const r2 = await sb.from('matches').update({ score_us: us === '' ? null : parseInt(us, 10), score_them: them === '' ? null : parseInt(them, 10), status:'finished' }).eq('id', curMatch.id);
  if(r2.error) return alert(r2.error.message);
  await loadMatches(); await refreshStaff();
  curMatch = matches.find(m => m.id === curMatch.id) || curMatch;
  mmsg = t('savedOk'); render();
}

async function cancelMatch(){
  if(!confirm(t('confirmCancelM'))) return;
  const r = await sb.from('matches').update({ status:'cancelled' }).eq('id', curMatch.id);
  if(r.error) return alert(r.error.message);
  await loadMatches(); curMatch = matches.find(m => m.id === curMatch.id) || null; render();
}
