import { z } from "zod";
import "dotenv/config";

const envSchema = z.object({
  ZOHO_CLIENT_ID: z.string().min(1, "ZOHO_CLIENT_ID is required"),
  ZOHO_CLIENT_SECRET: z.string().min(1, "ZOHO_CLIENT_SECRET is required"),
  ZOHO_REFRESH_TOKEN: z.string().min(1, "ZOHO_REFRESH_TOKEN is required"),
  API_SECRET: z.string().optional(),
  ZOHO_API_DOMAIN: z.string().url().default("https://www.zohoapis.com"),
  ZOHO_ACCOUNTS_URL: z.string().url().default("https://accounts.zoho.com"),
  PORT: z.coerce.number().int().positive().default(3000),
  SERVER_URL: z.string().url("SERVER_URL must be a valid URL (e.g. https://app.up.railway.app)"),
  OAUTH_APPROVAL_SECRET: z.string().min(1, "OAUTH_APPROVAL_SECRET is required — passphrase for consent screen"),
  OAUTH_CLIENT_ID: z.string().optional(),
  OAUTH_CLIENT_SECRET: z.string().optional(),
  REDIS_URL: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const errors = result.error.issues
      .map((i) => `  ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    console.error(`Environment validation failed:\n${errors}`);
    process.exit(1);
  }
  return result.data;
}

export const env = loadEnv();
