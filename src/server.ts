import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerTools } from "./tools/zoho-tools.js";
import { registerSchemaResources } from "./resources/schema.js";
import { registerContextResources } from "./resources/context.js";

export function createServer(): McpServer {
  const server = new McpServer({
    name: "jscs-mcp",
    version: "0.1.0",
  });

  registerTools(server);
  registerSchemaResources(server);
  registerContextResources(server);

  return server;
}
