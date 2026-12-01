// Login and register screen.
function authView(){
  return `<p class="mut" style="letter-spacing:.22em;text-transform:uppercase;margin-top:8px">Play hard · Stay Homeless</p><h1>${mode==='login'?t('login'):t('reg')}</h1><div class="card">
  <div class="tabs"><button data-mode="login" class="${mode==='login'?'on':''}">${t('login')}</button><button data-mode="reg" class="${mode==='reg'?'on':''}">${t('reg')}</button></div>
  <form id="f">
    ${mode==='reg'?`<label for="n">${t('name')}</label><input id="n" autocomplete="name" required maxlength="120" value="${esc(keep.n)}">
    <label for="ph">${t('phone')}</label><input id="ph" type="tel" autocomplete="tel" maxlength="30" value="${esc(keep.ph)}">`:''}
    <label for="e">${t('email')}</label><input id="e" type="email" autocomplete="email" required value="${esc(keep.e)}">
    <label for="pw">${t('pw')}</label><input id="pw" type="password" autocomplete="${mode==='login'?'current-password':'new-password'}" required minlength="8">
    <button class="btn">${mode==='login'?t('login'):t('reg')}</button>
  </form>${msg?`<div class="msg ${ok?'ok':''}">${esc(msg)}</div>`:''}</div>`;
}

async function handleAuth(e){
  msg = ''; ok = false;
  // Read every field BEFORE any re-render, because render() rebuilds the inputs.
  const email = $('e').value.trim(), password = $('pw').value;
  const full_name = $('n') ? $('n').value.trim() : '';
  const phone = $('ph') ? $('ph').value.trim() : '';
  keep = { n:full_name, ph:phone, e:email };
  if(mode==='reg' && !full_name){ msg = t('noName'); return render(); }
  if(password.length < 8){ msg = t('short'); return render(); }
  const sub = e.target.querySelector('.btn'); if(sub) sub.disabled = true;
  const res = mode==='login'
    ? await sb.auth.signInWithPassword({ email, password })
    : await sb.auth.signUp({ email, password, options:{ data:{ full_name, phone } } });
  if(res.error){
    msg = mode==='reg' ? res.error.message : /not confirmed/i.test(res.error.message) ? t('unconf') : t('wrong');
    return render();
  }
  if(mode==='reg' && !res.data.session){ msg = t('checkMail'); ok = true; mode = 'login'; return render(); }
  keep = {};
  load();
}
