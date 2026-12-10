import { describe, expect, it } from "vitest";

import { allLogos, BRANDS, logoPath } from "./brandLogos";

describe("Brand Kit logos", () => {
  it.each(["svg", "png"] as const)("resolves all 48 %s files to distinct URLs", (format) => {
    const logos = allLogos(format);
    expect(logos).toHaveLength(48);
    expect(new Set(logos.map((logo) => logo.path)).size).toBe(48);
    expect(new Set(logos.map((logo) => logo.zipName)).size).toBe(48);
  });

  it("returns real file URLs, never inlined data URIs", () => {
    for (const { path } of [...allLogos("svg"), ...allLogos("png")]) {
      expect(typeof path).toBe("string");
      expect(path).not.toMatch(/^data:/);
      expect(path).toMatch(/\.(svg|png)(\?.*)?$/);
    }
  });

  it("keeps the Brand Kit folder layout inside the zip", () => {
    expect(allLogos("svg").map((logo) => logo.zipName)).toContain(
      "CoreliaAcademy/onblack/mono/svg/coreliaacademy-horizontal-onblack-mono.svg",
    );
  });

  it("lists the shapes the kit ships", () => {
    expect(BRANDS.map((brand) => [brand.id, brand.shapes.length])).toEqual([
      ["Corelia", 2],
      ["CoreliaAcademy", 3],
      ["CoreliaLabs", 3],
    ]);
  });

  it("throws for a shape a brand does not have", () => {
    expect(() => logoPath("Corelia", "full-horizontal", "onwhite", "primary", "svg")).toThrow(/Missing Brand Kit file/);
  });
});
