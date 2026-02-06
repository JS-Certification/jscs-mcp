const FORBIDDEN_KEYWORDS = [
  "INSERT",
  "UPDATE",
  "DELETE",
  "DROP",
  "ALTER",
  "CREATE",
  "TRUNCATE",
  "REPLACE",
  "MERGE",
];

export function validateCOQL(query: string): { valid: boolean; error?: string } {
  const trimmed = query.trim();

  if (!trimmed) {
    return { valid: false, error: "Query cannot be empty" };
  }

  if (!/^SELECT\b/i.test(trimmed)) {
    return { valid: false, error: "Only SELECT queries are allowed. Query must start with SELECT." };
  }

  const upper = trimmed.toUpperCase();
  for (const keyword of FORBIDDEN_KEYWORDS) {
    // Match keyword as a whole word (not part of a field name)
    const regex = new RegExp(`\\b${keyword}\\b`);
    if (regex.test(upper)) {
      return { valid: false, error: `Forbidden keyword detected: ${keyword}. Only SELECT queries are allowed.` };
    }
  }

  return { valid: true };
}
