import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  salesGlossary,
  entityRelationships,
  authorityDeclarations,
} from "../config/schema-context.js";

export function registerContextResources(server: McpServer): void {
  // ── Sales glossary ─────────────────────────────────────────────────────

  server.resource(
    "sales-glossary",
    "jscs://glossary/sales",
    {
      title: "Sales Business Glossary",
      description:
        "Definitions of key business terms (Revenue, Pipeline, Win Rate, etc.) " +
        "and how they map to Zoho CRM fields and queries. Read this before composing COQL queries.",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: "text/markdown", text: salesGlossary }],
    }),
  );

  // ── Entity relationships ───────────────────────────────────────────────

  server.resource(
    "relationships",
    "jscs://relationships",
    {
      title: "Entity Relationships",
      description:
        "Map of how Zoho CRM modules relate to each other (Account → Deals, Contact → Activities, etc.). " +
        "Use this to understand which related_module to pass to get_related_records.",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: "text/markdown", text: entityRelationships }],
    }),
  );

  // ── Authority declarations ─────────────────────────────────────────────

  server.resource(
    "authority",
    "jscs://authority",
    {
      title: "Data Authority Declarations",
      description:
        "Declares which system is the source of truth for each data domain. " +
        "Tells you which fields to trust and which external systems are not yet integrated.",
      mimeType: "text/markdown",
    },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: "text/markdown", text: authorityDeclarations }],
    }),
  );
}
