// ═══════════════════════════════════════
// API CLIENT + SOCKET
// ═══════════════════════════════════════

// Автоопределение URL сервера
const SERVER_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  ? `http://${window.location.hostname}:3000`
  : window.location.origin; // на хостинге — тот же origin

window.API_URL = SERVER_URL;

// ── HTTP helpers ──
async function apiRequest(method, path, body) {
  const token = localStorage.getItem('token');
  const res = await fetch(SERVER_URL + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': 'Bearer ' + token } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Ошибка сервера');
  return data;
}

window.api = {
  get:    (path)        => apiRequest('GET',    path),
  post:   (path, body)  => apiRequest('POST',   path, body),
  put:    (path, body)  => apiRequest('PUT',    path, body),
  delete: (path)        => apiRequest('DELETE', path),
};

// ── Socket ──
window.socketReady = false;
window.sock = null;

function initSocket() {
  if (window.sock) return;
  const token = localStorage.getItem('token');
  if (!token) return;

  // Динамически грузим socket.io клиент с сервера
  const script = document.createElement('script');
  script.src = SERVER_URL + '/socket.io/socket.io.js';
  script.onload = () => {
    window.sock = io(SERVER_URL, { transports: ['websocket', 'polling'] });
    window.sock.on('connect', () => {
      window.sock.emit('auth', token);
      window.socketReady = true;
      document.dispatchEvent(new Event('socket_ready'));
    });
  };
  document.head.appendChild(script);
}

// ── Auth guard ──
window.requireAuth = function() {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('currentUser') || 'null');
  if (!token || !user) {
    window.location.href = 'Log.html';
    return false;
  }
  return user;
};

window.currentUser = () => JSON.parse(localStorage.getItem('currentUser') || 'null');

// Запускаем сокет если токен есть
if (localStorage.getItem('token')) initSocket();
