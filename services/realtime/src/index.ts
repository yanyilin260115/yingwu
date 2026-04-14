import { Server } from "socket.io";
import { createServer } from "http";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config({ path: "../../.env" });

const PORT = parseInt(process.env.SOCKET_PORT || "3001", 10);
const AUTH_SECRET = process.env.AUTH_SECRET || "dev-secret";

const httpServer = createServer();
const io = new Server(httpServer, {
  cors: {
    origin: process.env.BASE_URL || "http://localhost:3000",
    methods: ["GET", "POST"],
    credentials: true,
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

/* ===== 在线用户管理 ===== */
const onlineUsers = new Map<string, Set<string>>(); // userId -> Set<socketId>

function setUserOnline(userId: string, socketId: string) {
  if (!onlineUsers.has(userId)) {
    onlineUsers.set(userId, new Set());
  }
  onlineUsers.get(userId)!.add(socketId);
}

function setUserOffline(userId: string, socketId: string) {
  const sockets = onlineUsers.get(userId);
  if (sockets) {
    sockets.delete(socketId);
    if (sockets.size === 0) onlineUsers.delete(userId);
  }
}

function isUserOnline(userId: string): boolean {
  return onlineUsers.has(userId);
}

/* ===== JWT 认证中间件 ===== */
io.use((socket, next) => {
  const token = socket.handshake.auth.token as string | undefined;
  if (!token) {
    return next(new Error("认证失败：缺少 token"));
  }
  try {
    const decoded = jwt.verify(token, AUTH_SECRET) as { sub: string; name?: string };
    socket.data.userId = decoded.sub;
    socket.data.userName = decoded.name || "用户";
    next();
  } catch {
    next(new Error("认证失败：token 无效"));
  }
});

/* ===== 连接处理 ===== */
io.on("connection", (socket) => {
  const userId = socket.data.userId as string;
  console.log(`[连接] ${userId} (${socket.id})`);

  setUserOnline(userId, socket.id);
  io.emit("user:online", { userId });

  /* --- 加入会话房间 --- */
  socket.on("conversation:join", (conversationId: number) => {
    const room = `conv:${conversationId}`;
    socket.join(room);
    console.log(`[加入房间] ${userId} -> ${room}`);
  });

  socket.on("conversation:leave", (conversationId: number) => {
    socket.leave(`conv:${conversationId}`);
  });

  /* --- 发送消息 --- */
  socket.on(
    "message:send",
    (data: {
      conversationId: number;
      type: "text" | "image" | "voice";
      content?: string;
      mediaUrl?: string;
      mediaMeta?: Record<string, unknown>;
      replyToId?: number;
      tempId: string; // 客户端临时 ID，用于消息确认
    }) => {
      const room = `conv:${data.conversationId}`;

      // 广播给房间内其他人
      socket.to(room).emit("message:new", {
        ...data,
        senderId: userId,
        senderName: socket.data.userName,
        createdAt: new Date().toISOString(),
      });

      // 确认发送成功
      socket.emit("message:sent", { tempId: data.tempId });
    }
  );

  /* --- 正在输入 --- */
  socket.on("typing:start", (conversationId: number) => {
    socket.to(`conv:${conversationId}`).emit("typing:update", {
      userId,
      userName: socket.data.userName,
      isTyping: true,
    });
  });

  socket.on("typing:stop", (conversationId: number) => {
    socket.to(`conv:${conversationId}`).emit("typing:update", {
      userId,
      userName: socket.data.userName,
      isTyping: false,
    });
  });

  /* --- 消息已读 --- */
  socket.on(
    "message:read",
    (data: { conversationId: number; messageId: number }) => {
      socket.to(`conv:${data.conversationId}`).emit("message:read", {
        userId,
        messageId: data.messageId,
      });
    }
  );

  /* --- 查询在线状态 --- */
  socket.on("user:checkOnline", (userIds: string[], callback: (result: Record<string, boolean>) => void) => {
    const result: Record<string, boolean> = {};
    for (const uid of userIds) {
      result[uid] = isUserOnline(uid);
    }
    callback(result);
  });

  /* --- 通知推送 --- */
  socket.on(
    "notification:send",
    (data: { targetUserId: string; type: string; content: string; link?: string }) => {
      const targetSockets = onlineUsers.get(data.targetUserId);
      if (targetSockets) {
        for (const sid of targetSockets) {
          io.to(sid).emit("notification:new", {
            type: data.type,
            content: data.content,
            link: data.link,
            createdAt: new Date().toISOString(),
          });
        }
      }
    }
  );

  /* --- 断开连接 --- */
  socket.on("disconnect", (reason) => {
    console.log(`[断开] ${userId} (${socket.id}): ${reason}`);
    setUserOffline(userId, socket.id);
    if (!isUserOnline(userId)) {
      io.emit("user:offline", { userId });
    }
  });
});

/* ===== 启动 ===== */
httpServer.listen(PORT, () => {
  console.log(`🦜 鹦鹉乐园 Socket.IO 实时服务`);
  console.log(`   端口: ${PORT}`);
  console.log(`   CORS: ${process.env.BASE_URL || "http://localhost:3000"}`);
});
