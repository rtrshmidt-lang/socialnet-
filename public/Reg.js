// ═══════════════════════════════════════
// INTERESTS
// ═══════════════════════════════════════
const interestBtns = document.querySelectorAll('.interest-btn');
const selectedCountEl = document.getElementById('selectedCount');
let selectedInterests = [];

interestBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    btn.classList.toggle('selected');
    const interest = btn.dataset.interest;
    if (btn.classList.contains('selected')) selectedInterests.push(interest);
    else selectedInterests = selectedInterests.filter(i => i !== interest);
    updateCount();
  });
});

function updateCount() {
  if (!selectedCountEl) return;
  const count = selectedInterests.length;
  selectedCountEl.classList.toggle('enough', count >= 3);
  selectedCountEl.textContent = count >= 3
    ? `✓ Выбрано: ${count} интереса`
    : `Выбрано: ${count} / мин. 3`;
}

// ═══════════════════════════════════════
// REGISTER
// ═══════════════════════════════════════
const registerForm = document.getElementById('registerForm');
if (registerForm) {
  const submitBtn = registerForm.querySelector('button[type="submit"]');

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (selectedInterests.length < 3) { showErr('Выбери хотя бы 3 интереса 🎯'); return; }

    const inputs = registerForm.querySelectorAll('input');
    const name = inputs[0].value.trim();
    const email = inputs[2].value.trim();
    const password = inputs[3].value;
    const confirm = inputs[4].value;

    if (password !== confirm) { showErr('Пароли не совпадают'); return; }
    if (password.length < 6) { showErr('Пароль минимум 6 символов'); return; }

    submitBtn.textContent = 'Создаём аккаунт...';
    submitBtn.disabled = true;
    try {
      const data = await api.post('/api/register', { name, email, password, interests: selectedInterests });
      localStorage.setItem('token', data.token);
      localStorage.setItem('currentUser', JSON.stringify(data.user));
      window.location.href = 'Main.html';
    } catch (err) {
      showErr(err.message);
      submitBtn.textContent = 'Создать аккаунт';
      submitBtn.disabled = false;
    }
  });

  function showErr(msg) {
    let el = document.getElementById('regError');
    if (!el) {
      el = document.createElement('div');
      el.id = 'regError';
      el.style.cssText = 'padding:10px 14px;background:rgba(255,77,109,0.1);border:1px solid rgba(255,77,109,0.3);border-radius:8px;font-size:0.85rem;color:#ff4d6d;margin-top:-4px';
      submitBtn.before(el);
    }
    el.textContent = '⚠️ ' + msg;
    setTimeout(() => el.remove(), 4000);
  }
}

document.querySelectorAll('a[href="#register"]').forEach(a => {
  a.addEventListener('click', e => { e.preventDefault(); document.getElementById('register')?.scrollIntoView({behavior:'smooth'}); });
});
