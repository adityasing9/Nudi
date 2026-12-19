import type { IncomingMessage, ServerResponse } from "node:http";
import { translatePhrase } from "../server/liveTranslate.ts";

const MAX_BODY_BYTES = 1024 * 1024;

type RequestWithBody = IncomingMessage & { body?: unknown };

function sendJson(res: ServerResponse, status: number, body: Record<string, unknown>) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

async function readJsonBody(req: RequestWithBody): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === "string") {
      return JSON.parse(req.body);
    }
    return req.body;
  }

  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) {
      throw new Error("Request body too large.");
    }
    chunks.push(buf);
  }
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export default async function handler(req: RequestWithBody, res: ServerResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    sendJson(res, 405, { error: "Method not allowed." });
    return;
  }

  let body: unknown;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    const message =
      err instanceof Error && err.message === "Request body too large."
        ? err.message
        : "Invalid JSON body.";
    sendJson(res, 400, { error: message });
    return;
  }

  const result = await translatePhrase(body);
  sendJson(res, result.status, result.body);
}
