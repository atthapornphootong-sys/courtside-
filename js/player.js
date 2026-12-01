// Player screens: home (next session, my attendance), scan QR, leave requests.
// A player can only ever read their own rows: Row Level Security enforces this in the database.
let pSessions = [], pElig = [], pHist = [], pLeaves = [], pNews = [];
let pStats = [], pInRoster = new Set(), pRosterOpen = {}, pRosterShown = null;
let pJersey = null, pJHist = [], jmsg = '', jok = false;
let scanMsg = '', scanOk = false, camStream = null, camTimer = null;

const monthKey = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-01'; };

async function refreshPlayer(){
  if(!me?.playerId) return;
  const [s, e, h, l, n, sq, rc, jr, jh] = await Promise.all([
    sb.from('training_sessions').select('*').in('status',['scheduled','checkin_open']).gte('ends_at', new Date().toISOString()).order('starts_at').limit(10),
    sb.from('monthly_eligibility').select('month,pct,status,reason,present_count,late_count,approved_leave,total_sessions').order('month',{ascending:false}).limit(6),
    sb.from('attendance').select('status,scanned_at,training_sessions(title,starts_at)').eq('player_id', me.playerId).order('created_at',{ascending:false}).limit(10),
    sb.from('leave_requests').select('id,status,reason,decision_note,training_sessions(title,starts_at)').eq('player_id', me.playerId).order('requested_at',{ascending:false}).limit(10),
    sb.from('announcements').select('title,body,created_at').order('created_at',{ascending:false}).limit(3),
    sb.from('squads').select('id,name').order('sort_order'),
    sb.rpc('roster_cards'),
    sb.from('jerseys').select('number,print_name,size').eq('player_id', me.playerId).maybeSingle(),
    sb.from('jersey_history').select('old_number,new_number,changed_at').eq('player_id', me.playerId).order('changed_at',{ascending:false}).limit(5)
  ]);
  squads = sq.data || []; cards = rc.data || [];
  await loadPhotoUrls();
  await loadPlayerMatches();
  pJersey = jr.data || null; pJHist = jh.data || [];
  pSessions = s.data || []; pElig = e.data || []; pHist = h.data || []; pLeaves = l.data || []; pNews = n.data || [];
}

const eligLabel = s => t(s === 'pending' ? 'pendE' : s);

async function loadPlayerMatches(){
  await loadMatches();
  const [st, ro] = await Promise.all([
    sb.from('player_statistics').select('match_id,points,rebounds,assists,steals,blocks').eq('player_id', me.playerId),
    sb.from('match_rosters').select('match_id').eq('player_id', me.playerId)
  ]);
  pStats = st.data || [];
  pInRoster = new Set((ro.data || []).map(r => r.match_id));
}

function myStatsCard(){
  const g = pStats.length;
  const avg = f => g ? (pStats.reduce((s, r) => s + (r[f] || 0), 0) / g).toFixed(1) : '-';
  const byId = {}; matches.forEach(m => byId[m.id] = m);
  const last = pStats.map(r => ({ r, m:byId[r.match_id] })).filter(x => x.m)
    .sort((a, b) => new Date(b.m.match_at) - new Date(a.m.match_at)).slice(0, 5);
  return `<div class="card"><div style="font-weight:600">${t('myStats')}</div>
    ${g ? `<div class="mut" style="margin-bottom:8px">${t('avgGame')} · ${g} ${t('gamesN')}</div>
      <div class="pc-stats" style="border:0;padding:0">${STAT_FIELDS.map(([f, k]) => `<div><b>${avg(f)}</b><small>${t(k)}</small></div>`).join('')}</div>
      <div class="mut" style="margin:12px 0 4px">${t('lastGames')}</div>
      <div class="list">${last.map(({ r, m }) => `<div class="row"><span>vs ${esc(m.opponent)}<span class="mut"> ${fmt(m.match_at)}</span></span>
        <span>${r.points} / ${r.rebounds} / ${r.assists} / ${r.steals} / ${r.blocks}</span></div>`).join('')}</div>
      <div class="mut" style="margin-top:6px">${STAT_FIELDS.map(([, k]) => t(k)).join(' / ')}</div>`
    : `<div class="mut" style="margin-top:6px">${t('noStats')}</div>`}</div>`;
}

function pMatchesView(){
  const mine = {}; pStats.forEach(r => mine[r.match_id] = r);
  const list = matches.slice().sort((a, b) => new Date(b.match_at) - new Date(a.match_at));
  const card = m => {
    const inR = pInRoster.has(m.id), st = mine[m.id];
    return `<div class="card"><div class="row"><div><div style="font-weight:600">vs ${esc(m.opponent)}</div>
      <div class="mut">${fmt(m.match_at)}${m.venue ? ', ' + esc(m.venue) : ''}${m.squad_id ? ' · ' + esc(sqName(m.squad_id)) : ''}</div></div>${matchTag(m)}</div>
      ${inR ? `<div style="margin-top:8px"><span class="tag a">${t('inRoster')}</span> <button class="sm" data-act="pRoster" data-id="${esc(m.id)}">${t('viewRoster')}</button></div>` : ''}
      ${st ? `<div class="mut" style="margin-top:6px">${STAT_FIELDS.map(([f, k]) => t(k) + ' ' + st[f]).join(' · ')}</div>` : ''}
      ${pRosterShown === m.id ? `<div class="list" style="margin-top:8px">${(pRosterOpen[m.id] || []).map(r => `<div>${r.jersey_number ?? '-'} · ${esc(r.full_name)}</div>`).join('') || `<div class="mut">${t('noRoster')}</div>`}</div>` : ''}</div>`;
  };
  return `${topbar()}<h1>${t('matches')}</h1>${list.length ? list.map(card).join('') : `<div class="card mut">${t('empty')}</div>`}`;
}

async function togglePlayerRoster(id){
  if(pRosterShown === id){ pRosterShown = null; return render(); }
  const r = await sb.rpc('match_roster', { p_match:id });
  pRosterOpen[id] = r.data || []; pRosterShown = id; render();
}

const SIZES = ['XS','S','M','L','XL','2XL','3XL'];

function jerseyCard(){
  const taken = cards.filter(c => c.player_id !== me.playerId && c.jersey_number != null).map(c => c.jersey_number).sort((a,b) => a-b);
  const j = pJersey || {};
  return `<div class="card"><div style="font-weight:600;margin-bottom:2px">${t('jersey')}</div>
    <div id="jprev">${jerseySVG(j.number, j.print_name)}</div>
    <form id="jf"><label for="jn">${t('jNumber')}</label><input id="jn" type="number" min="0" max="99" inputmode="numeric" required value="${j.number ?? ''}">
      <label for="jt">${t('jName')}</label><input id="jt" maxlength="15" value="${esc(j.print_name || '')}">
      <label for="js">${t('jSize')}</label><select id="js" style="width:100%;padding:10px"><option value="">-</option>${SIZES.map(s => `<option ${j.size === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <button class="btn">${t('jSave')}</button></form>
    ${jmsg ? `<div class="msg ${jok ? 'ok' : ''}">${esc(jmsg)}</div>` : ''}
    ${taken.length ? `<div class="mut" style="margin-top:10px">${t('jTaken')}: ${taken.join(', ')}</div>` : ''}
    ${pJHist.length ? `<div class="mut" style="margin-top:8px">${t('jHistory')}: ${pJHist.map(h => (h.old_number ?? '-') + ' → ' + h.new_number).join(', ')}</div>` : ''}</div>`;
}

async function handleJersey(e){
  const raw = $('jn').value, print_name = $('jt').value.trim() || null, size = $('js').value || null;
  const number = Number(raw);
  if(raw === '' || !Number.isInteger(number) || number < 0 || number > 99){ jmsg = t('errJNum'); jok = false; return render(); }
  e.target.querySelector('.btn').disabled = true;
  const r = await sb.from('jerseys').upsert({ player_id:me.playerId, number, print_name, size }, { onConflict:'player_id' });
  if(r.error){
    jmsg = r.error.message.includes('number_taken') ? t('errNumber') : r.error.message; jok = false;
    return render();
  }
  jmsg = t('jSaved'); jok = true;
  await refreshPlayer(); render();
}

function playerHome(){
  const next = pSessions[0];
  const cur = pElig.find(x => x.month === monthKey());
  const sessionBox = next
    ? `<div class="card"><div class="row"><div><div style="font-weight:600">${esc(next.title)}</div>
       <div class="mut">${fmt(next.starts_at)} - ${hm(next.ends_at)}${next.location?', '+esc(next.location):''}${next.squad_id?' · '+esc(sqName(next.squad_id)):''}</div></div>
       <span class="tag ${next.status==='checkin_open'?'on':''}">${next.status==='checkin_open'?t('openS'):t('schedS')}</span></div>
       ${next.status==='checkin_open'?`<button class="btn" data-view="scan">${t('scan')}</button>`:''}</div>`
    : `<div class="card mut">${t('noSession')}</div>`;
  const eligBox = `<div class="card"><div class="mut">${t('myAtt')}</div>
    <div class="big">${cur && cur.pct != null ? cur.pct + '%' : '-'}</div>
    <div class="s-${cur?esc(cur.status):'pending'}" style="margin-top:6px">${eligLabel(cur ? cur.status : 'pending')}</div>
    ${cur?.reason?`<div class="mut" style="margin-top:4px">${esc(cur.reason)}</div>`:''}</div>`;
  const hist = `<div class="card"><div style="font-weight:600;margin-bottom:6px">${t('history')}</div><div class="list">${pHist.length ? pHist.map(a =>
    `<div class="row"><span>${esc(a.training_sessions?.title||'-')}<span class="mut"> ${a.training_sessions?fmt(a.training_sessions.starts_at):''}</span></span><span class="s-${esc(a.status)}">${t(a.status)}</span></div>`).join('') : `<div class="mut">${t('empty')}</div>`}</div></div>`;
  const news = pNews.length ? `<div class="card"><div style="font-weight:600;margin-bottom:6px">${t('news')}</div><div class="list">${pNews.map(n =>
    `<div><div>${esc(n.title)}</div><div class="mut">${esc(n.body)}</div></div>`).join('')}</div></div>` : '';
  return `${topbar()}<h1>${t('next')}</h1>${sessionBox}${eligBox}${myStatsCard()}${photoCard()}${jerseyCard()}${hist}${news}`;
}

function scanView(){
  return `${topbar()}<h1>${t('scan')}</h1>
  <div class="card"><video id="cam" playsinline muted style="width:100%;border-radius:8px;background:#000;display:${camStream?'block':'none'}"></video>
    <canvas id="cv" hidden></canvas>
    <button class="btn" data-act="startCam" style="margin-top:${camStream?'12px':'0'}">${t(camStream?'camRestart':'camStart')}</button>
    <div id="scanMsg" class="msg ${scanOk?'ok':''}">${esc(scanMsg)}</div></div>
  <div class="card"><form id="cf"><label for="code">${t('codeManual')}</label><input id="code" autocomplete="off" autocapitalize="off" required>
    <button class="btn ghost">${t('send')}</button></form></div>`;
}

function setScanMsg(text, good){
  scanMsg = text; scanOk = !!good;
  const el = $('scanMsg'); if(el){ el.textContent = text; el.className = 'msg ' + (good ? 'ok' : ''); }
}

async function startCam(){
  stopCam();
  if(!navigator.mediaDevices?.getUserMedia){ return setScanMsg(t('camNone'), false); }
  try{
    camStream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:'environment' } });
  }catch(err){ camStream = null; return setScanMsg(t('camDenied'), false); }
  setScanMsg('', false);
  render();                                   // shows the <video>; render() re-attaches the stream
  camTimer = setInterval(scanFrame, 250);
}

function attachCam(){
  const v = $('cam'); if(!v || !camStream) return;
  v.srcObject = camStream; v.play().catch(() => {});
}

function stopCam(){
  if(camTimer){ clearInterval(camTimer); camTimer = null; }
  if(camStream){ camStream.getTracks().forEach(tr => tr.stop()); camStream = null; }
}

function scanFrame(){
  const v = $('cam'), c = $('cv');
  if(!v || !c || v.readyState < 2 || typeof jsQR === 'undefined') return;
  c.width = v.videoWidth; c.height = v.videoHeight;
  const ctx = c.getContext('2d', { willReadFrequently:true });
  ctx.drawImage(v, 0, 0, c.width, c.height);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const code = jsQR(img.data, img.width, img.height);
  if(code?.data){ stopCam(); submitToken(code.data.trim()); }
}

async function submitToken(tok){
  const r = await sb.rpc('scan_checkin', { p_token:tok });
  if(r.error){
    const m = r.error.message;
    setScanMsg(m.includes('already_checked_in') ? t('errDup') : m.includes('invalid_or_expired_qr') ? t('errQr') : m.includes('not_a_team_member') ? t('errMember') : m.includes('not_in_this_squad') ? t('errSquad') : m, false);
  } else {
    setScanMsg(t('scanDone') + ' ' + t(r.data), true);
    await refreshPlayer();
  }
  render();
}

function leaveView(){
  const open = pSessions.filter(s => s.status === 'scheduled');
  const form = open.length ? `<form id="lv"><label for="ls">${t('sessionPick')}</label>
    <select id="ls" style="width:100%;padding:10px">${open.map(s => `<option value="${esc(s.id)}">${esc(s.title)} - ${fmt(s.starts_at)}</option>`).join('')}</select>
    <label for="lr">${t('reasonLeave')}</label><input id="lr" required maxlength="200">
    <button class="btn">${t('sendLeave')}</button></form>` : `<div class="mut">${t('noSession')}</div>`;
  return `${topbar()}<h1>${t('leaveTab')}</h1><div class="card">${form}${msg?`<div class="msg">${esc(msg)}</div>`:''}</div>
  <div class="card"><div style="font-weight:600;margin-bottom:6px">${t('myLeaves')}</div><div class="list">${pLeaves.length ? pLeaves.map(l =>
    `<div><div class="row"><span>${esc(l.training_sessions?.title||'-')}</span><span class="tag ${l.status==='pending'?'p':l.status==='approved'?'a':''}">${t('lv_'+l.status)}</span></div>
    <div class="mut">${esc(l.reason)}${l.decision_note?' / '+esc(l.decision_note):''}</div></div>`).join('') : `<div class="mut">${t('empty')}</div>`}</div></div>`;
}

async function handleLeave(e){
  const session_id = $('ls').value, reason = $('lr').value.trim();
  e.target.querySelector('.btn').disabled = true;
  const r = await sb.from('leave_requests').insert({ player_id:me.playerId, session_id, reason });
  if(r.error){
    const m = r.error.message;
    msg = m.includes('too_late') ? t('errLate') : m.includes('not_for_your_squad') ? t('errSquad') : r.error.code === '23505' ? t('errDupLeave') : m;
    return render();
  }
  msg = ''; await refreshPlayer(); render();
}

function handleCode(){
  const tok = $('code').value.trim();
  if(tok) submitToken(tok);
}

function playerView(){
  return view === 'matches' ? pMatchesView() : view === 'team' ? teamView() : view === 'scan' ? scanView() : view === 'leave' ? leaveView() : playerHome();
}

// Redraw the jersey while the player types (no full re-render, so the keyboard stays open).
function updateJerseyPreview(){
  const el = $('jprev'); if(!el) return;
  el.innerHTML = jerseySVG($('jn').value, $('jt').value);
}
