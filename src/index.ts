import express from "express";
import cors from "cors";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { mcpAuthRouter } from "@modelcontextprotocol/sdk/server/auth/router.js";
import { requireBearerAuth } from "@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js";
import { createServer } from "./server.js";
import { env } from "./config/env.js";
import { JscsOAuthProvider } from "./auth/provider.js";

const provider = new JscsOAuthProvider();
const app = express();

// ── Global middleware ────────────────────────────────────────────────

app.set("trust proxy", 1); // Railway runs behind a reverse proxy
app.use(cors());

// ── OAuth routes (/.well-known/*, /authorize, /token, /register, /revoke) ──

const serverUrl = new URL(env.SERVER_URL);
const mcpUrl = new URL("/mcp", env.SERVER_URL);

app.use(
  mcpAuthRouter({
    provider,
    issuerUrl: serverUrl,
    resourceServerUrl: mcpUrl,
  }),
);

// ── Health check (unauthenticated) ───────────────────────────────────

app.get("/health", (_req, res) => {
  res.json({ status: "ok", version: "0.1.0" });
});

// ── MCP endpoint (OAuth-protected) ───────────────────────────────────

const sessions = new Map<string, StreamableHTTPServerTransport>();

const bearerAuth = requireBearerAuth({ verifier: provider });

// POST /mcp — JSON-RPC requests
app.post("/mcp", bearerAuth, express.json(), async (req, res) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;

  // Existing session
  if (sessionId && sessions.has(sessionId)) {
    const transport = sessions.get(sessionId)!;
    await transport.handleRequest(req, res, req.body);
    return;
  }

  // New session — must be an initialize request
  if (!sessionId && isInitializeRequest(req.body)) {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: () => crypto.randomUUID(),
      onsessioninitialized: (sid) => {
        sessions.set(sid, transport);
      },
    });

    transport.onclose = () => {
      const sid = transport.sessionId;
      if (sid) sessions.delete(sid);
    };

    const server = createServer();
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
    return;
  }

  res.status(400).json({
    error: "Invalid request. Missing session ID or not an initialize request.",
  });
});

// GET /mcp — SSE stream
app.get("/mcp", bearerAuth, async (req, res) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;
  if (!sessionId || !sessions.has(sessionId)) {
    res.status(400).json({ error: "Invalid or missing session ID" });
    return;
  }
  const transport = sessions.get(sessionId)!;
  await transport.handleRequest(req, res);
});

// DELETE /mcp — session cleanup
app.delete("/mcp", bearerAuth, async (req, res) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;
  if (!sessionId || !sessions.has(sessionId)) {
    res.status(404).json({ error: "Session not found" });
    return;
  }
  const transport = sessions.get(sessionId)!;
  await transport.close();
  sessions.delete(sessionId);
  res.status(200).end();
});

// ── Start server ─────────────────────────────────────────────────────

app.listen(env.PORT, () => {
  console.error(`JSCS MCP Server listening on port ${env.PORT}`);
  console.error(`  MCP endpoint: ${env.SERVER_URL}/mcp`);
  console.error(`  Health check: ${env.SERVER_URL}/health`);
  console.error(`  OAuth metadata: ${env.SERVER_URL}/.well-known/oauth-authorization-server`);
});
