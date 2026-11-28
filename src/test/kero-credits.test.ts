import { describe, expect, it } from "vitest";

import { nextReset, refresh, spend } from "@/lib/kero-credits";
import { shouldTryNextModel } from "@/lib/model-chain";

const at = (d: string) => new Date(d);

describe("Kero credits", () => {
  it("starts with 20", () => {
    expect(refresh(null, at("2026-11-28T10:00:00")).remaining).toBe(20);
  });
  it("one web job takes 20 to 19", () => {
    expect(spend(refresh(null, at("2026-11-28T10:00:00")))?.remaining).toBe(19);
  });
  it("cannot spend at 0", () => {
    expect(spend({ remaining: 0, periodStart: 0 })).toBeNull();
  });
  it("does not refill before 8 AM", () => {
    const s = { remaining: 0, periodStart: refresh(null, at("2026-11-28T09:00:00")).periodStart };
    expect(refresh(s, at("2026-11-29T07:59:00")).remaining).toBe(0);
  });
  it("refills to 20 at 8 AM", () => {
    const s = { remaining: 0, periodStart: refresh(null, at("2026-11-28T09:00:00")).periodStart };
    expect(refresh(s, at("2026-11-29T08:00:00")).remaining).toBe(20);
  });
  it("next refill is the coming 8 AM", () => {
    expect(nextReset(at("2026-11-28T23:00:00")).getTime()).toBe(at("2026-11-29T08:00:00").getTime());
  });
});

describe("Model fallback", () => {
  it("moves on after quota, missing model or outage", () => {
    for (const s of [429, 404, 400, 500, 502, 503]) expect(shouldTryNextModel(s)).toBe(true);
  });
});

import { deriveTouches } from "@/lib/kero-touches";

describe("Final touches", () => {
  it("only reports a photo search when the site really uses web photos", () => {
    const plain = deriveTouches([{ path: "index.html", content: "<h1>Hola</h1>" }]);
    expect(plain.some((t) => t.kind === "search")).toBe(false);
    const withPhotos = deriveTouches([{ path: "index.html", content: '<img src="https://loremflickr.com/800/600/coffee?lock=1">' }]);
    expect(withPhotos.some((t) => t.kind === "search")).toBe(true);
  });
});
