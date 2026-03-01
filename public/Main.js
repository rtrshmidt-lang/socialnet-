// ═══════════════════════════════════════
// INIT — проверяем авторизацию
// ═══════════════════════════════════════
const me = requireAuth();
if (!me) throw new Error('not auth');

// ═══════════════════════════════════════
// NAVIGATION
// ═══════════════════════════════════════
const navItems = document.querySelectorAll('.nav-item[data-page]');
const pages = document.querySelectorAll('.page');

function showPage(pageId) {
  pages.forEach(p => p.classList.add('hidden'));
  const target = document.getElementById('page-' + pageId);
  if (target) {
    target.classList.remove('hidden');
    setTimeout(() => target.querySelectorAll('.fade-up').forEach(el => el.classList.add('visible')), 50);
  }
  navItems.forEach(n => n.classList.remove('active'));
  document.querySelector(`[data-page="${pageId}"]`)?.classList.add('active');
}

navItems.forEach(item => {
  item.addEventListener('click', e => { e.preventDefault(); const p = item.dataset.page; if (p) showPage(p); });
});

// ═══════════════════════════════════════
// PROFILE (загружаем из сервера)
// ═══════════════════════════════════════
function renderProfile(user) {
  ['sidebarName','profileDisplayName'].forEach(id => {
    const el = document.getElementById(id); if (el) el.textContent = user.name;
  });
  const inp = document.getElementById('profileNameInput'); if (inp) inp.value = user.name;
  ['sidebarAvatar','profileAvatar'].forEach(id => {
    const el = document.getElementById(id); if (el && user.avatar) el.src = user.avatar;
  });
}

renderProfile(me);

// Сохранение профиля
document.getElementById('saveProfileBtn')?.addEventListener('click', async () => {
  const name = document.getElementById('profileNameInput')?.value.trim();
  const interests = [...document.querySelectorAll('#page-profile .interest-btn.selected')]
    .map(b => b.dataset.interest);
  try {
    const updated = await api.put('/api/me', { name, interests });
    localStorage.setItem('currentUser', JSON.stringify(updated));
    renderProfile(updated);
    showToast('Профиль сохранён ✅');
  } catch (err) { showToast('Ошибка: ' + err.message); }
});

document.getElementById('avatarFile')?.addEventListener('change', async e => {
  const file = e.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const updated = await api.put('/api/me', { avatar: reader.result });
      localStorage.setItem('currentUser', JSON.stringify(updated));
      ['profileAvatar','sidebarAvatar'].forEach(id => { const el = document.getElementById(id); if (el) el.src = reader.result; });
      showToast('Аватар обновлён 📷');
    } catch {}
  };
  reader.readAsDataURL(file);
});

document.querySelectorAll('#page-profile .interest-btn').forEach(btn => {
  // Отмечаем текущие интересы
  if (me.interests?.includes(btn.dataset.interest)) btn.classList.add('selected');
  btn.addEventListener('click', () => btn.classList.toggle('selected'));
});

// ═══════════════════════════════════════
// MODAL SYSTEM
// ═══════════════════════════════════════
function openModal(id) { document.getElementById(id)?.classList.remove('hidden'); }
function closeModal(id) {
  const m = document.getElementById(id);
  if (m) { m.classList.add('hidden'); m.querySelectorAll('form').forEach(f => f.reset()); }
}

document.querySelectorAll('.modal-close, [data-modal]').forEach(btn => {
  btn.addEventListener('click', () => { if (btn.dataset.modal) closeModal(btn.dataset.modal); });
});
document.querySelectorAll('.modal-overlay').forEach(o => {
  o.addEventListener('click', e => { if (e.target === o) o.classList.add('hidden'); });
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => m.classList.add('hidden'));
});

// ═══════════════════════════════════════
// POSTS — ЛЕНТА
// ═══════════════════════════════════════
async function loadPosts() {
  try {
    const posts = await api.get('/api/posts');
    const container = document.querySelector('.posts');
    if (!container) return;
    container.innerHTML = '';
    posts.forEach(p => container.appendChild(createPostEl(p)));
  } catch (err) { console.error('Ошибка загрузки постов:', err); }
}

function createPostEl(p) {
  const div = document.createElement('div');
  div.className = 'post-card card fade-up visible';
  div.dataset.postId = p.id;
  div.innerHTML = `
    <div class="post-header">
      <img src="${p.authorAvatar || 'https://i.pravatar.cc/48?u=' + p.authorId}" class="avatar avatar-md" alt="">
      <div>
        <div class="post-author">${escHtml(p.authorName)}</div>
        <div class="post-meta">
          <span class="tag">${p.category}</span>
          <span class="post-time">${timeAgo(p.createdAt)}</span>
          ${p.compat > 0 ? `<span class="compat-label">${p.compat}% совместимость</span>` : ''}
        </div>
      </div>
    </div>
    <p class="post-text">${escHtml(p.text)}</p>
    ${p.tags?.length ? `<div class="post-tags">${p.tags.map(t=>`<span class="tag">${escHtml(t)}</span>`).join('')}</div>` : ''}
    <div class="post-actions">
      <button class="action-btn like-btn ${p.liked?'liked':''}" data-id="${p.id}">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="${p.liked?'#ff4d6d':'none'}" stroke="${p.liked?'#ff4d6d':'currentColor'}" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>
        <span class="like-count">${p.likeCount || 0}</span>
      </button>
      <button class="action-btn comment-btn" data-id="${p.id}">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
        <span>${p.comments?.length || 0}</span>
      </button>
    </div>
    <div class="comments-section hidden" id="comments-${p.id}">
      <div class="comment-list">${(p.comments||[]).map(c => renderComment(c)).join('')}</div>
      <form class="comment-form" data-post="${p.id}">
        <input type="text" placeholder="Написать комментарий..." />
        <button type="submit" class="btn btn-primary btn-sm">↵</button>
      </form>
    </div>
  `;

  // Лайк
  div.querySelector('.like-btn').addEventListener('click', async function() {
    try {
      const r = await api.post(`/api/posts/${p.id}/like`, {});
      const path = this.querySelector('svg path');
      this.classList.toggle('liked', r.liked);
      path.setAttribute('fill', r.liked ? '#ff4d6d' : 'none');
      path.setAttribute('stroke', r.liked ? '#ff4d6d' : 'currentColor');
      this.querySelector('.like-count').textContent = r.likeCount;
    } catch {}
  });

  // Комментарии
  div.querySelector('.comment-btn').addEventListener('click', () => {
    const sec = document.getElementById(`comments-${p.id}`);
    sec?.classList.toggle('hidden');
  });

  div.querySelector('.comment-form').addEventListener('submit', async e => {
    e.preventDefault();
    const input = e.target.querySelector('input');
    const text = input.value.trim();
    if (!text) return;
    try {
      const comment = await api.post(`/api/posts/${p.id}/comment`, { text });
      const list = document.querySelector(`#comments-${p.id} .comment-list`);
      list.insertAdjacentHTML('beforeend', renderComment(comment));
      input.value = '';
      const btn = div.querySelector('.comment-btn span');
      if (btn) btn.textContent = parseInt(btn.textContent) + 1;
    } catch {}
  });

  return div;
}

function renderComment(c) {
  return `
    <div class="comment-item" style="display:flex;gap:8px;padding:10px 0;border-top:1px solid var(--border)">
      <img src="${c.authorAvatar || 'https://i.pravatar.cc/32?u='+c.authorId}" class="avatar" style="width:28px;height:28px;flex-shrink:0" alt="">
      <div>
        <div style="font-size:0.8rem;font-weight:600;color:var(--accent2)">${escHtml(c.authorName)}</div>
        <div style="font-size:0.88rem;color:var(--text2);margin-top:2px">${escHtml(c.text)}</div>
      </div>
    </div>
  `;
}

// Кнопка создать пост
document.querySelectorAll('.btn').forEach(btn => {
  if (btn.textContent.trim() === '+ Создать пост') btn.addEventListener('click', () => openModal('modalPost'));
});

document.getElementById('formCreatePost')?.addEventListener('submit', async e => {
  e.preventDefault();
  const text = document.getElementById('postText').value.trim();
  const tags = document.getElementById('postTags').value.split(',').map(t=>t.trim()).filter(Boolean);
  const category = document.getElementById('postCategory').value;
  if (!text) return;
  try {
    await api.post('/api/posts', { text, category, tags });
    closeModal('modalPost');
    // Socket.io рассылает новый пост всем — loadPosts не нужен
  } catch (err) { showToast('Ошибка: ' + err.message); }
});

// Фильтры ленты
document.querySelectorAll('.feed-filters .filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.feed-filters .filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    // TODO: фильтрация по категории
  });
});

// ═══════════════════════════════════════
// SEARCH — реальные пользователи
// ═══════════════════════════════════════
const searchInput = document.getElementById('searchInput');
const searchResults = document.getElementById('searchResults');
let allUsers = [];

async function loadUsers() {
  try {
    allUsers = await api.get('/api/users');
    renderUsers(allUsers);
  } catch (err) { console.error(err); }
}

function renderUsers(users) {
  if (!searchResults) return;
  if (!users.length) {
    searchResults.innerHTML = '<p style="color:var(--text2);text-align:center;padding:40px">Пока никого нет 😔<br><small>Пригласи друзей зарегистрироваться!</small></p>';
    return;
  }
  searchResults.innerHTML = users.map(u => `
    <div class="user-card-big card fade-up visible" data-user-id="${u.id}">
      <div class="ucb-top">
        <img src="${u.avatar || 'https://i.pravatar.cc/72?u='+u.id}" class="avatar avatar-lg" alt="">
        <div class="compat-ring">${u.compat || 0}%</div>
      </div>
      <div class="ucb-name">${escHtml(u.name)}</div>
      <div style="font-size:0.78rem;color:var(--green);margin-bottom:4px">${u.online ? '● онлайн' : '○ оффлайн'}</div>
      <div class="ucb-tags">${(u.interests||[]).map(t=>`<span class="tag">${t}</span>`).join('')}</div>
      <div class="ucb-compat">
        <div class="compat-bar"><div class="compat-fill" style="width:${u.compat||0}%"></div></div>
        <span class="compat-label">${u.compat||0}% совместимость</span>
      </div>
      <div style="display:flex;gap:8px;margin-top:14px">
        <button class="btn btn-primary btn-sm msg-btn" style="flex:1;justify-content:center"
          data-uid="${u.id}" data-uname="${escHtml(u.name)}" data-uavatar="${u.avatar||''}">Написать</button>
        <button class="btn btn-outline btn-sm add-friend-btn" data-uid="${u.id}">+ Друг</button>
      </div>
    </div>
  `).join('');

  searchResults.querySelectorAll('.msg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      openChatWith(btn.dataset.uid, btn.dataset.uname, btn.dataset.uavatar);
      showPage('chats');
    });
  });

  searchResults.querySelectorAll('.add-friend-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      try {
        await api.post('/api/friends/request', { toId: btn.dataset.uid });
        btn.textContent = '✓ Запрос отправлен';
        btn.classList.replace('btn-outline','btn-ghost');
        btn.disabled = true;
        showToast('Запрос на дружбу отправлен 👋');
      } catch {}
    });
  });
}

if (searchInput) {
  searchInput.addEventListener('input', () => {
    const v = searchInput.value.toLowerCase();
    renderUsers(v ? allUsers.filter(u =>
      u.name.toLowerCase().includes(v) ||
      (u.interests||[]).some(i => i.toLowerCase().includes(v))
    ) : allUsers);
  });
}

// ═══════════════════════════════════════
// CHATS — реальные сообщения
// ═══════════════════════════════════════
const cwName = document.getElementById('cwName');
const cwAvatar = document.getElementById('cwAvatar');
const cwMessages = document.getElementById('cwMessages');
const cwForm = document.getElementById('cwForm');
const cwInput = document.getElementById('cwInput');
let activeChatUserId = null;

async function loadChats() {
  try {
    const chats = await api.get('/api/chats');
    const container = document.getElementById('chatItems');
    if (!container) return;
    // Сохраняем существующие
    const existing = [...container.querySelectorAll('.chat-item')].map(i => i.dataset.user);
    chats.forEach(chat => {
      if (!existing.includes(chat.partner.id)) {
        addChatToList(chat.partner.id, chat.partner.name, chat.partner.avatar || '', chat.lastMessage?.text || '', chat.unread);
      }
    });
  } catch {}
}

function addChatToList(uid, name, avatar, lastMsg, unread) {
  const existing = document.querySelector(`.chat-item[data-user-id="${uid}"]`);
  if (existing) {
    existing.querySelector('.ci-last').textContent = lastMsg;
    return;
  }
  const item = document.createElement('div');
  item.className = 'chat-item';
  item.dataset.userId = uid;
  item.dataset.user = name;
  item.dataset.img = avatar || `https://i.pravatar.cc/48?u=${uid}`;
  item.innerHTML = `
    <img src="${item.dataset.img}" class="avatar avatar-md" alt="">
    <div class="ci-content">
      <div class="ci-name">${escHtml(name)}</div>
      <div class="ci-last">${escHtml(lastMsg || 'Новый чат')}</div>
    </div>
    <div class="ci-meta">
      <span class="ci-time">сейчас</span>
      ${unread ? `<span class="ci-unread">${unread}</span>` : ''}
    </div>
  `;
  item.addEventListener('click', () => openChatWith(uid, name, item.dataset.img));
  document.getElementById('chatItems')?.prepend(item);
}

async function openChatWith(uid, name, avatar) {
  activeChatUserId = uid;
  if (cwName) cwName.textContent = name;
  if (cwAvatar) cwAvatar.src = avatar || `https://i.pravatar.cc/48?u=${uid}`;
  if (cwMessages) cwMessages.innerHTML = '<div style="text-align:center;color:var(--text2);padding:20px;font-size:0.82rem">Загрузка...</div>';

  document.querySelectorAll('.chat-item').forEach(i => i.classList.remove('active'));
  document.querySelector(`.chat-item[data-user-id="${uid}"]`)?.classList.add('active');

  // Отмечаем как прочитанные
  window.sock?.emit('mark_read', { fromId: uid });
  document.querySelector(`.chat-item[data-user-id="${uid}"] .ci-unread`)?.remove();

  try {
    const msgs = await api.get(`/api/messages/${uid}`);
    if (!cwMessages) return;
    cwMessages.innerHTML = '';
    if (!msgs.length) {
      cwMessages.innerHTML = `<div style="text-align:center;color:var(--text2);padding:20px;font-size:0.82rem">Начни общение 👋</div>`;
    } else {
      msgs.forEach(m => cwMessages.appendChild(createMsgEl(m)));
      cwMessages.scrollTop = cwMessages.scrollHeight;
    }
  } catch {}
}

function createMsgEl(msg) {
  const isMe = msg.fromId === me.id;
  const div = document.createElement('div');
  div.className = `cw-msg ${isMe ? 'me' : 'other'}`;
  div.innerHTML = isMe
    ? `<div class="cw-bubble">${escHtml(msg.text)}</div>`
    : `<img src="${msg.fromAvatar || 'https://i.pravatar.cc/28?u='+msg.fromId}" class="avatar" style="width:28px;height:28px" alt=""><div class="cw-bubble">${escHtml(msg.text)}</div>`;
  return div;
}

if (cwForm && cwMessages) {
  cwForm.addEventListener('submit', e => {
    e.preventDefault();
    const text = cwInput?.value.trim();
    if (!text || !activeChatUserId) return;

    // Сразу показываем своё сообщение
    const msgEl = document.createElement('div');
    msgEl.className = 'cw-msg me';
    msgEl.innerHTML = `<div class="cw-bubble">${escHtml(text)}</div>`;
    cwMessages.appendChild(msgEl);
    cwInput.value = '';
    cwMessages.scrollTop = cwMessages.scrollHeight;

    // Отправляем через сокет
    window.sock?.emit('send_message', { toId: activeChatUserId, text });

    // Обновляем превью в списке
    const item = document.querySelector(`.chat-item[data-user-id="${activeChatUserId}"]`);
    if (item) item.querySelector('.ci-last').textContent = text;
  });
}

// Новый чат из поиска
document.querySelectorAll('.btn').forEach(btn => {
  if (btn.textContent.trim() === '+ Новый') {
    btn.addEventListener('click', () => {
      showPage('search');
      document.getElementById('searchInput')?.focus();
      showToast('Найди пользователя и нажми "Написать"');
    });
  }
});

// ═══════════════════════════════════════
// PROJECTS
// ═══════════════════════════════════════
async function loadProjects() {
  try {
    const projects = await api.get('/api/projects');
    const grid = document.querySelector('.projects-grid');
    if (!grid) return;
    grid.innerHTML = '';
    projects.forEach(p => grid.appendChild(createProjectEl(p)));
  } catch {}
}

function createProjectEl(p) {
  const div = document.createElement('div');
  div.className = 'project-card-full card fade-up visible';
  const needTags = (p.needs||[]).map(n => `<span class="tag tag-green">${escHtml(n)}</span>`).join('');
  div.innerHTML = `
    <div class="pcf-header">
      <div>
        <div class="project-type-badge">${p.type}</div>
        <h3 class="pcf-title">${escHtml(p.title)}</h3>
      </div>
      <div class="compat-chip-sm">${p.memberCount} чел.</div>
    </div>
    <p class="pcf-desc">${escHtml(p.desc)}</p>
    ${needTags ? `<div class="pcf-needs"><span style="font-size:0.78rem;color:var(--text2);font-weight:500">Ищем:</span>${needTags}</div>` : ''}
    <div class="pcf-footer">
      <div class="pcf-team">
        <img src="${p.authorAvatar || 'https://i.pravatar.cc/24?u='+p.authorId}" class="avatar" style="width:24px;height:24px" alt="">
        <span style="font-size:0.78rem;color:var(--text2);margin-left:6px">${escHtml(p.authorName)}</span>
      </div>
      ${p.isMember
        ? `<span class="tag tag-green">✓ Ты в проекте</span>`
        : `<button class="btn btn-primary btn-sm join-proj-btn" data-pid="${p.id}" data-ptitle="${escHtml(p.title)}">Присоединиться</button>`
      }
    </div>
  `;
  div.querySelector('.join-proj-btn')?.addEventListener('click', () => {
    document.getElementById('joinProjectTitle').textContent = 'Присоединиться: ' + p.title;
    openModal('modalJoin');
    document.getElementById('formJoin').dataset.projectId = p.id;
  });
  return div;
}

document.querySelectorAll('.btn').forEach(btn => {
  if (btn.textContent.trim() === '+ Создать проект') btn.addEventListener('click', () => openModal('modalProject'));
});

document.getElementById('formCreateProject')?.addEventListener('submit', async e => {
  e.preventDefault();
  const title = document.getElementById('projName').value.trim();
  const type = document.getElementById('projType').value;
  const desc = document.getElementById('projDesc').value.trim();
  const needs = document.getElementById('projNeeds').value.split(',').map(n=>n.trim()).filter(Boolean);
  if (!title) return;
  try {
    await api.post('/api/projects', { title, type, desc, needs });
    closeModal('modalProject');
    await loadProjects();
    showToast('Проект создан 🚀');
  } catch (err) { showToast('Ошибка: ' + err.message); }
});

document.getElementById('formJoin')?.addEventListener('submit', async e => {
  e.preventDefault();
  const pid = e.target.dataset.projectId;
  const role = document.getElementById('joinRole').value.trim();
  try {
    await api.post(`/api/projects/${pid}/join`, { role });
    closeModal('modalJoin');
    await loadProjects();
    showToast('Заявка отправлена! 📩');
  } catch {}
});

// ═══════════════════════════════════════
// ROOMS
// ═══════════════════════════════════════
let currentRoomId = null;

async function loadRooms() {
  try {
    const rooms = await api.get('/api/rooms');
    const grid = document.querySelector('.rooms-grid');
    if (!grid) return;
    grid.innerHTML = '';
    rooms.forEach(r => grid.appendChild(createRoomEl(r)));
  } catch {}
}

function createRoomEl(r) {
  const div = document.createElement('div');
  div.className = 'room-card-full card fade-up visible';
  div.innerHTML = `
    <div class="rcf-top">
      <div class="rcf-live"><span class="live-dot"></span> LIVE</div>
      <span class="tag">${r.topic}</span>
    </div>
    <h3 class="rcf-title">${escHtml(r.title)}</h3>
    <p class="rcf-desc">${escHtml(r.desc || '')}</p>
    <div class="rcf-bottom">
      <span style="font-size:0.8rem;color:var(--text2)">${r.messageCount || 0} сообщений</span>
      <button class="btn btn-primary btn-sm" data-rid="${r.id}" data-rtitle="${escHtml(r.title)}">Войти в комнату</button>
    </div>
  `;
  div.querySelector('.btn').addEventListener('click', () => openRoomChat(r.id, r.title));
  return div;
}

function openRoomChat(roomId, title) {
  currentRoomId = roomId;
  document.getElementById('roomChatTitle').textContent = title;
  const rm = document.getElementById('roomMessages');
  if (rm) rm.innerHTML = `<div style="text-align:center;color:var(--text2);padding:20px;font-size:0.82rem">Добро пожаловать в "${escHtml(title)}" 👋</div>`;
  window.sock?.emit('join_room', roomId);
  openModal('modalRoomChat');
}

document.querySelectorAll('.btn').forEach(btn => {
  if (btn.textContent.trim() === '+ Создать комнату') btn.addEventListener('click', () => openModal('modalRoom'));
});

document.getElementById('formCreateRoom')?.addEventListener('submit', async e => {
  e.preventDefault();
  const title = document.getElementById('roomName').value.trim();
  const topic = document.getElementById('roomTopic').value;
  const desc = document.getElementById('roomDesc').value.trim();
  if (!title) return;
  try {
    const room = await api.post('/api/rooms', { title, topic, desc });
    closeModal('modalRoom');
    await loadRooms();
    openRoomChat(room.id, room.title);
    showToast('Комната открыта 🎙️');
  } catch (err) { showToast('Ошибка: ' + err.message); }
});

// Чат внутри комнаты
const roomChatForm = document.getElementById('roomChatForm');
const roomMessages = document.getElementById('roomMessages');
const roomChatInput = document.getElementById('roomChatInput');
if (roomChatForm && roomMessages) {
  roomChatForm.addEventListener('submit', e => {
    e.preventDefault();
    const text = roomChatInput?.value.trim();
    if (!text || !currentRoomId) return;

    // Сразу показываем
    const div = document.createElement('div');
    div.className = 'cw-msg me';
    div.style.marginBottom = '10px';
    div.innerHTML = `<div class="cw-bubble">${escHtml(text)}</div>`;
    roomMessages.appendChild(div);
    roomChatInput.value = '';
    roomMessages.scrollTop = roomMessages.scrollHeight;

    window.sock?.emit('room_message', { roomId: currentRoomId, text });
  });
}

// ═══════════════════════════════════════
// SOCKET.IO EVENTS — живые обновления
// ═══════════════════════════════════════
document.addEventListener('socket_ready', () => {
  const sock = window.sock;

  // Новый пост от другого пользователя
  sock.on('new_post', (post) => {
    if (post.authorId === me.id) return; // свой пост уже добавили
    const container = document.querySelector('.posts');
    if (container) {
      post.compat = 0; // TODO: считать на клиенте
      container.prepend(createPostEl(post));
      showToast(`${post.authorName} опубликовал новый пост 📝`);
    }
  });

  // Лайк
  sock.on('post_liked', ({ postId, likeCount }) => {
    const post = document.querySelector(`[data-post-id="${postId}"]`);
    if (post) post.querySelector('.like-count').textContent = likeCount;
  });

  // Новый комментарий
  sock.on('new_comment', ({ postId, comment }) => {
    if (comment.authorId === me.id) return;
    const list = document.querySelector(`#comments-${postId} .comment-list`);
    if (list) {
      list.insertAdjacentHTML('beforeend', renderComment(comment));
      const btn = document.querySelector(`[data-post-id="${postId}"] .comment-btn span`);
      if (btn) btn.textContent = parseInt(btn.textContent) + 1;
    }
  });

  // Новое личное сообщение
  sock.on('new_message', (msg) => {
    // Если открыт чат с этим пользователем
    if (activeChatUserId === msg.fromId && cwMessages) {
      cwMessages.appendChild(createMsgEl(msg));
      cwMessages.scrollTop = cwMessages.scrollHeight;
      sock.emit('mark_read', { fromId: msg.fromId });
    } else {
      // Добавляем в список чатов / обновляем
      addChatToList(msg.fromId, msg.fromName, msg.fromAvatar, msg.text, 1);
      showToast(`💬 ${msg.fromName}: ${msg.text.substring(0, 40)}`);
    }
  });

  // Сообщение в комнату
  sock.on('room_new_message', ({ roomId, msg }) => {
    if (msg.fromId === me.id) return;
    if (currentRoomId === roomId && roomMessages) {
      const div = document.createElement('div');
      div.className = 'cw-msg other';
      div.style.marginBottom = '10px';
      div.innerHTML = `
        <img src="${msg.fromAvatar || 'https://i.pravatar.cc/28?u='+msg.fromId}" class="avatar" style="width:28px;height:28px" alt="">
        <div>
          <div style="font-size:0.72rem;color:var(--accent2);margin-bottom:3px">${escHtml(msg.fromName)}</div>
          <div class="cw-bubble">${escHtml(msg.text)}</div>
        </div>
      `;
      roomMessages.appendChild(div);
      roomMessages.scrollTop = roomMessages.scrollHeight;
    }
  });

  // Пользователь онлайн/оффлайн
  sock.on('user_online', ({ id, name }) => {
    const card = document.querySelector(`[data-user-id="${id}"]`);
    card?.querySelector('[style*="онлайн"]')?.replaceWith((() => { const s = document.createElement('div'); s.style = 'font-size:0.78rem;color:var(--green);margin-bottom:4px'; s.textContent = '● онлайн'; return s; })());
  });

  sock.on('user_offline', ({ id }) => {
    const card = document.querySelector(`[data-user-id="${id}"]`);
    card?.querySelector('[style*="онлайн"]')?.replaceWith((() => { const s = document.createElement('div'); s.style = 'font-size:0.78rem;color:var(--text2);margin-bottom:4px'; s.textContent = '○ оффлайн'; return s; })());
  });

  // Запрос на дружбу принят
  sock.on('friend_accepted', ({ userId, name }) => {
    showToast(`${name} принял(а) твой запрос на дружбу! 🎉`);
  });

  // Заявка в проект
  sock.on('project_join_request', ({ projectTitle, user }) => {
    showToast(`${user.name} хочет войти в "${projectTitle}" 📩`);
  });

  // Новый проект
  sock.on('new_project', (proj) => {
    if (proj.authorId === me.id) return;
    const grid = document.querySelector('.projects-grid');
    if (grid) grid.prepend(createProjectEl(proj));
  });

  // Новая комната
  sock.on('new_room', (room) => {
    if (room.authorId === me.id) return;
    const grid = document.querySelector('.rooms-grid');
    if (grid) grid.prepend(createRoomEl(room));
  });
});

// ═══════════════════════════════════════
// ВЫХОД
// ═══════════════════════════════════════
document.querySelector('.logout-item')?.addEventListener('click', e => {
  e.preventDefault();
  localStorage.removeItem('token');
  localStorage.removeItem('currentUser');
  window.sock?.disconnect();
  window.location.href = 'Reg.html';
});

// ═══════════════════════════════════════
// TOAST
// ═══════════════════════════════════════
function showToast(message) {
  const existing = document.querySelector('.sn-toast');
  if (existing) existing.remove();
  const t = document.createElement('div');
  t.className = 'sn-toast';
  t.textContent = message;
  Object.assign(t.style, {
    position:'fixed',bottom:'28px',left:'50%',
    transform:'translateX(-50%) translateY(16px)',
    background:'var(--surface2)',border:'1px solid var(--border)',
    color:'var(--text)',padding:'12px 20px',borderRadius:'10px',
    fontFamily:"'DM Sans', sans-serif",fontSize:'0.88rem',fontWeight:'500',
    zIndex:'9999',backdropFilter:'blur(12px)',
    boxShadow:'0 8px 32px rgba(0,0,0,0.3)',
    transition:'all 0.3s cubic-bezier(0.16,1,0.3,1)',opacity:'0',whiteSpace:'nowrap',
  });
  document.body.appendChild(t);
  setTimeout(() => { t.style.opacity='1'; t.style.transform='translateX(-50%) translateY(0)'; },10);
  setTimeout(() => { t.style.opacity='0'; t.style.transform='translateX(-50%) translateY(10px)'; setTimeout(()=>t.remove(),300); },3000);
}

// ═══════════════════════════════════════
// HELPER
// ═══════════════════════════════════════
function escHtml(s) {
  return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function timeAgo(ts) {
  const diff = Date.now() - ts;
  if (diff < 60000) return 'только что';
  if (diff < 3600000) return Math.floor(diff/60000) + ' мин. назад';
  if (diff < 86400000) return Math.floor(diff/3600000) + ' ч. назад';
  return Math.floor(diff/86400000) + ' дн. назад';
}

// ═══════════════════════════════════════
// ЗАГРУЗКА ДАННЫХ
// ═══════════════════════════════════════
loadPosts();
loadUsers();
loadProjects();
loadRooms();
loadChats();
