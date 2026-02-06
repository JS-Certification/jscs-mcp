import { ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { listModules, describeModule } from "../providers/zoho/metadata.js";

export function registerSchemaResources(server: McpServer): void {
  // ── Module list ────────────────────────────────────────────────────────

  server.resource(
    "modules",
    "jscs://modules",
    {
      title: "Available CRM Modules",
      description:
        "List of all available Zoho CRM modules with API names and descriptions. " +
        "Use these API names with describe_module tool or jscs://schema/{module} resources.",
      mimeType: "application/json",
    },
    async (uri) => {
      const modules = await listModules();
      const summary = modules.map((m) => ({
        api_name: m.api_name,
        label: m.plural_label,
        description: m.description ?? null,
      }));
      return {
        contents: [{ uri: uri.href, mimeType: "application/json", text: JSON.stringify(summary, null, 2) }],
      };
    },
  );

  // ── Per-module schema (dynamic template) ───────────────────────────────

  server.resource(
    "module-schema",
    new ResourceTemplate("jscs://schema/{module}", {
      list: async () => {
        const modules = await listModules();
        return {
          resources: modules.map((m) => ({
            uri: `jscs://schema/${m.api_name}`,
            name: `${m.plural_label} Schema`,
            description: `Field metadata for the ${m.plural_label} module, including types, picklist values, and JSCS authority annotations.`,
          })),
        };
      },
    }),
    {
      title: "Module Schema",
      description:
        "Complete field metadata for a Zoho CRM module — field names, data types, picklist values, " +
        "custom/read-only flags, and JSCS authority annotations (authoritative, freshness, business notes). " +
        "Consult this before composing COQL queries to know exact field API names and types.",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      const moduleName = variables.module as string;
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
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify(summary, null, 2),
          },
        ],
      };
    },
  );
}
