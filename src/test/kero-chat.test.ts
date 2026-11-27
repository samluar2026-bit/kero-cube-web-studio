import { describe, expect, it } from "vitest";

import { MAX_HISTORY, buildHistory, splitDataUrl } from "@/lib/kero-chat";

describe("Kero chat helpers", () => {
  it("keeps only the last 20 messages", () => {
    const entries = Array.from({ length: 25 }, (_, i) => ({ role: "user" as const, text: `m${i}` }));
    const history = buildHistory(entries);
    expect(history).toHaveLength(MAX_HISTORY);
    expect(history[0]?.text).toBe("m5");
  });

  it("drops empty messages", () => {
    expect(buildHistory([{ role: "kero", text: "   " }])).toEqual([]);
  });

  it("reads a png data URL", () => {
    expect(splitDataUrl("data:image/png;base64,AAA")).toEqual({ mimeType: "image/png", data: "AAA" });
  });

  it("rejects files that are not images", () => {
    expect(splitDataUrl("data:application/pdf;base64,AAA")).toBeNull();
  });
});
