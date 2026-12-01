// Practice stats (coach): pick a past/current session, enter points/rebounds/assists/steals/blocks per player.
let tSessions = [], curTS = null, tDraft = {}, tmsg = '';

async function loadTSessions(){
  const r = await sb.from('training_sessions').select('id,title,starts_at,squad_id,status')
    .lte('starts_at', new Date(Date.now() + 864e5).toISOString()).order('starts_at', { ascending:false }).limit(30);
  tSessions = r.data || [];
}

async function openTS(id){
  curTS = tSessions.find(s => s.id === id) || null;
  if(!curTS) return;
  const r = await sb.from('training_stats').select('*').eq('session_id', id);
  tDraft = {};
  (r.data || []).forEach(s => tDraft[s.player_id] = { points:s.points, rebounds:s.rebounds, assists:s.assists, steals:s.steals, blocks:s.blocks });
  tmsg = '';
  render();
}

const tsPlayers = () => cards.filter(c => !curTS.squad_id || c.squad_id === curTS.squad_id)
  .sort((a, b) => (a.jersey_number ?? 999) - (b.jersey_number ?? 999) || (a.full_name || '').localeCompare(b.full_name || ''));

function tsView(){
  if(!curTS){
    return `${topbar()}<h1>${t('tstats')}</h1>${tSessions.length ? tSessions.map(s =>
      `<div class="card" data-act="tsOpen" data-id="${esc(s.id)}" style="cursor:pointer"><div class="row"><div>
      <div style="font-weight:600">${esc(s.title)}</div>
      <div class="mut">${fmt(s.starts_at)}${s.squad_id ? ' · ' + esc(sqName(s.squad_id)) : ''}</div></div></div></div>`).join('')
      : `<div class="card mut">${t('empty')}</div>`}`;
  }
  const rows = tsPlayers().map(c => {
    const d = tDraft[c.player_id] || {};
    return `<div><div class="row"><span><b style="font:600 18px 'Barlow Condensed',sans-serif">${c.jersey_number ?? '-'}</b> ${esc(c.full_name)}</span></div>
      <div class="pc-att" style="grid-template-columns:repeat(5,1fr);border:0;padding:6px 0 0">${STAT_FIELDS.map(([f, k]) =>
      `<div><input class="si" type="number" min="0" max="200" inputmode="numeric" data-tstat="${esc(c.player_id)}|${f}" value="${d[f] ?? ''}" aria-label="${t(k)}"><small>${t(k)}</small></div>`).join('')}</div></div>`;
  }).join('');
  return `${topbar()}<button class="sm" data-act="tsBack" style="margin-bottom:10px">${t('back')}</button>
    <h1>${esc(curTS.title)}</h1><div class="mut" style="margin:-8px 0 12px">${fmt(curTS.starts_at)}</div>
    <div class="card"><div class="list">${rows || `<div class="mut">${t('empty')}</div>`}</div></div>
    ${tmsg ? `<div class="msg ok" style="margin-bottom:8px">${esc(tmsg)}</div>` : ''}
    <button class="btn" data-act="tsSave" style="margin-top:0">${t('save')}</button>`;
}

async function saveTS(){
  const n = (d, f) => Math.max(0, parseInt(d[f] || 0, 10) || 0);
  const rows = Object.entries(tDraft)
    .filter(([, d]) => STAT_FIELDS.some(([f]) => d[f] !== '' && d[f] != null))
    .map(([pid, d]) => ({ session_id:curTS.id, player_id:pid, points:n(d,'points'), rebounds:n(d,'rebounds'), assists:n(d,'assists'), steals:n(d,'steals'), blocks:n(d,'blocks') }));
  if(rows.length){
    const r = await sb.from('training_stats').upsert(rows, { onConflict:'session_id,player_id' });
    if(r.error) return alert(r.error.message);
  }
  tmsg = t('savedOk'); render();
}
