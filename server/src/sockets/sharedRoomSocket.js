const { randomUUID } = require('node:crypto');
const { generateRoomCode } = require('../utils/roomCode');

const rooms = new Map();
const characters = new Set(['pippa', 'vio', 'pixel', 'bolt', 'remix', 'finn', 'hop', 'roy']);
const channel = (code) => `shared-room:${code}`;

function sharedActivityCode(socket, section) {
  const membership = socket.data.sharedRoom;
  if (!membership || membership.member.socketId !== socket.id) return null;
  return `SHARED-${section}-${membership.code}`;
}

function canJoinActivity(socket, section, code, name) {
  return !code.startsWith('SHARED-') || (code === sharedActivityCode(socket, section) &&
    name === socket.data.sharedRoom.member.name);
}

function registerSharedActivity(socket, section, store, create, join) {
  socket.on(`shared_open_${section.toLowerCase()}`, (options) => {
    const roomCode = sharedActivityCode(socket, section);
    if (!roomCode) return;
    const { name } = socket.data.sharedRoom.member;
    const details = { roomCode, playerName: name, displayName: name, publicKey: options?.publicKey };
    if (store.has(roomCode)) join(details);
    else create(details, roomCode);
  });
}

function registerSharedRoomHandlers(io, socket) {
  const broadcast = (room) => {
    if (!room) return;
    const active = [...room.members.values()].filter(member => member.socketId);
    const profiles = active.map(({ name, character }) => ({ name, character }));
    io.to(channel(room.code)).emit('shared_members', { code: room.code, names: active.map(m => m.name), profiles });
  };

  const attach = (room, token, member, reply) => {
    clearTimeout(member.expiry);
    member.socketId = socket.id;
    socket.data.sharedRoom = { code: room.code, token, member };
    socket.join(channel(room.code));
    reply({ code: room.code, token, name: member.name });
    broadcast(room);
  };

  const enter = (details, reply, create) => {
    if (typeof reply !== 'function') return;
    try {
      if (socket.data.sharedRoom) return reply({ error: 'Leave your current room first.' });
      const name = typeof details?.name === 'string' ? details.name.trim() : '';
      if (!name || name.length > 20) return reply({ error: 'Enter a name between 1 and 20 characters.' });

      let room;
      if (create) {
        let code;
        do { code = generateRoomCode(); } while (rooms.has(code));
        room = { code, members: new Map() };
        rooms.set(code, room);
      } else {
        const code = typeof details?.code === 'string' ? details.code.trim().toUpperCase() : '';
        room = rooms.get(code);
        if (!room) return reply({ error: 'Room not found. Check the invitation code and try again.' });
        if ([...room.members.values()].some((member) => member.name.toLowerCase() === name.toLowerCase())) {
          return reply({ error: 'That name is already in use in this room.' });
        }
      }

      const token = randomUUID();
      const member = { name, character: characters.has(details?.character) ? details.character : 'pippa' };
      room.members.set(token, member);
      attach(room, token, member, reply);
    } catch (err) {
      console.error('[shared_enter error]', err);
      reply({ error: 'Could not enter shared room. Try again.' });
    }
  };

  const remove = (room, token) => {
    if (!room) return;
    room.members.delete(token);
    if (!room.members.size) rooms.delete(room.code);
    else broadcast(room);
  };

  socket.on('shared_create', (details, reply) => enter(details, reply, true));
  socket.on('shared_join', (details, reply) => enter(details, reply, false));
  socket.on('shared_character', (character) => {
    const membership = socket.data.sharedRoom;
    if (membership?.member.socketId !== socket.id || !characters.has(character)) return;
    membership.member.character = character;
    broadcast(rooms.get(membership.code));
  });
  socket.on('shared_resume', (details, reply) => {
    if (typeof reply !== 'function') return;
    try {
      if (socket.data.sharedRoom) return reply({ error: 'You are already in a room.' });
      const code = typeof details?.code === 'string' ? details.code.trim().toUpperCase() : '';
      const token = typeof details?.token === 'string' ? details.token : '';
      const room = rooms.get(code);
      const member = room?.members.get(token);
      if (!member || member.socketId) return reply({ error: 'Your room session has ended.' });
      attach(room, token, member, reply);
    } catch (err) {
      console.error('[shared_resume error]', err);
      reply({ error: 'Could not resume your room session.' });
    }
  });
  socket.on('shared_leave', () => {
    const membership = socket.data.sharedRoom;
    if (!membership || membership.member.socketId !== socket.id) return;
    socket.leave(channel(membership.code));
    delete socket.data.sharedRoom;
    remove(rooms.get(membership.code), membership.token);
  });
  socket.on('disconnect', () => {
    const membership = socket.data.sharedRoom;
    if (!membership || membership.member.socketId !== socket.id) return;
    const { code, token, member } = membership;
    const room = rooms.get(code);
    if (!room) return;
    member.socketId = null;
    broadcast(room);
    member.expiry = setTimeout(() => remove(room, token), 30000);
  });
}

module.exports = { canJoinActivity, registerSharedActivity, registerSharedRoomHandlers, sharedActivityCode };
