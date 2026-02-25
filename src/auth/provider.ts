import { randomUUID, randomBytes } from "node:crypto";
import type { Response } from "express";
import type {
  OAuthServerProvider,
  AuthorizationParams,
} from "@modelcontextprotocol/sdk/server/auth/provider.js";
import type { OAuthRegisteredClientsStore } from "@modelcontextprotocol/sdk/server/auth/clients.js";
import type {
  OAuthClientInformationFull,
  OAuthTokenRevocationRequest,
  OAuthTokens,
} from "@modelcontextprotocol/sdk/shared/auth.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { renderConsentPage } from "./consent-page.js";
import { env } from "../config/env.js";
import type { PersistentStore, StoredClient } from "./store.js";

// ── Token TTLs ───────────────────────────────────────────────────────

const CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const ACCESS_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const REFRESH_TOKEN_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 days

// ── Persistent Clients Store ─────────────────────────────────────────

class PersistentClientsStore implements OAuthRegisteredClientsStore {
  constructor(private store: PersistentStore) {}

  async init(): Promise<void> {
    // Seed pre-configured client from env vars
    if (env.OAUTH_CLIENT_ID) {
      await this.store.setClient(env.OAUTH_CLIENT_ID, {
        client_id: env.OAUTH_CLIENT_ID,
        client_secret: env.OAUTH_CLIENT_SECRET,
        client_id_issued_at: Math.floor(Date.now() / 1000),
        client_secret_expires_at: 0,
        redirect_uris: [],
        token_endpoint_auth_method: "client_secret_post",
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        client_name: "Pre-configured Client",
      });
    }
  }

  async getClient(clientId: string): Promise<OAuthClientInformationFull | undefined> {
    const data = await this.store.getClient(clientId);
    return data ? (data as unknown as OAuthClientInformationFull) : undefined;
  }

  async registerClient(
    client: OAuthClientInformationFull,
  ): Promise<OAuthClientInformationFull> {
    const stored: StoredClient = {
      client_id: client.client_id,
      client_secret: client.client_secret,
      client_id_issued_at: client.client_id_issued_at ?? Math.floor(Date.now() / 1000),
      client_secret_expires_at: client.client_secret_expires_at ?? 0,
      redirect_uris: client.redirect_uris ?? [],
      token_endpoint_auth_method: client.token_endpoint_auth_method ?? "client_secret_post",
      grant_types: client.grant_types ?? ["authorization_code"],
      response_types: client.response_types ?? ["code"],
      client_name: client.client_name ?? "Unknown Client",
    };
    await this.store.setClient(client.client_id, stored);
    return client;
  }
}

// ── Auth code storage (in-memory — short-lived, no need to persist) ──

interface StoredCode {
  clientId: string;
  params: AuthorizationParams;
  createdAt: number;
}

// ── OAuth Server Provider ────────────────────────────────────────────

export class JscsOAuthProvider implements OAuthServerProvider {
  readonly clientsStore: OAuthRegisteredClientsStore;
  private codes = new Map<string, StoredCode>();
  private store: PersistentStore;

  constructor(store: PersistentStore) {
    this.store = store;
    const clientsStore = new PersistentClientsStore(store);
    this.clientsStore = clientsStore;
    // Fire and forget — seed pre-configured client
    clientsStore.init().catch((err) =>
      console.error("[OAuth] Failed to seed pre-configured client:", err),
    );
  }

  async authorize(
    client: OAuthClientInformationFull,
    params: AuthorizationParams,
    res: Response,
  ): Promise<void> {
    const req = (res as any).req;
    const isPost = req?.method === "POST";

    const oauthParams: Record<string, string> = {
      client_id: client.client_id,
      redirect_uri: params.redirectUri,
      code_challenge: params.codeChallenge,
      code_challenge_method: "S256",
      response_type: "code",
    };
    if (params.state) oauthParams.state = params.state;
    if (params.scopes?.length) oauthParams.scope = params.scopes.join(" ");
    if (params.resource) oauthParams.resource = params.resource.toString();

    if (isPost) {
      const passphrase = req.body?.passphrase;

      if (passphrase !== env.OAUTH_APPROVAL_SECRET) {
        res.status(200).type("html").send(
          renderConsentPage({
            clientName: client.client_name,
            error: "Incorrect passphrase. Please try again.",
            oauthParams,
          }),
        );
        return;
      }

      const code = randomUUID();
      this.codes.set(code, {
        clientId: client.client_id,
        params,
        createdAt: Date.now(),
      });

      const targetUrl = new URL(params.redirectUri);
      targetUrl.searchParams.set("code", code);
      if (params.state) targetUrl.searchParams.set("state", params.state);
      res.redirect(targetUrl.toString());
      return;
    }

    res.status(200).type("html").send(
      renderConsentPage({
        clientName: client.client_name,
        oauthParams,
      }),
    );
  }

  async challengeForAuthorizationCode(
    _client: OAuthClientInformationFull,
    authorizationCode: string,
  ): Promise<string> {
    const codeData = this.codes.get(authorizationCode);
    if (!codeData) throw new Error("Invalid authorization code");
    return codeData.params.codeChallenge;
  }

  async exchangeAuthorizationCode(
    client: OAuthClientInformationFull,
    authorizationCode: string,
    _codeVerifier?: string,
    _redirectUri?: string,
    _resource?: URL,
  ): Promise<OAuthTokens> {
    const codeData = this.codes.get(authorizationCode);
    if (!codeData) throw new Error("Invalid authorization code");

    if (codeData.clientId !== client.client_id) {
      throw new Error("Authorization code was not issued to this client");
    }

    if (Date.now() - codeData.createdAt > CODE_TTL_MS) {
      this.codes.delete(authorizationCode);
      throw new Error("Authorization code has expired");
    }

    this.codes.delete(authorizationCode);

    const accessToken = randomBytes(32).toString("hex");
    const refreshToken = randomBytes(32).toString("hex");
    const scopes = codeData.params.scopes ?? [];
    const resource = codeData.params.resource?.toString();

    await Promise.all([
      this.store.setToken(accessToken, {
        clientId: client.client_id,
        scopes,
        expiresAt: Date.now() + ACCESS_TOKEN_TTL_MS,
        resource,
        type: "access",
      }, ACCESS_TOKEN_TTL_MS),
      this.store.setToken(refreshToken, {
        clientId: client.client_id,
        scopes,
        expiresAt: Date.now() + REFRESH_TOKEN_TTL_MS,
        resource,
        type: "refresh",
      }, REFRESH_TOKEN_TTL_MS),
    ]);

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: "bearer",
      expires_in: Math.floor(ACCESS_TOKEN_TTL_MS / 1000),
      scope: scopes.join(" "),
    };
  }

  async exchangeRefreshToken(
    client: OAuthClientInformationFull,
    refreshToken: string,
    _scopes?: string[],
    _resource?: URL,
  ): Promise<OAuthTokens> {
    const tokenData = await this.store.getToken(refreshToken);
    if (!tokenData || tokenData.type !== "refresh") {
      throw new Error("Invalid refresh token");
    }

    if (tokenData.clientId !== client.client_id) {
      throw new Error("Refresh token was not issued to this client");
    }

    if (Date.now() > tokenData.expiresAt) {
      await this.store.deleteToken(refreshToken);
      throw new Error("Refresh token has expired");
    }

    // Revoke the old refresh token
    await this.store.deleteToken(refreshToken);

    // Issue new token pair
    const newAccessToken = randomBytes(32).toString("hex");
    const newRefreshToken = randomBytes(32).toString("hex");

    await Promise.all([
      this.store.setToken(newAccessToken, {
        clientId: client.client_id,
        scopes: tokenData.scopes,
        expiresAt: Date.now() + ACCESS_TOKEN_TTL_MS,
        resource: tokenData.resource,
        type: "access",
      }, ACCESS_TOKEN_TTL_MS),
      this.store.setToken(newRefreshToken, {
        clientId: client.client_id,
        scopes: tokenData.scopes,
        expiresAt: Date.now() + REFRESH_TOKEN_TTL_MS,
        resource: tokenData.resource,
        type: "refresh",
      }, REFRESH_TOKEN_TTL_MS),
    ]);

    return {
      access_token: newAccessToken,
      refresh_token: newRefreshToken,
      token_type: "bearer",
      expires_in: Math.floor(ACCESS_TOKEN_TTL_MS / 1000),
      scope: tokenData.scopes.join(" "),
    };
  }

  async verifyAccessToken(token: string): Promise<AuthInfo> {
    const tokenData = await this.store.getToken(token);
    if (!tokenData || tokenData.type !== "access") {
      throw new Error("Invalid access token");
    }

    if (Date.now() > tokenData.expiresAt) {
      await this.store.deleteToken(token);
      throw new Error("Access token has expired");
    }

    return {
      token,
      clientId: tokenData.clientId,
      scopes: tokenData.scopes,
      expiresAt: Math.floor(tokenData.expiresAt / 1000),
      resource: tokenData.resource ? new URL(tokenData.resource) : undefined,
    };
  }

  async revokeToken(
    _client: OAuthClientInformationFull,
    request: OAuthTokenRevocationRequest,
  ): Promise<void> {
    await this.store.deleteToken(request.token);
  }
}
