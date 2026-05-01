const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");

const app = express();

app.use(
  cors({
    origin: [
      "http://localhost:2400",
      "http://localhost:3000",
      "http://localhost:8081",
      "https://www.freemycost.com",
      "http://147.93.96.2:2400",
      "http://147.93.96.2:5001",
    ],
    methods: ["GET", "POST"],
    credentials: true,
  })
);

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: [
      "http://localhost:3000",
      "http://localhost:2400",
      "http://localhost:8081",
      "https://www.freemycost.com",
      "https://freemycost.com",
      "https://freemycost.com",
      "http://147.93.96.2:2400",
      "http://147.93.96.2:5001",
    ],
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// --- In-Memory User Store ---
const connectedUsers = new Map();

io.on("connection", (socket) => {
  const userId = socket.handshake.query.userId;

  if (!userId || userId === "undefined") {
    console.log("⚠️ Connection attempt without valid userId");
    socket.disconnect();
    return;
  }

  console.log(`✅ User connected: ${userId}, Socket ID: ${socket.id}`);
  connectedUsers.set(userId, socket.id);

  io.emit("userOnlineStatus", { userId, isOnline: true });
  console.log("👥 Connected users:", Array.from(connectedUsers.keys()));

  // Check online
  socket.on("checkUserOnline", ({ userId: targetUserId }) => {
    const isOnline = connectedUsers.has(targetUserId);
    socket.emit("userOnlineStatus", { userId: targetUserId, isOnline });
  });

  // Join room using chatRoomId (frontend sends chatRoomId)
  socket.on("joinRoom", ({ chatRoomId }) => {
    if (!chatRoomId) return;
    socket.join(chatRoomId);
    console.log(`📥 User ${userId} joined room ${chatRoomId}`);
  });

  // Send message (real-time)
  socket.on("sendMessage", ({ chatRoomId, senderId, receiverId, message, fileUri }) => {
    if (!chatRoomId) {
      console.log("❌ chatRoomId missing");
      return;
    }

    const timestamp = new Date().toISOString();

    console.log(
      `💬 ${senderId} ➡️ ${receiverId} in room ${chatRoomId}: ${message} ${fileUri ? "(with file)" : ""} at ${timestamp}`
    );

    io.to(chatRoomId).emit("receiveMessage", {
      senderId,
      receiverId,
      message,
      fileUri: fileUri || null,
      timestamp,
    });
  });

  // Typing event
  socket.on("typing", ({ chatRoomId, senderId }) => {
    if (!chatRoomId) return;
    socket.to(chatRoomId).emit("typing", { senderId });
    console.log(`✍️ ${senderId} is typing in room ${chatRoomId}`);
  });

  socket.on("stopTyping", ({ chatRoomId, senderId }) => {
    if (!chatRoomId) return;
    socket.to(chatRoomId).emit("stopTyping", { senderId });
    console.log(`⏹️ ${senderId} stopped typing in room ${chatRoomId}`);
  });

  // Disconnect
  socket.on("disconnect", () => {
    connectedUsers.delete(userId);
    console.log(`❌ User disconnected: ${userId}`);
    io.emit("userOnlineStatus", { userId, isOnline: false });
  });
});

const PORT = 5001;
server.listen(PORT, () => {
  console.log(`🚀 Socket.IO server running on port ${PORT}`);
});
