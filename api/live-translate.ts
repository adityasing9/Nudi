import http from "node:http";
import { WebSocketServer } from "ws";
import { attachLiveTranslateSocket } from "../server/liveTranslate.ts";

const server = http.createServer((_req, res) => {
  res.statusCode = 426;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ error: "WebSocket upgrade required" }));
});

const wss = new WebSocketServer({ server, maxPayload: 256 * 1024 });
wss.on("connection", (clientWs) => {
  // Proactively ask the client to perform a make-before-break reconnect 45s
  // before Vercel's 300s Function maxDuration cutoff.
  attachLiveTranslateSocket(clientWs, { maxSessionMs: 255_000 });
});

export default server;
