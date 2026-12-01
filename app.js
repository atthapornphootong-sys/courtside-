// Puts the screens together: render, click/submit handling, timers, start-up.
// Bottom bar on phones shows the main pages plus "More"; wide screens show everything in the side bar.
function navSets(){
  if(isStaff()) return {
    pri: [['team', t('players')], ['home', t('home')], ...(canRun() ? [['check', t('check')]] : []), ['matches', t('matches')]],
    sec: [...(canRun() ? [['leave', t('leaveMgr')], ['tstats', t('tstats')]] : []), ['jersey', t('jerseys')], ['members', t('members')]]
  };
  if(me && me.status === 'active') return { pri:[['home', t('home')], ['team', t('players')], ['matches', t('matches')], ['scan', t('scan')], ['leave', t('leaveTab')]], sec:[] };
  return null;
}

function moreView(){
  return `${topbar()}<h1>${t('more')}</h1><div class="card list">${navSets().sec.map(([v, l]) =>
    `<div><button class="sm" data-view="${v}" style="width:100%;text-align:left;padding:12px">${l}</button></div>`).join('')}</div>`;
}

function render(){
  document.documentElement.lang = lang;
  document.documentElement.dataset.theme = theme;
  $('bLang').textContent = lang === 'th' ? 'TH' : 'EN';
  $('bTheme').textContent = theme === 'dark' ? 'Light' : 'Dark';

  if(view !== 'scan') stopCam();
  const sets = navSets(), nav = $('nav');
  nav.hidden = !sets;
  if(sets){
    const btn = ([v, l], cls = '') => `<button data-view="${v}" class="${view === v ? 'on' : ''} ${cls}">${l}</button>`;
    const inSec = view === 'more' || sets.sec.some(([v]) => v === view);
    nav.innerHTML = sets.pri.map(x => btn(x)).join('') + sets.sec.map(x => btn(x, 'sec')).join('')
      + (sets.sec.length ? `<button data-view="more" class="moreb ${inSec ? 'on' : ''}">${t('more')}</button>` : '');
  }

  let h;
  if(!me) h = authView();
  else if(isStaff()) h = view==='check' && canRun() ? checkView() : view==='members' ? membersView() : view==='team' ? teamView() : view==='jersey' ? jerseyListView() : view==='matches' ? (curMatch ? matchDetailView() : matchesView()) : view==='leave' && canRun() ? leaveAdminView() : view==='tstats' && canRun() ? tsView() : view==='more' ? moreView() : homeView();
  else if(me.status === 'active') h = playerView();
  else h = `${topbar()}<h1>${t('wait')}</h1><div class="card">${t('waitTxt')}<button class="btn ghost" data-act="re">${t('recheck')}</button></div>`;
  $('app').innerHTML = h;
  $('app').className = view === 'team' ? 'wide' : 'narrow';
  if(view === 'team') renderGrid();
  if(view === 'scan' && camStream) attachCam();

  if(view === 'check' && sess?.status === 'checkin_open'){
    if(token) drawQR(); else rotate();
    renderRoster();
  }
}

document.addEventListener('submit', e => {
  e.preventDefault();
  if(e.target.id === 'ns') return handleNewSession(e);
  if(e.target.id === 'f') return handleAuth(e);
  if(e.target.id === 'lv') return handleLeave(e);
  if(e.target.id === 'jf') return handleJersey(e);
  if(e.target.id === 'nm') return handleNewMatch(e);
  if(e.target.id === 'cf') return handleCode(e);
});

document.addEventListener('click', async e => {
  const g = e.target.closest('[data-tab],[data-mode],[data-act],[data-view],[data-edit],[data-set],#bLang,#bTheme');
  if(!g || g.tagName === 'SELECT') return;
  const a = g.dataset.act;

  if(g.id === 'bLang') lang = lang === 'th' ? 'en' : 'th';
  else if(g.id === 'bTheme') theme = theme === 'dark' ? 'light' : 'dark';
  else if(g.dataset.mode){ mode = g.dataset.mode; msg = ''; }
  else if(g.dataset.tab){ tab = g.dataset.tab; }
  else if(g.dataset.view){ view = g.dataset.view; curMatch = null; curTS = null; msg = ''; closedNote = false; if(view !== 'check') editing = null; if(view !== 'scan') stopCam(); await refresh(); }
  else if(a === 'startCam') return startCam();
  else if(a === 'del') return handleDelete(g);
  else if(a === 'out'){ stopCam(); await sb.auth.signOut(); me = null; members = []; token = ''; sess = null; view = 'home'; landed = false; msg = ''; }
  else if(a === 're') return load();
  else if(a === 'toggleNew'){ showNew = true; msg = ''; }
  else if(a === 'goCheck'){ view = 'check'; }
  else if(a === 'open'){
    const r = await apiOpenCheckin();
    if(r.error) return alert(r.error.message);
    token = r.data; left = 30; closedNote = false; view = 'check';
    await refreshStaff();
  }
  else if(a === 'close'){
    if(!confirm(t('confirmClose'))) return;
    const r = await apiCloseCheckin();
    if(r.error) return alert(r.error.message);
    token = ''; roster = []; editing = null; closedNote = true;
    await refreshStaff();
  }
  else if(a === 'set'){
    const r = await apiSetMemberStatus(g.dataset.id, g.dataset.s);
    if(r.error) return alert(r.error.message);
    await refreshStaff();
  }
  else if(a === 'toggleNewM'){ showNewM = true; mmsg = ''; }
  else if(a === 'openMatch') return openMatch(g.dataset.id);
  else if(a === 'matchBack'){ curMatch = null; }
  else if(a === 'rost') return toggleRoster(g);
  else if(a === 'saveMatch') return saveMatchResult();
  else if(a === 'cancelMatch') return cancelMatch();
  else if(a === 'tsOpen') return openTS(g.dataset.id);
  else if(a === 'tsBack'){ curTS = null; }
  else if(a === 'tsSave') return saveTS();
  else if(a === 'pRoster') return togglePlayerRoster(g.dataset.id);
  else if(a === 'pickPhoto'){ $('pf').click(); return; }
  else if(a === 'lvYes' || a === 'lvNo'){
    let note = null;
    if(a === 'lvNo'){ note = prompt(t('leaveNote'), ''); if(note === null) return; }
    const r = await sb.rpc('decide_leave', { p_request:g.dataset.id, p_approve:a === 'lvYes', p_note:note || null });
    if(r.error) return alert(r.error.message);
    await refreshStaff();
  }
  else if(g.dataset.edit){ editing = editing === g.dataset.edit ? null : g.dataset.edit; renderRoster(); return; }
  else if(g.dataset.set){
    const why = prompt(t('reason'), ''); if(why === null) return;
    const r = await apiEditAttendance(editing, g.dataset.set, why || '-');
    if(r.error) return alert(r.error.message);
    editing = null; await loadRoster(); renderRoster(); return;
  }
  render();
});

document.addEventListener('input', e => {
  if(e.target.id === 'q'){ q = e.target.value; renderGrid(); }
  if(e.target.id === 'jn' || e.target.id === 'jt') updateJerseyPreview();
  if(e.target.dataset.tstat){ const [pid, f] = e.target.dataset.tstat.split('|'); (tDraft[pid] = tDraft[pid] || {})[f] = e.target.value; }
  if(e.target.dataset.stat){ const [pid, f] = e.target.dataset.stat.split('|'); (mDraft[pid] = mDraft[pid] || {})[f] = e.target.value; }
});

document.addEventListener('change', e => {
  if(e.target.dataset.act === 'role') handleRoleChange(e.target);
  if(e.target.dataset.act === 'squad') handleSquad(e.target);
  if(e.target.id === 'pf') handlePhoto(e.target);
});

// Once per second: count down the QR; every 4 seconds refresh the roster.
setInterval(async () => {
  if(view !== 'check' || sess?.status !== 'checkin_open' || !me) return;
  left--; tick++;
  if(left <= 0) rotate();
  const l = $('left'), b = $('bar');
  if(l) l.textContent = Math.max(left, 0);
  if(b) b.style.width = Math.max(left, 0) / 30 * 100 + '%';
  if(tick % 4 === 0 && editing === null){ await loadRoster(); renderRoster(); }
}, 1000);

sb.auth.onAuthStateChange(ev => { if(ev === 'SIGNED_OUT'){ me = null; render(); } });
load();
