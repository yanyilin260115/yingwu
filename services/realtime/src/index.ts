import { Server } from "socket.io";
import { createServer } from "http";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import { verifyConversationMember } from "./verify-member";

dotenv.config({ path: "../../.env" });

const PORT = parseInt(process.env.SOCKET_PORT || "3001", 10);
const AUTH_SECRET = process.env.AUTH_SECRET || "dev-secret";
const WEB_INTERNAL_URL =
  process.env.WEB_INTERNAL_URL || process.env.BASE_URL || "http://localhost:3000";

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

async function assertMember(userId: string, conversationId: number): Promise<boolean> {
  return verifyConversationMember({
    userId,
    conversationId,
    webBaseUrl: WEB_INTERNAL_URL,
    authSecret: AUTH_SECRET,
  });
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

  socket.on("conversation:join", async (conversationId: number) => {
    const ok = await assertMember(userId, conversationId);
    if (!ok) {
      console.warn(`[拒绝加入] ${userId} -> conv:${conversationId}`);
      return;
    }
    const room = `conv:${conversationId}`;
    socket.join(room);
    console.log(`[加入房间] ${userId} -> ${room}`);
  });

  socket.on("conversation:leave", (conversationId: number) => {
    socket.leave(`conv:${conversationId}`);
  });

  socket.on(
    "message:send",
    async (data: {
      conversationId: number;
      type: "text" | "image" | "voice";
      content?: string;
      mediaUrl?: string;
      mediaMeta?: Record<string, unknown>;
      replyToId?: number;
      tempId: string;
    }) => {
      const ok = await assertMember(userId, data.conversationId);
      if (!ok) {
        console.warn(`[拒绝发消息] ${userId} -> conv:${data.conversationId}`);
        return;
      }
      const room = `conv:${data.conversationId}`;

      socket.to(room).emit("message:new", {
        ...data,
        senderId: userId,
        senderName: socket.data.userName,
        createdAt: new Date().toISOString(),
      });

      socket.emit("message:sent", { tempId: data.tempId });
    }
  );

  socket.on("typing:start", async (conversationId: number) => {
    const ok = await assertMember(userId, conversationId);
    if (!ok) return;
    socket.to(`conv:${conversationId}`).emit("typing:update", {
      userId,
      userName: socket.data.userName,
      isTyping: true,
    });
  });

  socket.on("typing:stop", async (conversationId: number) => {
    const ok = await assertMember(userId, conversationId);
    if (!ok) return;
    socket.to(`conv:${conversationId}`).emit("typing:update", {
      userId,
      userName: socket.data.userName,
      isTyping: false,
    });
  });

  socket.on("message:read", async (data: { conversationId: number; messageId: number }) => {
    const ok = await assertMember(userId, data.conversationId);
    if (!ok) return;
    socket.to(`conv:${data.conversationId}`).emit("message:read", {
      userId,
      messageId: data.messageId,
    });
  });

  socket.on("user:checkOnline", (userIds: string[], callback: (result: Record<string, boolean>) => void) => {
    const result: Record<string, boolean> = {};
    for (const uid of userIds) {
      result[uid] = isUserOnline(uid);
    }
    callback(result);
  });

  socket.on("disconnect", (reason) => {
    console.log(`[断开] ${userId} (${socket.id}): ${reason}`);
    setUserOffline(userId, socket.id);
    if (!isUserOnline(userId)) {
      io.emit("user:offline", { userId });
    }
  });
});

httpServer.listen(PORT, () => {
  console.log(`🦜 鹦鹉乐园 Socket.IO 实时服务`);
  console.log(`   端口: ${PORT}`);
  console.log(`   CORS: ${process.env.BASE_URL || "http://localhost:3000"}`);
  console.log(`   Web 内部校验: ${WEB_INTERNAL_URL}`);
});
