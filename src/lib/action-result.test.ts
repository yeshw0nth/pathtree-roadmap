import { describe, expect, it } from "vitest";
import { err, ok, type ActionResult } from "@/lib/action-result";

describe("action-result helpers", () => {
  it("returns a success result with typed data", () => {
    const result: ActionResult<{ id: string }> = ok({ id: "abc-123" });

    expect(result).toEqual({ ok: true, data: { id: "abc-123" } });
    if (result.ok) {
      expect(result.data.id).toBe("abc-123");
    }
  });

  it("returns a failure result without fieldErrors when omitted", () => {
    const result = err("Something went wrong");

    expect(result).toEqual({ ok: false, error: "Something went wrong" });
    expect("fieldErrors" in result).toBe(false);
  });

  it("returns a failure result with fieldErrors when provided", () => {
    const fieldErrors = { email: ["Enter a valid email address."] };
    const result = err("Please fix the highlighted fields.", fieldErrors);

    expect(result).toEqual({
      ok: false,
      error: "Please fix the highlighted fields.",
      fieldErrors,
    });
  });
});
