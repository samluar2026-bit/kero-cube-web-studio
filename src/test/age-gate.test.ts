import { describe, expect, it } from "vitest";
import { evaluateAge } from "@/lib/age-gate";

describe("Kero age gate", () => {
  it("rejects users younger than 10", () => {
    expect(evaluateAge("9").status).toBe("too-young");
  });

  it("lets a 10-year-old enter as junior", () => {
    expect(evaluateAge("10")).toEqual({ status: "junior", age: 10 });
  });

  it("treats 17 as junior", () => {
    expect(evaluateAge("17").status).toBe("junior");
  });

  it("treats 18 as adult", () => {
    expect(evaluateAge("18")).toEqual({ status: "adult", age: 18 });
  });

  it("rejects empty or non-numeric input", () => {
    expect(evaluateAge("").status).toBe("invalid");
    expect(evaluateAge("abc").status).toBe("invalid");
    expect(evaluateAge("12.5").status).toBe("invalid");
  });

  it("rejects ages above 120", () => {
    expect(evaluateAge("121").status).toBe("invalid");
  });
});
