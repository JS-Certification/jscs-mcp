import express from "express";
import cors from "cors";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { mcpAuthRouter } from "@modelcontextprotocol/sdk/server/auth/router.js";
import { requireBearerAuth } from "@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js";
import { createServer } from "./server.js";
import { env } from "./config/env.js";
import { JscsOAuthProvider } from "./auth/provider.js";
import { createStore } from "./auth/store.js";

const store = createStore(env.REDIS_URL);
const provider = new JscsOAuthProvider(store);
const app = express();

// ── Global middleware ────────────────────────────────────────────────

app.set("trust proxy", 1); // Railway runs behind a reverse proxy
app.use(cors());

// ── OAuth routes (/.well-known/*, /authorize, /token, /register, /revoke) ──

const serverUrl = new URL(env.SERVER_URL);

app.use(
  mcpAuthRouter({
    provider,
    issuerUrl: serverUrl,
  }),
);

// ── Health check (unauthenticated) ───────────────────────────────────

app.get("/health", (_req, res) => {
  res.json({ status: "ok", version: "0.1.0" });
});

// ── MCP endpoint (OAuth-protected) ───────────────────────────────────

const sessions = new Map<string, StreamableHTTPServerTransport>();

const bearerAuth = requireBearerAuth({ verifier: provider });

// POST / — JSON-RPC requests
app.post("/", bearerAuth, express.json(), async (req, res) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;

  // Existing session
  if (sessionId && sessions.has(sessionId)) {
    const transport = sessions.get(sessionId)!;
    await transport.handleRequest(req, res, req.body);
    return;
  }

  // Stale session — tell client to re-initialize instead of generic 400
  if (sessionId && !sessions.has(sessionId)) {
    // If this is an initialize request with a stale session ID, allow re-init
    if (isInitializeRequest(req.body)) {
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

    // Non-init request with stale session — tell client to reconnect
    res.status(404).json({
      jsonrpc: "2.0",
      error: {
        code: -32000,
        message: "Session expired or server restarted. Please reconnect.",
      },
      id: req.body?.id ?? null,
    });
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
    jsonrpc: "2.0",
    error: {
      code: -32600,
      message: "Bad request. Send an initialize request to start a new session.",
    },
    id: req.body?.id ?? null,
  });
});

// GET / — SSE stream
app.get("/", bearerAuth, async (req, res) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;
  if (!sessionId || !sessions.has(sessionId)) {
    res.status(404).json({
      jsonrpc: "2.0",
      error: {
        code: -32000,
        message: "Session not found. Please reconnect.",
      },
      id: null,
    });
    return;
  }
  const transport = sessions.get(sessionId)!;
  await transport.handleRequest(req, res);
});

// DELETE / — session cleanup
app.delete("/", bearerAuth, async (req, res) => {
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
  console.error(`  MCP endpoint: ${env.SERVER_URL}/`);
  console.error(`  Health check: ${env.SERVER_URL}/health`);
  console.error(`  OAuth metadata: ${env.SERVER_URL}/.well-known/oauth-authorization-server`);
});
