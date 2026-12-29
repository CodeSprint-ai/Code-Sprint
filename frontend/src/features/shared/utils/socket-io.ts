// lib/socket.ts
import { io, Socket } from "socket.io-client";
import { useAuthStore } from "@/features/auth/store/authStore";

let socket: Socket | null = null;
let socketToken: string | null = null;

useAuthStore.subscribe((state, previous) => {
  if (socket && previous.token !== state.token) {
    socket.disconnect();
    socketToken = state.token;
    if (state.token) {
      socket.auth = { token: state.token };
      socket.connect();
    }
  }
});

export const initSocket = (token: string) => {
  if (!socket) {
    socketToken = token;
    socket = io(process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000", {
      auth: { token },
      transports: ["websocket"],
      reconnectionAttempts: 5, // optional
    });

    socket.on("connect_error", (err) => {
      console.error("Socket connection error:", err.message);
    });

    socket.on("connect", () => {
      console.log("Socket connected:", socket?.id);
    });
  } else if (socketToken !== token) {
    socket.disconnect();
    socketToken = token;
    socket.auth = { token };
    socket.connect();
  } else if (!socket.connected && !socket.active) {
    socket.connect();
  }
  return socket;
};

export const getSocket = () => {
  if (!socket) throw new Error("Socket not initialized. Call initSocket(token) first.");
  return socket;
};
