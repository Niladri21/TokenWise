import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  GEMINI_API_KEY: z.string().min(1).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  RESEND_FROM_EMAIL: z.string().email().optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

/**
 * Validates optional environment variables using Zod.
 * Empty strings are normalized to undefined so unset placeholders do not crash local startup.
 */
export function parseEnv(raw: Record<string, string | undefined>): AppEnv {
  const normalized = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [
      key,
      value?.trim() === "" ? undefined : value,
    ])
  );

  return envSchema.parse(normalized);
}
