import Redis from "ioredis";
const { default: IORedis } = Redis as any;

// ── Stored types ─────────────────────────────────────────────────────

export interface StoredToken {
  clientId: string;
  scopes: string[];
  expiresAt: number;
  resource?: string; // serialized URL
  type: "access" | "refresh";
}

export interface StoredClient {
  client_id: string;
  client_secret?: string;
  client_id_issued_at: number;
  client_secret_expires_at: number;
  redirect_uris: string[];
  token_endpoint_auth_method: string;
  grant_types: string[];
  response_types: string[];
  client_name: string;
}

// ── Store interface ──────────────────────────────────────────────────

export interface PersistentStore {
  // Tokens
  getToken(token: string): Promise<StoredToken | null>;
  setToken(token: string, data: StoredToken, ttlMs: number): Promise<void>;
  deleteToken(token: string): Promise<void>;

  // Clients
  getClient(clientId: string): Promise<StoredClient | null>;
  setClient(clientId: string, data: StoredClient): Promise<void>;
}

// ── Redis implementation ─────────────────────────────────────────────

const TOKEN_PREFIX = "mcp:token:";
const CLIENT_PREFIX = "mcp:client:";

export class RedisStore implements PersistentStore {
  private redis: InstanceType<typeof IORedis>;

  constructor(redisUrl: string) {
    this.redis = new IORedis(redisUrl, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    });
    this.redis.on("error", (err: Error) =>
      console.error("[RedisStore] connection error:", err.message),
    );
    this.redis.connect().catch((err: Error) =>
      console.error("[RedisStore] failed to connect:", err.message),
    );
  }

  async getToken(token: string): Promise<StoredToken | null> {
    const raw = await this.redis.get(TOKEN_PREFIX + token);
    return raw ? (JSON.parse(raw) as StoredToken) : null;
  }

  async setToken(token: string, data: StoredToken, ttlMs: number): Promise<void> {
    await this.redis.set(
      TOKEN_PREFIX + token,
      JSON.stringify(data),
      "PX",
      ttlMs,
    );
  }

  async deleteToken(token: string): Promise<void> {
    await this.redis.del(TOKEN_PREFIX + token);
  }

  async getClient(clientId: string): Promise<StoredClient | null> {
    const raw = await this.redis.get(CLIENT_PREFIX + clientId);
    return raw ? (JSON.parse(raw) as StoredClient) : null;
  }

  async setClient(clientId: string, data: StoredClient): Promise<void> {
    await this.redis.set(CLIENT_PREFIX + clientId, JSON.stringify(data));
  }
}

// ── In-memory fallback ───────────────────────────────────────────────

export class InMemoryStore implements PersistentStore {
  private tokens = new Map<string, StoredToken>();
  private clients = new Map<string, StoredClient>();

  async getToken(token: string): Promise<StoredToken | null> {
    const data = this.tokens.get(token);
    if (!data) return null;
    if (Date.now() > data.expiresAt) {
      this.tokens.delete(token);
      return null;
    }
    return data;
  }

  async setToken(token: string, data: StoredToken, _ttlMs: number): Promise<void> {
    this.tokens.set(token, data);
  }

  async deleteToken(token: string): Promise<void> {
    this.tokens.delete(token);
  }

  async getClient(clientId: string): Promise<StoredClient | null> {
    return this.clients.get(clientId) ?? null;
  }

  async setClient(clientId: string, data: StoredClient): Promise<void> {
    this.clients.set(clientId, data);
  }
}

// ── Factory ──────────────────────────────────────────────────────────

export function createStore(redisUrl?: string): PersistentStore {
  if (redisUrl) {
    console.error("[Store] Using Redis for persistent token/client storage");
    return new RedisStore(redisUrl);
  }
  console.error("[Store] No REDIS_URL — using in-memory storage (tokens lost on restart)");
  return new InMemoryStore();
}
