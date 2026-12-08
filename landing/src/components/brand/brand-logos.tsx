import { useState } from "react";
import type { ReactNode } from "react";

import { LandingTabPanelShell, LandingTabRow } from "@/components/landing/landing-tab-chrome";
import { useTranslations, type Lang, type TranslationKey } from "@/i18n/translations";
import {
  BACKGROUNDS,
  BRANDS,
  FORMATS,
  VARIANTS,
  allLogos,
  logoFile,
  logoPath,
  type Background,
  type BrandId,
  type Format,
  type Shape,
  type Variant,
} from "@/lib/brandLogos";
import { cn } from "@/lib/utils";
import { makeZip } from "@/lib/zip";

const SHAPE_KEY: Record<Shape, TranslationKey> = {
  horizontal: "brand.shape.horizontal",
  "full-horizontal": "brand.shape.fullHorizontal",
  vertical: "brand.shape.vertical",
};
const VARIANT_KEY: Record<Variant, TranslationKey> = {
  primary: "brand.variant.primary",
  mono: "brand.variant.mono",
  simple: "brand.variant.simple",
};
const BG_KEY: Record<Background, TranslationKey> = {
  onwhite: "brand.bg.onwhite",
  onblack: "brand.bg.onblack",
};

const chip =
  "h-9 cursor-pointer rounded-lg border border-border px-3 text-sm leading-[1.2] transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-60";
const chipActive = "border-border-strong bg-foreground/15";
const primaryButton =
  "inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-border-button bg-button-primary-background px-4 text-sm leading-[1.2] text-button-primary-foreground shadow-button-primary-glow transition-all duration-300 hover:bg-button-primary-background-hover";

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export default function BrandLogos({ lang = "en" }: { lang?: Lang }) {
  const t = useTranslations(lang);
  const [brandId, setBrandId] = useState<BrandId>("Corelia");
  const [variant, setVariant] = useState<Variant>("primary");
  const [shapePref, setShapePref] = useState<Shape>("horizontal");
  const [bg, setBg] = useState<Background>("onwhite");
  const [format, setFormat] = useState<Format>("svg");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  const brand = BRANDS.find((b) => b.id === brandId) ?? BRANDS[0];
  // A brand without the preferred shape (Corelia has no full-horizontal) falls back to its first shape.
  const shape = brand.shapes.includes(shapePref) ? shapePref : brand.shapes[0];
  const src = logoPath(brand.id, shape, bg, variant, format);
  const file = logoFile(brand.id, shape, bg, variant, format);

  const flash = (message: string) => {
    setStatus(message);
    setTimeout(() => setStatus(""), 1800);
  };

  async function copySvg() {
    try {
      const res = await fetch(logoPath(brand.id, shape, bg, variant, "svg"));
      if (!res.ok) throw new Error(String(res.status));
      await navigator.clipboard.writeText(await res.text());
      flash(t("brand.action.copied"));
    } catch {
      flash(t("brand.action.failed"));
    }
  }

  async function downloadZip(zipFormat: Format) {
    setBusy(true);
    setStatus(t("brand.action.preparing"));
    try {
      const entries = await Promise.all(
        allLogos(zipFormat).map(async ({ path, zipName }) => {
          const res = await fetch(path);
          if (!res.ok) throw new Error(path);
          return { name: zipName, data: new Uint8Array(await res.arrayBuffer()) };
        }),
      );
      saveBlob(makeZip(entries), `corelia-logo-${zipFormat}.zip`);
      setStatus("");
    } catch {
      flash(t("brand.action.failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <LandingTabRow
        columns={3}
        tabs={BRANDS.map((b) => ({ key: b.id, label: b.id }))}
        activeKey={brandId}
        onSelect={(key) => setBrandId(key as BrandId)}
        ariaLabel={t("brand.title")}
      />
      <LandingTabPanelShell
        variant="desktop"
        innerClassName="p-4 sm:p-6 md:p-8 rounded-[20px] md:rounded-[36px]"
      >
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap gap-x-8 gap-y-4">
            <Group label={t("brand.label.variant")}>
              {VARIANTS.map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={variant === v}
                  className={cn(chip, variant === v && chipActive)}
                  onClick={() => setVariant(v)}
                >
                  {t(VARIANT_KEY[v])}
                </button>
              ))}
            </Group>
            <Group label={t("brand.label.shape")}>
              {brand.shapes.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={shape === s}
                  className={cn(chip, shape === s && chipActive)}
                  onClick={() => setShapePref(s)}
                >
                  {t(SHAPE_KEY[s])}
                </button>
              ))}
            </Group>
            <Group label={t("brand.label.background")}>
              {BACKGROUNDS.map((b) => (
                <button
                  key={b}
                  type="button"
                  aria-pressed={bg === b}
                  className={cn(chip, bg === b && chipActive)}
                  onClick={() => setBg(b)}
                >
                  {t(BG_KEY[b])}
                </button>
              ))}
            </Group>
            <Group label={t("brand.label.format")}>
              {FORMATS.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={format === f}
                  className={cn(chip, format === f && chipActive)}
                  onClick={() => setFormat(f)}
                >
                  {f.toUpperCase()}
                </button>
              ))}
            </Group>
          </div>

          {/* The stage shows the logo on the real white / black background it is designed for. */}
          <div
            className={cn(
              "flex min-h-[220px] items-center justify-center rounded-[16px] border border-border p-6 sm:min-h-[320px] sm:p-10",
              bg === "onwhite" ? "bg-white" : "bg-black",
            )}
          >
            <img
              src={src}
              alt={`${brand.id} – ${t(SHAPE_KEY[shape])} – ${t(VARIANT_KEY[variant])} – ${t(BG_KEY[bg])}`}
              className="max-h-[220px] max-w-full sm:max-h-[260px]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p
              className="text-xs uppercase text-muted-foreground"
              style={{ fontFamily: "var(--font-number)" }}
            >
              {file}
            </p>
            <div className="flex flex-wrap gap-2">
              <a href={src} download={file} className={primaryButton}>
                {t("brand.action.download")} {format.toUpperCase()}
              </a>
              {format === "svg" ? (
                <button type="button" className={chip} onClick={copySvg}>
                  {t("brand.action.copy")}
                </button>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-6">
            {FORMATS.map((f) => (
              <button
                key={f}
                type="button"
                disabled={busy}
                className={chip}
                onClick={() => downloadZip(f)}
              >
                {t(f === "svg" ? "brand.action.zipSvg" : "brand.action.zipPng")}
              </button>
            ))}
            <span role="status" aria-live="polite" className="text-sm text-muted-foreground">
              {status}
            </span>
          </div>
        </div>
      </LandingTabPanelShell>
    </div>
  );
}
