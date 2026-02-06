import { createServer as createHttpServer } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { createServer } from "./server.js";
import { env } from "./config/env.js";

const sessions = new Map<string, StreamableHTTPServerTransport>();

async function handleMcpRequest(
  req: import("node:http").IncomingMessage,
  res: import("node:http").ServerResponse,
) {
  // Parse JSON body
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const body = JSON.parse(Buffer.concat(chunks).toString());

  const sessionId = req.headers["mcp-session-id"] as string | undefined;

  // Existing session — reuse transport
  if (sessionId && sessions.has(sessionId)) {
    const transport = sessions.get(sessionId)!;
    await transport.handleRequest(req, res, body);
    return;
  }

  // New session — must be an initialize request
  if (!sessionId && isInitializeRequest(body)) {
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
    await transport.handleRequest(req, res, body);
    return;
  }

  // Invalid request
  res.writeHead(400, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Invalid request. Missing session ID or not an initialize request." }));
}

async function handleGetSse(
  req: import("node:http").IncomingMessage,
  res: import("node:http").ServerResponse,
) {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;
  if (!sessionId || !sessions.has(sessionId)) {
    res.writeHead(400, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Invalid or missing session ID" }));
    return;
  }
  const transport = sessions.get(sessionId)!;
  await transport.handleRequest(req, res);
}

async function handleDeleteSession(
  req: import("node:http").IncomingMessage,
  res: import("node:http").ServerResponse,
) {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;
  if (!sessionId || !sessions.has(sessionId)) {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Session not found" }));
    return;
  }
  const transport = sessions.get(sessionId)!;
  await transport.close();
  sessions.delete(sessionId);
  res.writeHead(200);
  res.end();
}

const httpServer = createHttpServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${env.PORT}`);

  // Health check
  if (url.pathname === "/health" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", version: "0.1.0" }));
    return;
  }

  // MCP endpoint — require bearer token
  if (url.pathname === "/mcp") {
    const auth = req.headers.authorization;
    if (auth !== `Bearer ${env.API_SECRET}`) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Unauthorized" }));
      return;
    }
    try {
      if (req.method === "POST") {
        await handleMcpRequest(req, res);
      } else if (req.method === "GET") {
        await handleGetSse(req, res);
      } else if (req.method === "DELETE") {
        await handleDeleteSession(req, res);
      } else {
        res.writeHead(405);
        res.end();
      }
    } catch (err) {
      console.error("[http] Error handling MCP request:", err);
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Internal server error" }));
      }
    }
    return;
  }

  // 404
  res.writeHead(404);
  res.end();
});

httpServer.listen(env.PORT, () => {
  console.error(`JSCS MCP Server listening on port ${env.PORT}`);
  console.error(`  MCP endpoint: http://localhost:${env.PORT}/mcp`);
  console.error(`  Health check: http://localhost:${env.PORT}/health`);
});
