// Coach / admin: leave requests inbox. Approving or rejecting goes through the decide_leave database function,
// which also recalculates the player's monthly percentage if the session was already closed.
function leaveAdminView(){
  const pend = leaves.filter(l => l.status === 'pending'), done = leaves.filter(l => l.status !== 'pending');
  const row = l => `<div><div class="row"><span>${esc(l.players?.profiles?.full_name || '-')}</span>
    <span class="tag ${l.status === 'pending' ? 'p' : l.status === 'approved' ? 'a' : ''}">${t('lv_' + l.status)}</span></div>
    <div class="mut">${esc(l.training_sessions?.title || '-')}${l.training_sessions ? ' · ' + fmt(l.training_sessions.starts_at) : ''}</div>
    <div class="mut">${esc(l.reason)}${l.decision_note ? ' / ' + esc(l.decision_note) : ''}</div>
    ${l.status === 'pending' ? `<div style="margin-top:8px"><button class="sm go" data-act="lvYes" data-id="${esc(l.id)}">${t('approve')}</button> <button class="sm" data-act="lvNo" data-id="${esc(l.id)}">${t('reject')}</button></div>` : ''}</div>`;
  return `${topbar()}<h1>${t('leaveMgr')}</h1>
  <div class="card list">${pend.length ? pend.map(row).join('') : `<div class="mut">${t('empty')}</div>`}</div>
  ${done.length ? `<div class="card list">${done.map(row).join('')}</div>` : ''}`;
}
