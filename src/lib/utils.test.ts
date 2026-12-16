import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  it("joins truthy class names", () => {
    expect(cn("px-4", "py-2", "text-sm")).toBe("px-4 py-2 text-sm");
  });

  it("omits falsy values", () => {
    expect(cn("base", false && "hidden", null, undefined, "active")).toBe(
      "base active"
    );
  });
});
