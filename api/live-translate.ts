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
  attachLiveTranslateSocket(clientWs);
});

export default server;
