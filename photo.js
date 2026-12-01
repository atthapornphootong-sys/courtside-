// Player photos. Stored in a PRIVATE bucket; the app asks for short-lived signed links.
// Photos are shrunk to a 480px square JPEG in the browser before upload (small, and strips camera metadata).
let photoMsg = '', photoOk = false;

async function loadPhotoUrls(){
  const paths = [...new Set(cards.map(c => c.photo_url).filter(Boolean))];
  photoUrls = {};
  if(!paths.length) return;
  const r = await sb.storage.from('player-photos').createSignedUrls(paths, 3600);
  (r.data || []).forEach(x => { if(x.signedUrl) photoUrls[x.path] = x.signedUrl; });
}

async function loadBitmap(file){
  if(window.createImageBitmap){ try{ return await createImageBitmap(file); }catch(e){ /* fall back below */ } }
  return new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = URL.createObjectURL(file); });
}

async function resizeImage(file, size = 480){
  const bmp = await loadBitmap(file);
  const w = bmp.naturalWidth || bmp.width, h = bmp.naturalHeight || bmp.height, s = Math.min(w, h);
  const c = document.createElement('canvas'); c.width = c.height = size;
  c.getContext('2d').drawImage(bmp, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size);
  return new Promise(res => c.toBlob(res, 'image/jpeg', 0.85));
}

function photoCard(){
  const mine = cards.find(c => c.player_id === me.playerId);
  const url = mine?.photo_url ? photoUrls[mine.photo_url] : null;
  return `<div class="card"><div style="font-weight:600;margin-bottom:10px">${t('photo')}</div>
    <div class="row" style="justify-content:flex-start;gap:14px;align-items:flex-start">
      <div class="avatar">${url ? `<img src="${esc(url)}" alt="">` : `<span>${esc(initials(me.name))}</span>`}</div>
      <div><button class="sm go" data-act="pickPhoto">${t('photoPick')}</button><input id="pf" type="file" accept="image/*" hidden>
        <div class="mut" style="margin-top:6px">${t('photoTip')}</div></div></div>
    ${photoMsg ? `<div class="msg ${photoOk ? 'ok' : ''}">${esc(photoMsg)}</div>` : ''}</div>`;
}

async function handlePhoto(input){
  const file = input.files && input.files[0]; if(!file) return;
  photoMsg = t('photoBusy'); photoOk = true; render();
  try{
    const blob = await resizeImage(file);
    const old = cards.find(c => c.player_id === me.playerId)?.photo_url;
    const path = me.playerId + '/' + Date.now() + '.jpg';
    const up = await sb.storage.from('player-photos').upload(path, blob, { contentType:'image/jpeg' });
    if(up.error) throw up.error;
    const r = await sb.rpc('set_my_photo', { p_path:path });
    if(r.error) throw r.error;
    if(old) sb.storage.from('player-photos').remove([old]);
    await refreshPlayer();
    photoMsg = t('photoSaved'); photoOk = true;
  }catch(err){
    photoMsg = t('photoErr') + ' ' + (err.message || err); photoOk = false;
  }
  render();
}
