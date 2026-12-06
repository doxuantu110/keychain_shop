export function resolveEngravingFontFamily(fontNameOrId?: string): string {
  const lower = (fontNameOrId || "").toLowerCase();
  if (lower.includes("playfair")) {
    return "var(--font-playfair), Georgia, serif";
  }
  if (lower.includes("dancing")) {
    return "var(--font-dancing), cursive";
  }
  if (lower.includes("oswald")) {
    return "var(--font-oswald), Impact, sans-serif";
  }
  if (lower.includes("montserrat")) {
    return "var(--font-montserrat), sans-serif";
  }
  return "inherit";
}

export function resolveCanvasFontFamily(fontNameOrId?: string): string {
  const lower = (fontNameOrId || "").toLowerCase();
  if (lower.includes("playfair")) return '"Playfair Display", Georgia, serif';
  if (lower.includes("dancing")) return '"Dancing Script", cursive';
  if (lower.includes("oswald")) return '"Oswald", sans-serif';
  if (lower.includes("montserrat")) return '"Montserrat", sans-serif';
  return "Inter, sans-serif";
}

export function isUppercaseEngravingFont(fontNameOrId?: string): boolean {
  return (fontNameOrId || "").toLowerCase().includes("oswald");
}
