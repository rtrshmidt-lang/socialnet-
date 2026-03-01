const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const crypto = require('crypto');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'Reg.html'));
});

// ═══════════════════════════════════════
// IN-MEMORY DATABASE (MVP)
// ═══════════════════════════════════════
const db = {
  users: [],       // { id, name, email, password, avatar, interests, online }
  posts: [],       // { id, authorId, authorName, authorAvatar, category, text, tags, likes, comments, createdAt }
  messages: [],    // { id, fromId, toId, text, createdAt }
  friends: [],     // { userId, friendId }
  friendReqs: [],  // { fromId, toId }
  projects: [],    // { id, authorId, authorName, type, title, desc, needs, members }
  rooms: [],       // { id, authorId, title, topic, desc, messages: [] }
};

// Стартовые данные — тестовые посты
db.posts.push(
  {
    id: uid(), authorId: 'demo1', authorName: 'Артём Волков',
    authorAvatar: 'https://i.pravatar.cc/48?img=3',
    category: '💻 Код', text: 'Запустил первую версию опенсорс CLI-инструмента для деплоя 🚀',
    tags: ['#opensource', '#devops'], likes: [], comments: [], createdAt: Date.now() - 7200000
  },
  {
    id: uid(), authorId: 'demo2', authorName: 'Диана Ким',
    authorAvatar: 'https://i.pravatar.cc/48?img=16',
    category: '🎨 Дизайн', text: 'Сделала редизайн мобильного банка — фокус на zero-distraction UX 🎨',
    tags: ['#UX', '#figma'], likes: [], comments: [], createdAt: Date.now() - 18000000
  }
);
db.projects.push(
  {
    id: uid(), authorId: 'demo1', authorName: 'Артём',
    type: '🚀 Стартап', title: 'Маркетплейс для фрилансеров',
    desc: 'Строим платформу где заказчики и исполнители находят друг друга по навыкам.',
    needs: ['iOS Dev', 'Дизайнер', 'Backend'], members: ['demo1']
  },
  {
    id: uid(), authorId: 'demo2', authorName: 'Диана',
    type: '🎵 Музыка', title: 'Электронный альбом dark ambient',
    desc: 'Пишу инструментальный альбом. 6 треков уже готово.',
    needs: ['Продюсер', 'Иллюстратор'], members: ['demo2']
  }
);
db.rooms.push(
  { id: uid(), authorId: 'demo1', title: 'Code Review Live', topic: '💻 Код', desc: 'Разбираем реальные PR', messages: [] },
  { id: uid(), authorId: 'demo2', title: 'Плейлист вместе', topic: '🎵 Музыка', desc: 'Голосуем треки', messages: [] }
);

function uid() { return crypto.randomBytes(6).toString('hex'); }

// ═══════════════════════════════════════
// AUTH API
// ═══════════════════════════════════════
app.post('/api/register', (req, res) => {
  const { name, email, password, interests } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Заполни все поля' });
  if (db.users.find(u => u.email === email)) return res.status(400).json({ error: 'Email уже занят' });
  if (!interests || interests.length < 3) return res.status(400).json({ error: 'Выбери минимум 3 интереса' });

  const user = {
    id: uid(), name, email,
    password: crypto.createHash('sha256').update(password).digest('hex'),
    avatar: `https://i.pravatar.cc/80?u=${email}`,
    interests, online: false, createdAt: Date.now()
  };
  db.users.push(user);
  const { password: _, ...safe } = user;
  res.json({ ok: true, user: safe, token: btoa(user.id) });
});

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  const hash = crypto.createHash('sha256').update(password || '').digest('hex');
  const user = db.users.find(u => u.email === email && u.password === hash);
  if (!user) return res.status(401).json({ error: 'Неверный email или пароль' });
  const { password: _, ...safe } = user;
  res.json({ ok: true, user: safe, token: btoa(user.id) });
});

// Middleware — проверка токена
function auth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Нет токена' });
  try {
    const id = atob(token);
    const user = db.users.find(u => u.id === id);
    if (!user) return res.status(401).json({ error: 'Пользователь не найден' });
    req.user = user;
    next();
  } catch { res.status(401).json({ error: 'Неверный токен' }); }
}

// ═══════════════════════════════════════
// USERS API
// ═══════════════════════════════════════
app.get('/api/users', auth, (req, res) => {
  const users = db.users
    .filter(u => u.id !== req.user.id)
    .map(({ password, ...u }) => ({
      ...u,
      compat: calcCompat(req.user.interests, u.interests)
    }))
    .sort((a, b) => b.compat - a.compat);
  res.json(users);
});

app.get('/api/me', auth, (req, res) => {
  const { password, ...safe } = req.user;
  res.json(safe);
});

app.put('/api/me', auth, (req, res) => {
  const { name, avatar, interests } = req.body;
  if (name) req.user.name = name;
  if (avatar) req.user.avatar = avatar;
  if (interests) req.user.interests = interests;
  const { password, ...safe } = req.user;
  res.json(safe);
});

// Совместимость интересов
function calcCompat(a = [], b = []) {
  if (!a.length || !b.length) return 0;
  const common = a.filter(i => b.includes(i)).length;
  return Math.round((common / Math.max(a.length, b.length)) * 100);
}

// ═══════════════════════════════════════
// FRIENDS API
// ═══════════════════════════════════════
app.post('/api/friends/request', auth, (req, res) => {
  const { toId } = req.body;
  const exists = db.friendReqs.find(r => r.fromId === req.user.id && r.toId === toId);
  if (!exists) db.friendReqs.push({ fromId: req.user.id, toId });
  res.json({ ok: true });
});

app.post('/api/friends/accept', auth, (req, res) => {
  const { fromId } = req.body;
  db.friendReqs = db.friendReqs.filter(r => !(r.fromId === fromId && r.toId === req.user.id));
  if (!db.friends.find(f => f.userId === req.user.id && f.friendId === fromId)) {
    db.friends.push({ userId: req.user.id, friendId: fromId });
    db.friends.push({ userId: fromId, friendId: req.user.id });
  }
  // Уведомляем обоих через сокет
  io.to(fromId).emit('friend_accepted', { userId: req.user.id, name: req.user.name });
  res.json({ ok: true });
});

app.get('/api/friends', auth, (req, res) => {
  const ids = db.friends.filter(f => f.userId === req.user.id).map(f => f.friendId);
  const friends = db.users.filter(u => ids.includes(u.id)).map(({ password, ...u }) => u);
  res.json(friends);
});

app.get('/api/friends/requests', auth, (req, res) => {
  const reqs = db.friendReqs.filter(r => r.toId === req.user.id);
  const users = reqs.map(r => {
    const u = db.users.find(u => u.id === r.fromId);
    if (!u) return null;
    const { password, ...safe } = u;
    return safe;
  }).filter(Boolean);
  res.json(users);
});

// ═══════════════════════════════════════
// POSTS API
// ═══════════════════════════════════════
app.get('/api/posts', auth, (req, res) => {
  const posts = [...db.posts].reverse().map(p => ({
    ...p,
    likeCount: p.likes.length,
    liked: p.likes.includes(req.user.id),
    compat: (() => {
      const author = db.users.find(u => u.id === p.authorId);
      return author ? calcCompat(req.user.interests, author.interests) : 0;
    })()
  }));
  res.json(posts);
});

app.post('/api/posts', auth, (req, res) => {
  const { text, category, tags } = req.body;
  if (!text?.trim()) return res.status(400).json({ error: 'Текст не может быть пустым' });
  const post = {
    id: uid(),
    authorId: req.user.id,
    authorName: req.user.name,
    authorAvatar: req.user.avatar,
    category: category || '💬 Общее',
    text: text.trim(),
    tags: tags || [],
    likes: [],
    comments: [],
    createdAt: Date.now()
  };
  db.posts.push(post);
  // Рассылаем всем онлайн пользователям
  io.emit('new_post', { ...post, likeCount: 0, liked: false });
  res.json(post);
});

app.post('/api/posts/:id/like', auth, (req, res) => {
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Пост не найден' });
  const idx = post.likes.indexOf(req.user.id);
  if (idx === -1) post.likes.push(req.user.id);
  else post.likes.splice(idx, 1);
  io.emit('post_liked', { postId: post.id, likeCount: post.likes.length, likedBy: req.user.id });
  res.json({ liked: idx === -1, likeCount: post.likes.length });
});

app.post('/api/posts/:id/comment', auth, (req, res) => {
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Пост не найден' });
  const comment = {
    id: uid(),
    authorId: req.user.id,
    authorName: req.user.name,
    authorAvatar: req.user.avatar,
    text: req.body.text?.trim(),
    createdAt: Date.now()
  };
  if (!comment.text) return res.status(400).json({ error: 'Пустой комментарий' });
  post.comments.push(comment);
  io.emit('new_comment', { postId: post.id, comment });
  res.json(comment);
});

// ═══════════════════════════════════════
// MESSAGES API
// ═══════════════════════════════════════
app.get('/api/messages/:userId', auth, (req, res) => {
  const msgs = db.messages.filter(m =>
    (m.fromId === req.user.id && m.toId === req.params.userId) ||
    (m.fromId === req.params.userId && m.toId === req.user.id)
  );
  res.json(msgs);
});

app.get('/api/chats', auth, (req, res) => {
  // Последнее сообщение с каждым собеседником
  const partnerIds = new Set();
  db.messages.forEach(m => {
    if (m.fromId === req.user.id) partnerIds.add(m.toId);
    if (m.toId === req.user.id) partnerIds.add(m.fromId);
  });
  const chats = [...partnerIds].map(pid => {
    const partner = db.users.find(u => u.id === pid);
    if (!partner) return null;
    const msgs = db.messages.filter(m =>
      (m.fromId === req.user.id && m.toId === pid) ||
      (m.fromId === pid && m.toId === req.user.id)
    );
    const last = msgs[msgs.length - 1];
    const unread = msgs.filter(m => m.toId === req.user.id && !m.read).length;
    const { password, ...safe } = partner;
    return { partner: safe, lastMessage: last, unread };
  }).filter(Boolean);
  res.json(chats);
});

// ═══════════════════════════════════════
// PROJECTS API
// ═══════════════════════════════════════
app.get('/api/projects', auth, (req, res) => {
  res.json(db.projects.map(p => ({
    ...p,
    memberCount: p.members.length,
    isMember: p.members.includes(req.user.id)
  })));
});

app.post('/api/projects', auth, (req, res) => {
  const { title, type, desc, needs } = req.body;
  if (!title?.trim()) return res.status(400).json({ error: 'Нет названия' });
  const proj = {
    id: uid(),
    authorId: req.user.id,
    authorName: req.user.name,
    authorAvatar: req.user.avatar,
    type: type || '🚀 Стартап',
    title: title.trim(),
    desc: desc?.trim() || '',
    needs: needs || [],
    members: [req.user.id],
    createdAt: Date.now()
  };
  db.projects.push(proj);
  io.emit('new_project', proj);
  res.json(proj);
});

app.post('/api/projects/:id/join', auth, (req, res) => {
  const proj = db.projects.find(p => p.id === req.params.id);
  if (!proj) return res.status(404).json({ error: 'Проект не найден' });
  if (!proj.members.includes(req.user.id)) {
    proj.members.push(req.user.id);
    io.to(proj.authorId).emit('project_join_request', {
      projectId: proj.id, projectTitle: proj.title,
      user: { id: req.user.id, name: req.user.name, role: req.body.role }
    });
  }
  res.json({ ok: true });
});

// ═══════════════════════════════════════
// ROOMS API
// ═══════════════════════════════════════
app.get('/api/rooms', auth, (req, res) => {
  res.json(db.rooms.map(r => ({
    ...r,
    messageCount: r.messages.length
  })));
});

app.post('/api/rooms', auth, (req, res) => {
  const { title, topic, desc } = req.body;
  if (!title?.trim()) return res.status(400).json({ error: 'Нет названия' });
  const room = {
    id: uid(),
    authorId: req.user.id,
    authorName: req.user.name,
    title: title.trim(),
    topic: topic || '💬 Общее',
    desc: desc?.trim() || '',
    messages: [],
    createdAt: Date.now()
  };
  db.rooms.push(room);
  io.emit('new_room', room);
  res.json(room);
});

// ═══════════════════════════════════════
// SOCKET.IO — ЖИВЫЕ СОБЫТИЯ
// ═══════════════════════════════════════
const socketUsers = {}; // socketId → userId

io.on('connection', (socket) => {
  // Авторизация сокета
  socket.on('auth', (token) => {
    try {
      const id = atob(token);
      const user = db.users.find(u => u.id === id);
      if (!user) return;
      socketUsers[socket.id] = id;
      socket.join(id); // личная комната пользователя
      user.online = true;
      io.emit('user_online', { id, name: user.name });
    } catch {}
  });

  // Личное сообщение
  socket.on('send_message', ({ toId, text }) => {
    const fromId = socketUsers[socket.id];
    if (!fromId || !text?.trim()) return;
    const from = db.users.find(u => u.id === fromId);
    const msg = {
      id: uid(), fromId, toId,
      fromName: from.name,
      fromAvatar: from.avatar,
      text: text.trim(),
      read: false,
      createdAt: Date.now()
    };
    db.messages.push(msg);
    // Отправляем получателю
    io.to(toId).emit('new_message', msg);
    // Отправляем отправителю (для подтверждения)
    socket.emit('message_sent', msg);
  });

  // Сообщение в комнату
  socket.on('room_message', ({ roomId, text }) => {
    const fromId = socketUsers[socket.id];
    if (!fromId || !text?.trim()) return;
    const room = db.rooms.find(r => r.id === roomId);
    if (!room) return;
    const from = db.users.find(u => u.id === fromId);
    const msg = {
      id: uid(), fromId, fromName: from.name, fromAvatar: from.avatar,
      text: text.trim(), createdAt: Date.now()
    };
    room.messages.push(msg);
    io.to('room_' + roomId).emit('room_new_message', { roomId, msg });
  });

  // Войти в комнату
  socket.on('join_room', (roomId) => {
    socket.join('room_' + roomId);
  });

  // Пометить сообщения как прочитанные
  socket.on('mark_read', ({ fromId }) => {
    const toId = socketUsers[socket.id];
    db.messages
      .filter(m => m.fromId === fromId && m.toId === toId)
      .forEach(m => m.read = true);
  });

  socket.on('disconnect', () => {
    const userId = socketUsers[socket.id];
    if (userId) {
      delete socketUsers[socket.id];
      const user = db.users.find(u => u.id === userId);
      if (user) {
        user.online = false;
        io.emit('user_offline', { id: userId });
      }
    }
  });
});

// ═══════════════════════════════════════
// START
// ═══════════════════════════════════════
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`✅ SocialNet сервер запущен: http://localhost:${PORT}`);
});
