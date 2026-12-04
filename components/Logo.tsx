/**
 * UDREAM ENT. wordmark. Black art on light backgrounds, white art on dark.
 * tone "auto" follows the visitor's light/dark setting; "white" and "black"
 * force one version (e.g. the console rail is always dark).
 */
// Set when the static showcase is served from a sub-path (GitHub Pages).
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function Logo({ height = 24, tone = "auto", className = "" }: { height?: number; tone?: "auto" | "white" | "black"; className?: string }) {
  const img = (src: string, cls: string) => (
    // Plain <img>: tiny static PNGs, no need for next/image.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="UDREAM ENT." height={height} width={Math.round((height * 800) / 216)} className={cls} />
  );
  if (tone === "white") return <span className={`brand ${className}`}>{img(`${BASE}/udream-ent-white.png`, "")}</span>;
  if (tone === "black") return <span className={`brand ${className}`}>{img(`${BASE}/udream-ent-black.png`, "")}</span>;
  return (
    <span className={`brand auto ${className}`}>
      {img(`${BASE}/udream-ent-black.png`, "on-light")}
      {img(`${BASE}/udream-ent-white.png`, "on-dark")}
    </span>
  );
}
