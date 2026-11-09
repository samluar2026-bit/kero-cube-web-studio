import { describe, expect, it } from "vitest";

import { DEFAULT_ICON, buildPreviewDoc } from "@/lib/kero-preview";

const files = [
  {
    path: "index.html",
    content:
      '<html><head><link rel="stylesheet" href="styles.css"></head><body><img src="{{KERO_ICON}}"><script src="./script.js"></script></body></html>',
  },
  { path: "styles.css", content: "body{color:red}" },
  { path: "script.js", content: "console.log('hola')" },
];

describe("Kero preview", () => {
  it("inlines the linked stylesheet", () => {
    const doc = buildPreviewDoc(files);
    expect(doc).toContain("<style>\nbody{color:red}\n</style>");
    expect(doc).not.toContain('href="styles.css"');
  });

  it("inlines the linked script", () => {
    const doc = buildPreviewDoc(files);
    expect(doc).toContain("console.log('hola')");
    expect(doc).not.toContain('src="./script.js"');
  });

  it("uses the uploaded icon when there is one", () => {
    const doc = buildPreviewDoc(files, { iconDataUrl: "data:image/png;base64,AAA" });
    expect(doc).toContain('src="data:image/png;base64,AAA"');
  });

  it("falls back to the normal icon without an upload", () => {
    const doc = buildPreviewDoc(files);
    expect(doc).toContain(DEFAULT_ICON);
  });

  it("exposes saved secrets to the site as window.KERO_SECRETS", () => {
    const doc = buildPreviewDoc(files, { secrets: { MAPS_KEY: "abc" } });
    expect(doc).toContain('window.KERO_SECRETS={"MAPS_KEY":"abc"}');
  });

  it("returns nothing when there is no html page", () => {
    expect(buildPreviewDoc([{ path: "styles.css", content: "" }])).toBe("");
  });
});
