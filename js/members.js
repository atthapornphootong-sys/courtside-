// Member list: approve or reject sign-ups, and (admin only) change roles.
function membersView(){
  const tag = s => `<span class="tag ${s==='pending'?'p':s==='active'?'a':''}">${t(s)}</span>`;
  const btns = m => m.member_status === 'pending'
    ? `<button class="sm go" data-act="set" data-id="${esc(m.id)}" data-s="active">${t('approve')}</button> <button class="sm" data-act="set" data-id="${esc(m.id)}" data-s="inactive">${t('reject')}</button>`
    : m.member_status === 'inactive' ? `<button class="sm" data-act="set" data-id="${esc(m.id)}" data-s="active">${t('restore')}</button>` : '';
  const delBtn = m => me.role === 'admin' && m.profile_id !== me.id && m.profiles?.role === 'player'
    ? ` <button class="sm" data-act="del" data-pid="${esc(m.profile_id)}" data-name="${esc(m.profiles?.full_name||'')}" style="color:var(--bad)">${t('del')}</button>` : '';
  const roleSel = m => me.role === 'admin' && m.profile_id !== me.id
    ? `<select data-act="role" data-pid="${esc(m.profile_id)}" aria-label="${t('role')}">${['player','coach','manager','admin'].map(r=>`<option ${m.profiles?.role===r?'selected':''}>${r}</option>`).join('')}</select>` : '';
  return `${topbar()}<h1>${t('members')}</h1><div class="card list">${members.length ? members.map(m => `<div>
    <div class="row"><div><div>${esc(m.profiles?.full_name||'-')}</div><div class="mut">${esc(m.profiles?.phone||'')}</div></div>${tag(m.member_status)}</div>
    <div class="row" style="margin-top:8px"><span>${btns(m)}${delBtn(m)}</span>${roleSel(m)}</div></div>`).join('') : `<div class="mut">${t('empty')}</div>`}</div>`;
}

async function handleDelete(g){
  const name = g.dataset.name || '';
  const typed = prompt(t('confirmDelType').replace('{name}', name || '-'), '');
  if(typed === null) return;
  if(typed.trim().toLowerCase() !== name.trim().toLowerCase()){ alert(t('delMismatch')); return; }
  const r = await apiDeleteMember(g.dataset.pid);
  if(r.error) return alert(t('errDel') + ' ' + r.error.message);
  await refreshStaff();
  render();
}

async function handleRoleChange(select){
  const r = await apiSetRole(select.dataset.pid, select.value);
  if(r.error) alert(r.error.message);
  await refreshStaff();
  render();
}
