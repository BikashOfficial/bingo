const { generateRoomCode } = require("../utils/roomCode");
const { canJoinActivity, registerSharedActivity, sharedActivityCode } = require("./sharedRoomSocket");
const {
  generateBoard,
  getCompletedLines,
  checkWin,
  findNumberPosition,
} = require("../services/boardService");
const RoomStore = require("../services/roomStore");

/**
 * All Socket.IO game event handlers.
 * @param {import('socket.io').Server} io
 * @param {import('socket.io').Socket} socket
 */
function registerGameHandlers(io, socket) {
  // ─── CREATE ROOM ────────────────────────────────────────────────────────────
  const createRoom = ({ playerName }, sharedCode) => {
    try {
      let roomCode = sharedCode;
      if (!roomCode) {
        do { roomCode = generateRoomCode(); } while (RoomStore.has(roomCode));
      }

      const board = generateBoard();
      const player = {
        socketId: socket.id,
        playerName: playerName || "Player 1",
        board,
        markedCells: Array.from({ length: 5 }, () => Array(5).fill(false)),
        completedLines: [],
        score: 0,
      };

      const room = {
        roomCode,
        players: [player],
        markedNumbers: [],
        gameState: "waiting",
        winner: null,
        currentTurn: null, // set when 2nd player joins
        createdAt: Date.now(),
      };

      RoomStore.set(roomCode, room);
      socket.join(roomCode);

      socket.emit("room_created", {
        roomCode,
        player: { socketId: socket.id, playerName: player.playerName, board },
      });

      console.log(`[Room Created] ${roomCode} by ${player.playerName}`);
    } catch (err) {
      socket.emit("error", { message: "Failed to create room." });
      console.error("[create_room error]", err);
    }
  };
  socket.on("create_room", (details) => createRoom(details));

  // ─── JOIN ROOM ───────────────────────────────────────────────────────────────
  const joinRoom = ({ roomCode, playerName }) => {
    try {
      const code = (roomCode || "").toUpperCase().trim();
      const room = RoomStore.get(code);

      if (!room || !canJoinActivity(socket, "BINGO", code, playerName)) {
        socket.emit("room_error", {
          type: "not_found",
          message: "Invalid room code.",
        });
        return;
      }

      // Check if same player is rejoining (reconnect)
      const existingIdx = room.players.findIndex(
        (p) => p.playerName === playerName,
      );
      if (existingIdx !== -1) {
        const previousId = room.players[existingIdx].socketId;
        if (previousId !== socket.id && io.sockets.sockets.has(previousId)) {
          socket.emit("room_error", { message: "That name is already playing. Choose another name." });
          return;
        }
        if (room.players[existingIdx].socketId !== socket.id) {
          if (room.currentTurn === room.players[existingIdx].socketId) room.currentTurn = socket.id;
          room.players[existingIdx].socketId = socket.id;
          socket.join(code);
          io.to(code).emit("player_reconnected", { playerName });
        }
        socket.emit("room_rejoined", {
          roomCode: code,
          player: room.players[existingIdx],
          opponent: room.players.find((_, i) => i !== existingIdx) || null,
          markedNumbers: room.markedNumbers,
          gameState: room.gameState,
          winner: room.winner,
          totalGames: room.totalGames || 0,
          currentTurn: room.currentTurn,
        });
        return;
      }

      if (room.gameState === "finished") {
        socket.emit("room_error", {
          type: "finished",
          message: "This game has already ended.",
        });
        return;
      }

      if (room.players.length >= 2 || room.players.some((p) => p.socketId === socket.id)) {
        socket.emit("room_error", { type: "full", message: "Room is full." });
        return;
      }

      const board = generateBoard();
      const player = {
        socketId: socket.id,
        playerName: playerName || "Player 2",
        board,
        markedCells: Array.from({ length: 5 }, () => Array(5).fill(false)),
        completedLines: [],
        score: 0,
      };

      room.players.push(player);
      room.gameState = "playing";
      // First turn goes to the room creator (player index 0)
      room.currentTurn = room.players[0].socketId;
      RoomStore.set(code, room);
      socket.join(code);

      // Tell the new player their info
      socket.emit("room_joined", {
        roomCode: code,
        player: { socketId: socket.id, playerName: player.playerName, board },
        opponent: {
          socketId: room.players[0].socketId,
          playerName: room.players[0].playerName,
          score: room.players[0].score,
        },
        markedNumbers: room.markedNumbers,
        currentTurn: room.currentTurn,
      });

      // Tell the room creator their opponent arrived and game starts
      io.to(code).emit("game_started", {
        players: room.players.map((p) => ({
          socketId: p.socketId,
          playerName: p.playerName,
          score: p.score,
        })),
        currentTurn: room.currentTurn,
      });

      // Send each player their own board privately
      for (const p of room.players) {
        io.to(p.socketId).emit("your_board", {
          board: p.board,
          markedCells: p.markedCells,
          completedLines: p.completedLines,
        });
      }

      console.log(
        `[Room Joined] ${code} — ${player.playerName} joined. Turn: ${room.players[0].playerName}`,
      );
    } catch (err) {
      socket.emit("error", { message: "Failed to join room." });
      console.error("[join_room error]", err);
    }
  };
  socket.on("join_room", joinRoom);
  registerSharedActivity(socket, "BINGO", RoomStore, createRoom, joinRoom);

  // ─── MARK NUMBER ────────────────────────────────────────────────────────────
  socket.on("mark_number", ({ roomCode, number }) => {
    try {
      const room = RoomStore.get(roomCode);
      if (!room || room.gameState !== "playing") return;

      // ── TURN CHECK: only the current turn player can mark ──
      if (room.currentTurn !== socket.id) {
        socket.emit("not_your_turn", { message: "It's not your turn!" });
        return;
      }

      // Prevent duplicate marks
      if (!Number.isInteger(number) || number < 1 || number > 25) return;
      if (room.markedNumbers.includes(number)) return;
      room.markedNumbers.push(number);

      let newWinner = null;

      // Update both players' boards
      for (const player of room.players) {
        const pos = findNumberPosition(player.board, number);
        if (pos) {
          const [r, c] = pos;
          player.markedCells[r][c] = true;
        }

        const previousLines = player.completedLines;
        player.completedLines = getCompletedLines(player.markedCells);
        const newLines = player.completedLines.filter((line) => !previousLines.includes(line));

        if (newLines.length > 0) {
          io.to(player.socketId).emit("line_completed", {
            completedLines: player.completedLines,
            newLines,
          });
        }

        // The caller breaks a tie when both boards reach five lines together.
        if (checkWin(player.completedLines) && (!newWinner || player.socketId === socket.id)) {
          newWinner = player.playerName;
        }
      }

      // Switch turns to the OTHER player
      const otherPlayer = room.players.find((p) => p.socketId !== socket.id);
      if (otherPlayer && !newWinner) {
        room.currentTurn = otherPlayer.socketId;
      }

      // Broadcast the marked number + new turn info to all in room
      io.to(roomCode).emit("number_marked", {
        number,
        markedBy: socket.id,
        markedNumbers: room.markedNumbers,
        currentTurn: room.currentTurn,
      });

      // Send updated board state privately to each player
      for (const p of room.players) {
        io.to(p.socketId).emit("board_updated", {
          markedCells: p.markedCells,
          completedLines: p.completedLines,
        });
      }

      // Handle win
      if (newWinner) {
        room.gameState = "finished";
        room.winner = newWinner;
        room.totalGames = (room.totalGames || 0) + 1;
        room.currentTurn = null;

        const winner = room.players.find((p) => p.playerName === newWinner);
        if (winner) winner.score += 1;

        io.to(roomCode).emit("bingo_won", {
          winner: newWinner,
          scores: room.players.map((p) => ({
            playerName: p.playerName,
            score: p.score,
          })),
        });
        console.log(`[BINGO] ${newWinner} won in room ${roomCode}`);
      }

      RoomStore.set(roomCode, room);
    } catch (err) {
      console.error("[mark_number error]", err);
    }
  });

  // ─── SEND CHAT ───────────────────────────────────────────────────────────────
  socket.on("send_chat", ({ roomCode, message }) => {
    try {
      const room = RoomStore.get(roomCode);
      if (!room) return;

      const player = room.players.find((p) => p.socketId === socket.id);
      if (!player) return;

      io.to(roomCode).emit("chat_message", {
        sender: player.playerName,
        message: message.slice(0, 200),
        timestamp: Date.now(),
      });
    } catch (err) {
      console.error("[send_chat error]", err);
    }
  });

  // ─── PLAY AGAIN ─────────────────────────────────────────────────────────────
  socket.on("play_again", ({ roomCode }) => {
    try {
      const code = (roomCode || "").toUpperCase().trim();
      const room = RoomStore.get(code);
      if (!room) return;

      const player = room.players.find((p) => p.socketId === socket.id);
      if (!player) return;

      if (room.gameState !== "finished" || player.readyForRematch) return;
      player.readyForRematch = true;

      const allReady =
        room.players.length === 2 &&
        room.players.every((p) => p.readyForRematch);

      if (allReady) {
        room.markedNumbers = [];
        room.gameState = "playing";
        const loser = room.players.find((p) => p.playerName !== room.winner);
        room.currentTurn = loser.socketId;
        room.winner = null;

        for (const p of room.players) {
          p.board = generateBoard();
          p.markedCells = Array.from({ length: 5 }, () => Array(5).fill(false));
          p.completedLines = [];
          p.readyForRematch = false;
        }

        RoomStore.set(code, room);

        io.to(code).emit("game_reset", {
          players: room.players.map((p) => ({
            socketId: p.socketId,
            playerName: p.playerName,
            score: p.score,
          })),
          currentTurn: room.currentTurn,
        });

        for (const p of room.players) {
          io.to(p.socketId).emit("your_board", {
            board: p.board,
            markedCells: p.markedCells,
            completedLines: p.completedLines,
          });
        }
      } else {
        socket
          .to(code)
          .emit("player_wants_rematch", { playerName: player.playerName });
      }
    } catch (err) {
      console.error("[play_again error]", err);
    }
  });

  // ─── LEAVE ROOM ──────────────────────────────────────────────────────────────
  const leaveRoom = ({ roomCode }) => {
    try {
      const code = (roomCode || "").toUpperCase().trim();
      const room = RoomStore.get(code);
      if (!room) return;

      const player = room.players.find((p) => p.socketId === socket.id);
      if (!player) return;

      console.log(`[Leave Room] ${player.playerName} left room ${code}`);

      // Notify the opponent that the room is closed because someone left
      socket.to(code).emit("room_closed", {
        message: `${player.playerName} left. Room has been closed.`,
      });

      // Delete the room and leave room channel
      RoomStore.delete(code);
      io.in(code).socketsLeave(code);
    } catch (err) {
      console.error("[leave_room error]", err);
    }
  };
  socket.on("leave_room", leaveRoom);
  socket.on("shared_leave", () => leaveRoom({ roomCode: sharedActivityCode(socket, "BINGO") }));

  // ─── DISCONNECT ──────────────────────────────────────────────────────────────
  socket.on("disconnect", () => {
    try {
      const room = RoomStore.findBySocket(socket.id);
      if (!room) return;

      const player = room.players.find((p) => p.socketId === socket.id);
      if (!player) return;

      const disconnectedRoomCode = room.roomCode;
      const disconnectedSocketId = socket.id;
      const disconnectedPlayerName = player.playerName;

      console.log(
        `[Disconnect] ${disconnectedPlayerName} left room ${disconnectedRoomCode}`,
      );

      // Notify only the OTHER players (not the disconnected socket itself)
      socket.to(disconnectedRoomCode).emit("player_disconnected", {
        playerName: disconnectedPlayerName,
        message: `${disconnectedPlayerName} disconnected. Waiting for reconnect...`,
      });

      setTimeout(() => {
        const currentRoom = RoomStore.get(disconnectedRoomCode);
        if (currentRoom !== room) return;

        // Check if the player reconnected: their socketId would have changed
        const reconnectedPlayer = currentRoom.players.find(
          (p) => p.playerName === disconnectedPlayerName,
        );

        // If they reconnected (socketId is different), do nothing
        if (!reconnectedPlayer || reconnectedPlayer.socketId !== disconnectedSocketId) {
          console.log(`[Reconnect OK] ${disconnectedPlayerName} reconnected to ${disconnectedRoomCode}`);
          return;
        }

        // Player never came back — notify other players and close room
        const remainingPlayers = currentRoom.players.filter(
          (p) => p.playerName !== disconnectedPlayerName,
        );
        for (const p of remainingPlayers) {
          io.to(p.socketId).emit("room_closed", {
            message: `${disconnectedPlayerName} left. Room has been closed.`,
          });
        }
        RoomStore.delete(disconnectedRoomCode);
        io.in(disconnectedRoomCode).socketsLeave(disconnectedRoomCode);
        console.log(`[Room Closed] ${disconnectedRoomCode} — ${disconnectedPlayerName} never reconnected`);
      }, 30000);
    } catch (err) {
      console.error("[disconnect error]", err);
    }
  });
}

module.exports = { registerGameHandlers };
