import { describe, expect, it } from "vitest";
import { parseEnv } from "@/config/env";

describe("parseEnv", () => {
  it("accepts empty or unset environment variables during local setup", () => {
    const parsed = parseEnv({
      NEXT_PUBLIC_APP_URL: "",
      NEXT_PUBLIC_SUPABASE_URL: undefined,
    });

    expect(parsed.NEXT_PUBLIC_APP_URL).toBeUndefined();
    expect(parsed.NEXT_PUBLIC_SUPABASE_URL).toBeUndefined();
  });

  it("validates well-formed URLs and emails", () => {
    const parsed = parseEnv({
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      RESEND_FROM_EMAIL: "reports@example.com",
    });

    expect(parsed.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
    expect(parsed.RESEND_FROM_EMAIL).toBe("reports@example.com");
  });

  it("rejects malformed URLs", () => {
    expect(() =>
      parseEnv({
        NEXT_PUBLIC_SUPABASE_URL: "not-a-valid-url",
      })
    ).toThrow();
  });
});
