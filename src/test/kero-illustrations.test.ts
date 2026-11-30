import { describe, expect, it } from "vitest";
import { illustrationFromSvg, illustrationSvg, isIllustrationRequest } from "@/lib/kero-illustrations";

describe("Original SVG illustrations", () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 480"><path d="M10 20 L60 80" fill="none" stroke="blue"/></svg>';
  it("preserves generated geometry without selecting a template", () => {
    const result = illustrationFromSvg("Helicóptero", svg);
    expect(result).not.toBeNull();
    if (!result) throw new Error("SVG rejected");
    expect(illustrationSvg(result)).toContain('d="M10 20 L60 80"');
  });
  it("rejects scripts and external resources", () => {
    expect(illustrationFromSvg("Unsafe", svg.replace('</svg>', '<script>alert(1)</script></svg>'))).toBeNull();
    expect(illustrationFromSvg("Unsafe", svg.replace('fill="none"', 'fill="url(https://example.com/a)"'))).toBeNull();
    expect(illustrationFromSvg("Unsafe", svg.replace('<path ', '<path onclick="alert(1)" '))).toBeNull();
  });
  it("produces a scalable image at 2160 by 1440", () => {
    const image = illustrationFromSvg("Ilustración", svg);
    expect(image).not.toBeNull();
    if (!image) throw new Error("SVG rejected");
    expect(illustrationSvg(image)).toContain('width="2160"');
    expect(illustrationSvg(image)).toContain('height="1440"');
  });
  it("rejects incomplete SVG and invalid dimensions", () => {
    expect(illustrationFromSvg("Incomplete", '<svg><path>')).toBeNull();
    expect(illustrationFromSvg("Invalid", svg.replace('720 480', '0 480'))).toBeNull();
  });
  it("does not treat an image needed inside a web as a standalone drawing request", () => {
    expect(isIllustrationRequest("haz una web de café con imágenes")).toBe(false);
  });
});
