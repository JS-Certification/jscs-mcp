/**
 * HTML consent page template for the OAuth authorization flow.
 * Shows a passphrase input form that preserves all OAuth query params.
 */

interface ConsentPageParams {
  clientName?: string;
  error?: string;
  /** All OAuth query params to preserve as hidden fields */
  oauthParams: Record<string, string>;
}

export function renderConsentPage({ clientName, error, oauthParams }: ConsentPageParams): string {
  const hiddenFields = Object.entries(oauthParams)
    .map(([k, v]) => `<input type="hidden" name="${escapeHtml(k)}" value="${escapeHtml(v)}" />`)
    .join("\n        ");

  const errorBlock = error
    ? `<div class="error">${escapeHtml(error)}</div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Authorize — JSCS MCP</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f5f5f5; display: flex; justify-content: center; align-items: center; min-height: 100vh; }
    .card { background: #fff; border-radius: 12px; box-shadow: 0 2px 12px rgba(0,0,0,.08); padding: 2rem; max-width: 400px; width: 100%; }
    h1 { font-size: 1.25rem; margin-bottom: .25rem; }
    .client { color: #666; font-size: .9rem; margin-bottom: 1.5rem; }
    label { display: block; font-size: .875rem; font-weight: 500; margin-bottom: .5rem; }
    input[type="password"] { width: 100%; padding: .625rem; border: 1px solid #ddd; border-radius: 6px; font-size: 1rem; }
    input[type="password"]:focus { outline: none; border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37,99,235,.1); }
    button { width: 100%; padding: .75rem; background: #2563eb; color: #fff; border: none; border-radius: 6px; font-size: 1rem; font-weight: 500; cursor: pointer; margin-top: 1rem; }
    button:hover { background: #1d4ed8; }
    .error { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; border-radius: 6px; padding: .75rem; margin-bottom: 1rem; font-size: .875rem; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Authorize Access</h1>
    <p class="client">${escapeHtml(clientName ?? "An application")} is requesting access to JSCS MCP Server.</p>
    ${errorBlock}
    <form method="POST" action="/authorize">
      ${hiddenFields}
      <label for="passphrase">Passphrase</label>
      <input type="password" id="passphrase" name="passphrase" required autocomplete="off" autofocus />
      <button type="submit">Approve</button>
    </form>
  </div>
</body>
</html>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
