export type BrandId = "Corelia" | "CoreliaAcademy" | "CoreliaLabs";
export type Shape = "horizontal" | "full-horizontal" | "vertical";
export type Variant = "primary" | "mono" | "simple";
export type Background = "onwhite" | "onblack";
export type Format = "svg" | "png";

/** Shapes follow the files shipped in the Brand Kit folder. */
export const BRANDS: readonly { id: BrandId; shapes: readonly Shape[] }[] = [
  { id: "Corelia", shapes: ["horizontal", "vertical"] },
  { id: "CoreliaAcademy", shapes: ["horizontal", "full-horizontal", "vertical"] },
  { id: "CoreliaLabs", shapes: ["horizontal", "full-horizontal", "vertical"] },
];
export const VARIANTS: readonly Variant[] = ["primary", "mono", "simple"];
export const BACKGROUNDS: readonly Background[] = ["onwhite", "onblack"];
export const FORMATS: readonly Format[] = ["svg", "png"];

type AssetModule = string | { src: string };

// Vite resolves every file to its hashed URL under /_astro/. "?no-inline" keeps the small SVGs as real files.
const FILES = import.meta.glob<AssetModule>("../assets/brand/**/*.{svg,png}", {
  eager: true,
  query: "?no-inline",
  import: "default",
});

export function logoFile(brand: BrandId, shape: Shape, bg: Background, variant: Variant, format: Format) {
  return `${brand.toLowerCase()}-${shape}-${bg}-${variant}.${format}`;
}

function logoDir(brand: BrandId, bg: Background, variant: Variant, format: Format) {
  return `${brand}/${bg}/${variant}/${format}`;
}

/** Build-time URL of one logo file. Throws when the Brand Kit has no such file. */
export function logoPath(brand: BrandId, shape: Shape, bg: Background, variant: Variant, format: Format) {
  const key = `../assets/brand/${logoDir(brand, bg, variant, format)}/${logoFile(brand, shape, bg, variant, format)}`;
  const asset = FILES[key];
  if (!asset) throw new Error(`Missing Brand Kit file: ${key}`);
  return typeof asset === "string" ? asset : asset.src;
}

/** Every logo of one format: the URL to fetch and the path inside the zip (same layout as the Brand Kit folder). */
export function allLogos(format: Format) {
  return BRANDS.flatMap((b) =>
    b.shapes.flatMap((shape) =>
      BACKGROUNDS.flatMap((bg) =>
        VARIANTS.map((variant) => ({
          path: logoPath(b.id, shape, bg, variant, format),
          zipName: `${logoDir(b.id, bg, variant, format)}/${logoFile(b.id, shape, bg, variant, format)}`,
        })),
      ),
    ),
  );
}
