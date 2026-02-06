import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { zohoRequest } from "../providers/zoho/client.js";
import { listModules, describeModule } from "../providers/zoho/metadata.js";
import { validateCOQL } from "../utils/query-validator.js";
import { cache } from "../utils/cache.js";

const QUERY_CACHE_TTL = 5 * 60 * 1000; // 5 min

export function registerTools(server: McpServer): void {
  // ── list_modules ───────────────────────────────────────────────────────

  server.tool(
    "list_modules",
    "List all available Zoho CRM modules (Deals, Contacts, Accounts, etc.) with descriptions. " +
      "Use this to discover which modules exist before querying or inspecting schema.",
    {},
    async () => {
      const modules = await listModules();
      const summary = modules.map((m) => ({
        api_name: m.api_name,
        label: m.plural_label,
        description: m.description ?? null,
      }));
      return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
    },
  );

  // ── describe_module ────────────────────────────────────────────────────

  server.tool(
    "describe_module",
    "Returns complete field metadata for a Zoho CRM module including: field names (API names), " +
      "data types, picklist values, whether fields are custom, read-only status, and JSCS-specific " +
      "annotations like authority status, freshness SLA, and business notes. " +
      "Use this to understand what data is available before composing queries with run_query.",
    { module: z.string().describe("Zoho CRM module API name, e.g. 'Deals', 'Contacts', 'Accounts'") },
    async ({ module: moduleName }) => {
      const fields = await describeModule(moduleName);
      const summary = fields.map((f) => ({
        api_name: f.api_name,
        label: f.field_label,
        data_type: f.data_type,
        read_only: f.read_only,
        custom_field: f.custom_field,
        mandatory: f.system_mandatory,
        picklist_values: f.pick_list_values?.map((v) => v.actual_value) ?? null,
        lookup_module: f.lookup?.module?.api_name ?? null,
        ...(f.jscs ? { jscs: f.jscs } : {}),
      }));
      return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
    },
  );

  // ── run_query ──────────────────────────────────────────────────────────

  server.tool(
    "run_query",
    "Execute a read-only COQL (CRM Object Query Language) query against Zoho CRM. " +
      "Only SELECT statements are allowed. Supports WHERE, ORDER BY, LIMIT (max 2000). " +
      "Use the 'page' parameter for pagination. " +
      "Consult the schema resources (jscs://schema/{module}) to discover field names and types before querying. " +
      "Consult the glossary resource (jscs://glossary/sales) to understand business definitions before composing queries.",
    {
      query: z.string().describe("COQL SELECT query, e.g. \"SELECT Deal_Name, Amount FROM Deals WHERE Stage = 'Closed Won'\""),
      page: z.number().int().positive().optional().describe("Page number for pagination (default 1)"),
    },
    async ({ query, page }) => {
      const validation = validateCOQL(query);
      if (!validation.valid) {
        return {
          isError: true,
          content: [{ type: "text", text: `Query validation failed: ${validation.error}` }],
        };
      }

      const pageNum = page ?? 1;
      const cacheKey = `coql:${query}:page${pageNum}`;
      const cached = cache.get<unknown>(cacheKey);
      if (cached) {
        return { content: [{ type: "text", text: JSON.stringify(cached, null, 2) }] };
      }

      const body: Record<string, unknown> = { select_query: query };
      if (pageNum > 1) {
        body.page = pageNum;
      }

      const data = await zohoRequest<{ data?: unknown[]; info?: unknown }>({
        method: "POST",
        path: "/crm/v7/coql",
        body,
      });

      const result = { data: data.data ?? [], info: data.info ?? null };
      cache.set(cacheKey, result, QUERY_CACHE_TTL);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    },
  );

  // ── get_record ─────────────────────────────────────────────────────────

  server.tool(
    "get_record",
    "Fetch a single record by module and record ID, with all fields. " +
      "Use this when you have a specific record ID and need full details.",
    {
      module: z.string().describe("Zoho CRM module API name, e.g. 'Deals'"),
      record_id: z.string().describe("The record's unique ID"),
    },
    async ({ module: moduleName, record_id }) => {
      const data = await zohoRequest<{ data?: unknown[] }>({
        path: `/crm/v7/${moduleName}/${record_id}`,
      });

      const record = data.data?.[0] ?? null;
      if (!record) {
        return {
          isError: true,
          content: [{ type: "text", text: `Record not found: ${moduleName}/${record_id}` }],
        };
      }

      return { content: [{ type: "text", text: JSON.stringify(record, null, 2) }] };
    },
  );

  // ── get_related_records ────────────────────────────────────────────────

  server.tool(
    "get_related_records",
    "Fetch records related to a parent record. For example, get all Deals for an Account, " +
      "or all Contacts for a Deal. Consult the relationships resource (jscs://relationships) " +
      "to understand which modules are related.",
    {
      module: z.string().describe("Parent module API name, e.g. 'Accounts'"),
      record_id: z.string().describe("Parent record ID"),
      related_module: z.string().describe("Related module API name, e.g. 'Deals'"),
      page: z.number().int().positive().optional().describe("Page number for pagination (default 1)"),
    },
    async ({ module: moduleName, record_id, related_module, page }) => {
      const params: Record<string, string> = {};
      if (page && page > 1) {
        params.page = String(page);
      }

      const data = await zohoRequest<{ data?: unknown[]; info?: unknown }>({
        path: `/crm/v7/${moduleName}/${record_id}/${related_module}`,
        params,
      });

      const result = { data: data.data ?? [], info: data.info ?? null };
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    },
  );
}
