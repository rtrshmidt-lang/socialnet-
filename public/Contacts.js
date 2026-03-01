const contactForm = document.getElementById('contactForm');
const formSuccess = document.getElementById('formSuccess');
if (contactForm) {
  contactForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = contactForm.querySelector('button[type="submit"]');
    const origText = btn.innerHTML;
    btn.innerHTML = 'Отправляем... ⏳';
    btn.disabled = true;
    setTimeout(() => {
      formSuccess?.classList.remove('hidden');
      contactForm.reset();
      btn.innerHTML = origText;
      btn.disabled = false;
    }, 1200);
  });
}

// Social links - открываем в новой вкладке (заглушки)
document.querySelectorAll('.social-link').forEach(link => {
  link.addEventListener('click', (e) => {
    if (link.getAttribute('href') === '#') {
      e.preventDefault();
      const name = link.textContent.trim();
      alert(`Ссылка на ${name} будет добавлена в следующей версии!`);
    }
  });
});
