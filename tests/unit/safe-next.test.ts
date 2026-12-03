import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";

describe("safeNext (post-login redirect)", () => {
  it("allows same-site paths", () => {
    expect(safeNext("/f/abc12345")).toBe("/f/abc12345");
    expect(safeNext("/forms/1/edit?x=1")).toBe("/forms/1/edit?x=1");
  });

  it.each(["https://evil.com", "//evil.com", "/\\evil.com", "evil.com", "", null, undefined, 42])(
    "falls back to /dashboard for %j",
    (value) => {
      expect(safeNext(value)).toBe("/dashboard");
    },
  );
});
