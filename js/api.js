// Everything that talks to Supabase lives here.
async function load(){
  const { data:{ session } } = await sb.auth.getSession();
  if(!session){ me = null; return render(); }
  const uid = session.user.id;
  const [p, pl] = await Promise.all([
    sb.from('profiles').select('role,full_name').eq('id', uid).maybeSingle(),
    sb.from('players').select('id, member_status, squad_id').eq('profile_id', uid).maybeSingle()
  ]);
  me = { id:uid, role:p.data?.role, name:p.data?.full_name, status:pl.data?.member_status, playerId:pl.data?.id, squadId:pl.data?.squad_id };
  if(!landed){ landed = true; if(isStaff()) view = 'team'; }
  await refresh();
  render();
}

// Load whatever data this account is allowed to see.
async function refresh(){
  if(isStaff()) await refreshStaff();
  else if(me?.status === 'active') await refreshPlayer();
}

async function refreshStaff(){
  let s = await sb.from('training_sessions').select('*').eq('status','checkin_open').order('starts_at').limit(1).maybeSingle();
  if(!s.data) s = await sb.from('training_sessions').select('*').eq('status','scheduled').gte('ends_at', new Date().toISOString()).order('starts_at').limit(1).maybeSingle();
  sess = s.data || null;
  const d = new Date();
  const month = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-01';
  const [m, e, l, sq, rc] = await Promise.all([
    sb.from('players').select('id, profile_id, member_status, profiles(full_name, phone, role)').order('created_at',{ascending:false}),
    sb.from('monthly_eligibility').select('pct,status,reason,players(profiles(full_name))').eq('month', month),
    sb.from('leave_requests').select('id',{count:'exact',head:true}).eq('status','pending'),
    sb.from('squads').select('id,name').order('sort_order'),
    sb.rpc('roster_cards')
  ]);
  squads = sq.data || []; cards = rc.data || [];
  await loadPhotoUrls();
  await loadMatches();
  if(canRun()) await loadTSessions();
  if(canRun()){
    const lv = await sb.from('leave_requests').select('id,status,reason,decision_note,players(profiles(full_name)),training_sessions(title,starts_at)').order('requested_at',{ascending:false}).limit(50);
    leaves = lv.data || [];
  }
  members = (m.data||[]).sort((a,b) => (b.member_status==='pending') - (a.member_status==='pending'));
  elig = e.data || [];
  leaveCnt = l.count || 0;
  if(sess?.status === 'checkin_open') await loadRoster();
}

async function loadRoster(){
  if(!sess) return;
  let pq = sb.from('players').select('id, profiles(full_name)').eq('member_status','active');
  if(sess.squad_id) pq = pq.eq('squad_id', sess.squad_id);
  const [pl, at] = await Promise.all([
    pq,
    sb.from('attendance').select('player_id,status,scanned_at').eq('session_id', sess.id)
  ]);
  const byPlayer = {};
  (at.data||[]).forEach(a => byPlayer[a.player_id] = a);
  roster = (pl.data||[]).map(p => {
    const a = byPlayer[p.id];
    return { id:p.id, name:p.profiles?.full_name || '-', status:a?.status || 'waiting', time:a?.scanned_at ? hm(a.scanned_at) : '' };
  });
}

async function rotate(){
  if(!sess || sess.status !== 'checkin_open') return;
  const r = await sb.rpc('rotate_checkin_token', { p_session:sess.id });
  if(r.data){ token = r.data; left = 30; drawQR(); }
}

const apiOpenCheckin  = () => sb.rpc('open_checkin',  { p_session:sess.id });
const apiCloseCheckin = () => sb.rpc('close_checkin', { p_session:sess.id });
const apiEditAttendance = (player, status, why) => sb.rpc('edit_attendance', { p_session:sess.id, p_player:player, p_status:status, p_reason:why });
const apiSetMemberStatus = (id, s) => sb.from('players').update({ member_status:s }).eq('id', id);
const apiSetRole = (profileId, role) => sb.from('profiles').update({ role }).eq('id', profileId);
const apiDeleteMember = profileId => sb.rpc('delete_member', { p_profile:profileId });
const apiSetSquad = (playerId, squadId) => sb.from('players').update({ squad_id:squadId }).eq('id', playerId);
const apiAddSession = row => sb.from('training_sessions').insert(row);
