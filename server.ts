import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer } from "ws";
import {
  attachLiveTranslateSocket,
  translatePhrase,
} from "./server/liveTranslate.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Typed phrase translation endpoint for the Phrasebook quick-translate tool
  app.post("/api/translate", async (req, res) => {
    const result = await translatePhrase(req.body);
    res.status(result.status).json(result.body);
  });

  const server = http.createServer(app);

  if (isProduction) {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (req, res) => {
        if (
          req.path === "/api" ||
          req.path.startsWith("/api/") ||
          req.path.startsWith("/ws/")
        ) {
          res.status(404).json({ error: "Not found" });
          return;
        }
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  } else {
    const { createServer: createViteServer } = await import("vite");
    const hmrEnabled = process.env.DISABLE_HMR !== "true";
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrEnabled ? { server } : false,
        ws: hmrEnabled ? undefined : false,
      },
      appType: "spa",
    });

    if (!hmrEnabled) {
      // Vite 8 in middlewareMode still emits /@vite/client with a WebSocket probe to
      // port 24678 even when hmr: false and ws: false. Disable the HMR socket client
      // while preserving updateStyle/removeStyle/createHotContext for CSS and React.
      app.get("/@vite/client", async (_req, res, next) => {
        try {
          const result = await vite.transformRequest("/@vite/client");
          if (!result?.code) {
            next();
            return;
          }
          const patched = result.code
            .replace(
              /transport\.connect\(createHMRHandler\(handleMessage\)\);?/,
              "/* HMR disabled: skipped transport.connect */"
            )
            .replace(
              /createConnection:\s*\(\)\s*=>\s*new WebSocket\([^)]*\)/g,
              "createConnection: () => ({ readyState: 3, OPEN: 1, addEventListener() {}, removeEventListener() {}, send() {}, close() {} })"
            )
            .replace(
              /send\(data\)\s*\{\s*ws\.send\(JSON\.stringify\(data\)\);\s*\}/,
              "send() {}"
            )
            .replace(
              /else throw new SendBeforeConnectError\("send was called before connect"\);/,
              "else return;"
            )
            .replace(
              /const socket = new WebSocket\(socketUrl, "vite-ping"\);/,
              "return false;"
            );

          res.setHeader("Content-Type", "text/javascript");
          res.setHeader("Cache-Control", "no-store");
          res.send(patched);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(vite.middlewares);
  }

  // Use noServer mode so non-translation upgrade requests (e.g. Vite) are never destroyed by ws
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
  server.on("upgrade", (req, socket, head) => {
    let pathname = "";
    try {
      pathname = new URL(req.url || "/", "http://localhost").pathname;
    } catch {
      return;
    }
    if (pathname !== "/api/live-translate" && pathname !== "/ws/live-translate") {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req);
    });
  });

  wss.on("connection", (clientWs) => {
    attachLiveTranslateSocket(clientWs);
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Nudi server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
