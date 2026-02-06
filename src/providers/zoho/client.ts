import { env } from "../../config/env.js";
import { getAccessToken } from "./auth.js";

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

interface ZohoRequestOptions {
  method?: string;
  path: string;
  body?: unknown;
  params?: Record<string, string>;
}

export async function zohoRequest<T = unknown>(options: ZohoRequestOptions): Promise<T> {
  const { method = "GET", path, body, params } = options;

  const url = new URL(path, env.ZOHO_API_DOMAIN);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
  }

  let lastError: Error | null = null;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const token = await getAccessToken();

    const headers: Record<string, string> = {
      Authorization: `Zoho-oauthtoken ${token}`,
      "Content-Type": "application/json",
    };

    const res = await fetch(url.toString(), {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    // Rate limited — back off and retry
    if (res.status === 429) {
      const delay = BASE_DELAY_MS * Math.pow(2, attempt);
      console.error(`[zoho/client] Rate limited (429), retrying in ${delay}ms (attempt ${attempt + 1}/${MAX_RETRIES})`);
      await sleep(delay);
      continue;
    }

    // Server error — retry
    if (res.status >= 500) {
      const delay = BASE_DELAY_MS * Math.pow(2, attempt);
      console.error(`[zoho/client] Server error (${res.status}), retrying in ${delay}ms (attempt ${attempt + 1}/${MAX_RETRIES})`);
      lastError = new Error(`Zoho API error ${res.status}: ${await res.text()}`);
      await sleep(delay);
      continue;
    }

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Zoho API error ${res.status}: ${text}`);
    }

    return (await res.json()) as T;
  }

  throw lastError ?? new Error("Zoho API request failed after retries");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
