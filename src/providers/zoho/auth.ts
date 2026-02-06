import { env } from "../../config/env.js";

let accessToken: string | null = null;
let tokenExpiresAt = 0;

const TOKEN_REFRESH_BUFFER_MS = 10 * 60 * 1000; // Refresh 10 min before expiry

export async function getAccessToken(): Promise<string> {
  if (accessToken && Date.now() < tokenExpiresAt - TOKEN_REFRESH_BUFFER_MS) {
    return accessToken;
  }
  return refreshAccessToken();
}

async function refreshAccessToken(): Promise<string> {
  const params = new URLSearchParams({
    refresh_token: env.ZOHO_REFRESH_TOKEN,
    client_id: env.ZOHO_CLIENT_ID,
    client_secret: env.ZOHO_CLIENT_SECRET,
    grant_type: "refresh_token",
  });

  const res = await fetch(`${env.ZOHO_ACCOUNTS_URL}/oauth/v2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Zoho token refresh failed (${res.status}): ${body}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };

  if (!data.access_token) {
    throw new Error(`Zoho token refresh returned no access_token: ${JSON.stringify(data)}`);
  }

  accessToken = data.access_token;
  // expires_in is seconds; convert to ms
  tokenExpiresAt = Date.now() + data.expires_in * 1000;

  console.error(`[zoho/auth] Access token refreshed, expires in ${data.expires_in}s`);
  return accessToken;
}
