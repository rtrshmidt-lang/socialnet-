// Intro splash
window.addEventListener('load', () => {
  const intro = document.getElementById('intro');
  const app = document.getElementById('app');
  setTimeout(() => {
    if (intro) intro.style.display = 'none';
    if (app) app.classList.add('show');
  }, 2500);
});

// Scroll animations
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) entry.target.classList.add('visible');
  });
}, { threshold: 0.1 });
document.querySelectorAll('.fade-up').forEach(el => observer.observe(el));
