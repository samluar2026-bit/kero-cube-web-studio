import { describe, expect, it } from "vitest";
import { prepareReactExport } from "@/lib/kero-react-export";

describe("React export", () => {
  it("creates a real JSX component containing the generated site", () => {
    const files = [{ path: "index.html", content: "<html><body>Café</body></html>" }];
    const output = prepareReactExport(files, "Café", null);
    expect(output.find((file) => file.path === "react/KeroSite.jsx")?.content).toContain("export default function KeroSite()");
    expect(output.find((file) => file.path === "react/KeroSite.jsx")?.content).toContain("Café");
    expect(output[0]).toEqual(files[0]);
  });
  it("does not duplicate the export on updates", () => {
    const once = prepareReactExport([{ path: "index.html", content: "<body>Web</body>" }], "Web", null);
    expect(prepareReactExport(once, "Web nueva", null).filter((file) => file.path === "react/KeroSite.jsx")).toHaveLength(1);
  });
});