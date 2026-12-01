// Coach screens: home (next session, eligibility) and check-in (QR + live roster).
function sessionCard(){
  if(!sess) return `<div class="card mut">${t('noSession')}</div>`;
  const open = sess.status === 'checkin_open';
  return `<div class="card"><div class="row"><div><div style="font-weight:600">${esc(sess.title)}</div>
    <div class="mut">${fmt(sess.starts_at)} - ${hm(sess.ends_at)}${sess.location?', '+esc(sess.location):''}${sess.squad_id?' · '+esc(sqName(sess.squad_id)):''}</div></div>
    <span class="tag ${open?'on':''}">${open?t('openS'):t('schedS')}</span></div>
    ${canRun()?`<button class="btn" data-act="${open?'goCheck':'open'}">${open?t('cont'):t('openCI')}</button>`:''}</div>`;
}

function newForm(){
  if(!canRun()) return '';
  if(!showNew) return `<button class="btn ghost" data-act="toggleNew" style="margin-top:0;margin-bottom:12px">${t('newS')}</button>`;
  return `<div class="card"><form id="ns"><label for="st">${t('title')}</label><input id="st" required maxlength="80">
    <label for="ss">${t('start')}</label><input id="ss" type="datetime-local" required>
    <label for="se">${t('end')}</label><input id="se" type="datetime-local" required>
    <label for="sl">${t('place')}</label><input id="sl" maxlength="80">
    <label for="sq">${t('squad')}</label><select id="sq" style="width:100%;padding:10px"><option value="">${t('allSquads')}</option>${squads.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select>
    <button class="btn">${t('save')}</button></form>${msg?`<div class="msg">${esc(msg)}</div>`:''}</div>`;
}

async function handleNewSession(e){
  const row = {
    title: $('st').value.trim(),
    starts_at: new Date($('ss').value).toISOString(),
    ends_at: new Date($('se').value).toISOString(),
    location: $('sl').value.trim() || null,
    squad_id: $('sq').value || null,
    created_by: me.id
  };
  e.target.querySelector('.btn').disabled = true;
  const r = await apiAddSession(row);
  if(r.error){ msg = r.error.message; return render(); }
  msg = ''; showNew = false;
  await refreshStaff();
  render();
}

function homeView(){
  const pcts = elig.filter(x => x.pct != null).map(x => Number(x.pct));
  const avg = pcts.length ? Math.round(pcts.reduce((a,b) => a+b, 0) / pcts.length) + '%' : '-';
  const rows = elig.slice().sort((a,b) => (a.status==='eligible') - (b.status==='eligible'));
  return `${topbar()}<h1>${t('next')}</h1>${sessionCard()}${newForm()}
  <div class="grid"><div class="card"><div class="mut">${t('attMonth')}</div><div class="big">${avg}</div></div>
  <div class="card" ${canRun() ? 'data-view="leave" style="cursor:pointer"' : ''}><div class="mut">${t('leaveP')}</div><div class="big">${leaveCnt}</div></div></div>
  <div class="card"><div style="font-weight:600;margin-bottom:6px">${t('elig')}</div><div class="list">${rows.length ? rows.map(x =>
    `<div class="row"><span>${esc(x.players?.profiles?.full_name||'-')}</span><span class="s-${esc(x.status)}">${t(x.status==='pending'?'pendE':x.status)}${x.pct!=null?' '+x.pct+'%':''}</span></div>`).join('') : `<div class="mut">${t('empty')}</div>`}</div></div>`;
}

function checkView(){
  const open = sess?.status === 'checkin_open';
  const top = open
    ? `<div class="card qr"><div id="qr"></div><div class="mut">${t('refresh')} <b id="left">${left}</b> ${t('sec')}</div><div class="bar"><i id="bar" style="width:${left/30*100}%"></i></div></div>`
    : `<div class="card mut">${closedNote?t('closedMsg'):''}</div>${sessionCard()}`;
  return `${topbar()}<h1>${esc(sess?.title||t('check'))}</h1>${top}
  ${open?`<div class="grid" id="cnt"></div><div class="card"><div class="list" id="roster"></div><p class="mut" style="margin-top:8px">${t('hint')}</p></div>
  <button class="btn" data-act="close" style="margin-top:0">${t('closeCI')}</button>`:''}`;
}

function renderRoster(){
  const el = $('roster'); if(!el) return;
  const count = s => roster.filter(r => r.status === s).length;
  $('cnt').innerHTML = ['present','late','leave','waiting'].map(k => `<div class="card"><div class="mut">${t(k)}</div><div class="big s-${k}">${count(k)}</div></div>`).join('');
  el.innerHTML = roster.length ? roster.map(r => `<div><div class="row" data-edit="${esc(r.id)}" style="cursor:pointer"><span>${esc(r.name)}</span><span class="s-${r.status}">${t(r.status)} ${r.time}</span></div>
    ${editing===r.id?`<div class="edit">${['present','late','leave','absent'].map(k=>`<button data-set="${k}">${t(k)}</button>`).join('')}</div>`:''}</div>`).join('') : `<div class="mut">${t('empty')}</div>`;
}

function drawQR(){
  const el = $('qr'); if(!el || !token || typeof QRCode === 'undefined') return;
  el.innerHTML = '';
  new QRCode(el, { text:token, width:160, height:160, correctLevel:QRCode.CorrectLevel.M });
}
