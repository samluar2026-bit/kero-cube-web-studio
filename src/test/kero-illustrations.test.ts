import { describe, expect, it } from "vitest";
import { createKeroIllustration, isIllustrationRequest } from "@/lib/kero-illustrations";

describe("Local SVG illustrations", () => {
  it("draws requested subjects without replacing unsupported ones with an emoji", () => {
    expect(createKeroIllustration("haz una imagen de un perro")?.title).toBe("Perro");
    expect(createKeroIllustration("haz una imagen de un helicóptero")).toBeNull();
  });
  it("changes the composition for requested scenery and details", () => {
    const day = createKeroIllustration("haz una imagen de un perro");
    const night = createKeroIllustration("haz una imagen de un perro azul de noche con gafas");
    expect(night?.dataUrl).not.toBe(day?.dataUrl);
    expect(decodeURIComponent(night?.dataUrl ?? "")).toContain('id="kero-edit-glasses"');
  });
  it("produces a scalable image at 2160 by 1440", () => {
    const image = createKeroIllustration("haz una imagen de una casa");
    expect(decodeURIComponent(image?.dataUrl ?? "")).toContain('width="2160" height="1440" viewBox="0 0 720 480"');
  });
  it("does not treat an image needed inside a web as a standalone drawing request", () => {
    expect(isIllustrationRequest("haz una web de café con imágenes")).toBe(false);
  });
});
