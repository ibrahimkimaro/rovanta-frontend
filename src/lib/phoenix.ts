import { Socket } from "phoenix";

export function resolvePhoenixWsUrl(): string {
  if (typeof window !== "undefined") {
    if (window.location.protocol === "https:") {
      return `wss://${window.location.host}/socket`;
    }
    return `ws://${window.location.hostname}:4000/socket`;
  }
  return process.env.NEXT_PUBLIC_CHAT_WS_URL || "ws://localhost:4000/socket";
}

export const CHAT_WS_URL = resolvePhoenixWsUrl();

export interface PhoenixMessage {
  id: string; // client_id
  seq?: number;
  topic: string;
  author_id: string;
  author_name: string;
  author_username: string;
  text: string;
  inserted_at?: string;
  timestamp?: string;
}

export function directTopic(userIdA: string, userIdB: string): string {
  const [a, b] = [userIdA, userIdB].sort();
  return `direct:${a}_${b}`;
}

export function createChatSocket(chatToken: string): Socket {
  const socket = new Socket(resolvePhoenixWsUrl(), {
    params: { token: chatToken },
    reconnectAfterMs: (tries: number) => [1000, 2000, 5000, 10000][tries - 1] || 10000,
  });
  socket.connect();
  return socket;
}
