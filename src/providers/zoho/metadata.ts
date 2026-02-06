import { zohoRequest } from "./client.js";
import { cache } from "../../utils/cache.js";
import { fieldAnnotations, type FieldAnnotation } from "../../config/schema-context.js";

const MODULE_CACHE_TTL = 60 * 60 * 1000; // 1 hour
const FIELD_CACHE_TTL = 60 * 60 * 1000; // 1 hour

// ── Zoho API response types ────────────────────────────────────────────

export interface ZohoModule {
  api_name: string;
  module_name: string;
  singular_label: string;
  plural_label: string;
  description?: string;
  generated_type: string;
  viewable: boolean;
}

export interface ZohoPicklistValue {
  display_value: string;
  actual_value: string;
}

export interface ZohoField {
  api_name: string;
  field_label: string;
  data_type: string;
  length: number | null;
  read_only: boolean;
  custom_field: boolean;
  system_mandatory: boolean;
  pick_list_values?: ZohoPicklistValue[];
  lookup?: { module?: { api_name: string } };
  // JSCS annotations (merged from schema-context.ts)
  jscs?: FieldAnnotation;
}

// ── Module listing ─────────────────────────────────────────────────────

export async function listModules(): Promise<ZohoModule[]> {
  const cacheKey = "zoho:modules";
  const cached = cache.get<ZohoModule[]>(cacheKey);
  if (cached) return cached;

  const data = await zohoRequest<{ modules: ZohoModule[] }>({
    path: "/crm/v7/settings/modules",
  });

  const modules = (data.modules ?? []).filter((m) => m.viewable);
  cache.set(cacheKey, modules, MODULE_CACHE_TTL);
  return modules;
}

// ── Field metadata (merged with JSCS annotations) ──────────────────────

export async function describeModule(moduleName: string): Promise<ZohoField[]> {
  const cacheKey = `zoho:fields:${moduleName}`;
  const cached = cache.get<ZohoField[]>(cacheKey);
  if (cached) return cached;

  const data = await zohoRequest<{ fields: ZohoField[] }>({
    path: `/crm/v7/settings/fields`,
    params: { module: moduleName },
  });

  const annotations = fieldAnnotations[moduleName] ?? {};

  const fields = (data.fields ?? []).map((field) => {
    const annotation = annotations[field.api_name];
    if (annotation) {
      return { ...field, jscs: annotation };
    }
    return field;
  });

  cache.set(cacheKey, fields, FIELD_CACHE_TTL);
  return fields;
}
