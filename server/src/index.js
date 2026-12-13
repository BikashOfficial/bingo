require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose');
const { registerGameHandlers } = require('./sockets/gameSocket');
const { registerChatHandlers } = require('./sockets/chatSocket');
const { registerDotsBoxesHandlers } = require('./sockets/dotsBoxesSocket');
const { registerSharedRoomHandlers } = require('./sockets/sharedRoomSocket');
const { registerHeistHandlers } = require('./sockets/heistSocket');

const app = express();
const server = http.createServer(app);

const clientOrigins = new Set(['http://localhost:5173', 'http://localhost:4173']);
let allowAllOrigins = false;
for (const raw of (process.env.CLIENT_URL || '').split(',')) {
  const value = raw.trim();
  if (!value) continue;
  if (value === '*') {
    allowAllOrigins = true;
    continue;
  }
  try {
    const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
    clientOrigins.add(new URL(candidate).origin);
  } catch {
    console.warn(`⚠️  Ignoring invalid CLIENT_URL entry: ${value}`);
  }
}
const corsOptions = {
  origin: allowAllOrigins ? true : [...clientOrigins],
  credentials: true,
};

const io = new Server(server, {
  cors: {
    ...corsOptions,
    methods: ['GET', 'POST'],
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

// ─── Middleware ──────────────────────────────────────────────────────────────
app.use(cors(corsOptions));
app.use(express.json());

// ─── REST Routes ─────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => res.json({ status: 'ok', sharedRooms: true, timestamp: new Date().toISOString() }));

app.get('/api/rooms/:roomCode/exists', (req, res) => {
  const RoomStore = require('./services/roomStore');
  const code = req.params.roomCode.toUpperCase().trim();
  const room = RoomStore.get(code);
  if (!room) return res.json({ exists: false });
  res.json({ exists: true, playerCount: room.players.length, gameState: room.gameState });
});

// ─── Socket.IO ───────────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  console.log(`[Socket] Connected: ${socket.id}`);
  registerGameHandlers(io, socket);
  registerChatHandlers(io, socket);
  registerDotsBoxesHandlers(io, socket);
  registerSharedRoomHandlers(io, socket);
  registerHeistHandlers(socket);
});

// ─── MongoDB ─────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;

function startServer() {
  server.listen(PORT, () => {
    console.log(`\n🎲 Bingo Server running on http://localhost:${PORT}`);
    console.log(`🔌 Socket.IO ready`);
    console.log(`📦 Client origins: ${allowAllOrigins ? '*' : [...clientOrigins].join(', ')}\n`);
  });
}

startServer();

if (MONGODB_URI) {
  mongoose
    .connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
    .then(() => {
      console.log('✅ MongoDB connected');
    })
    .catch((err) => {
      console.warn('⚠️  MongoDB connection failed, running without DB:', err.message);
    });
} else {
  console.warn('⚠️  No MONGODB_URI set — running in-memory mode');
}
