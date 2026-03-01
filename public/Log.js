// Password toggle
const eyeBtn = document.getElementById('eyeBtn');
const loginPass = document.getElementById('loginPass');
if (eyeBtn && loginPass) {
  eyeBtn.addEventListener('click', () => {
    const h = loginPass.type === 'password';
    loginPass.type = h ? 'text' : 'password';
    eyeBtn.innerHTML = h
      ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
      : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
  });
}

// Login form
const loginForm = document.getElementById('loginForm');
if (loginForm) {
  const btn = loginForm.querySelector('button[type="submit"]');

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPass').value;
    const remember = document.getElementById('rememberMe').checked;

    btn.textContent = 'Входим...';
    btn.disabled = true;

    try {
      const data = await api.post('/api/login', { email, password });
      localStorage.setItem('token', data.token);
      localStorage.setItem('currentUser', JSON.stringify(data.user));
      if (remember) localStorage.setItem('savedEmail', email);
      window.location.href = 'Main.html';
    } catch (err) {
      showErr(err.message);
      btn.textContent = 'Войти в аккаунт';
      btn.disabled = false;
    }
  });

  const saved = localStorage.getItem('savedEmail');
  if (saved) {
    const inp = document.getElementById('loginEmail');
    if (inp) { inp.value = saved; document.getElementById('rememberMe').checked = true; }
  }

  function showErr(msg) {
    let el = document.getElementById('loginError');
    if (!el) {
      el = document.createElement('div');
      el.id = 'loginError';
      el.style.cssText = 'padding:10px 14px;background:rgba(255,77,109,0.1);border:1px solid rgba(255,77,109,0.3);border-radius:8px;font-size:0.85rem;color:#ff4d6d';
      btn.before(el);
    }
    el.textContent = '⚠️ ' + msg;
    setTimeout(() => el.remove(), 4000);
  }
}

// Social buttons — заглушка
document.querySelectorAll('.social-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    showToastMsg(`Вход через ${btn.textContent.trim()} пока недоступен — используй email`);
  });
});

function showToastMsg(msg) {
  const t = document.createElement('div');
  t.textContent = msg;
  Object.assign(t.style, {
    position:'fixed',bottom:'24px',left:'50%',transform:'translateX(-50%)',
    background:'#1e1e35',border:'1px solid rgba(255,255,255,0.08)',color:'#f0f0ff',
    padding:'12px 20px',borderRadius:'10px',fontSize:'0.85rem',zIndex:'9999',
    boxShadow:'0 8px 32px rgba(0,0,0,0.3)',whiteSpace:'nowrap',
  });
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}
