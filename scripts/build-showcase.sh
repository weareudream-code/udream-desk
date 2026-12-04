#!/usr/bin/env bash
# Builds the offline /showcase page as a static site (for GitHub Pages).
# It needs no database or API key: the conversations are scripted in lib/showcase.ts.
# Usage: BASE_PATH=/udream-desk scripts/build-showcase.sh   -> output in showcase-site/
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BUILD="$ROOT/.showcase-build"
rm -rf "$BUILD" "$ROOT/showcase-site"
mkdir -p "$BUILD/app" "$BUILD/components" "$BUILD/lib"
cp "$ROOT/app/layout.tsx" "$ROOT/app/globals.css" "$ROOT/app/icon.png" "$ROOT/app/apple-icon.png" "$BUILD/app/"
cp "$ROOT/app/showcase/page.tsx" "$BUILD/app/page.tsx"
cp "$ROOT/components/Showcase.tsx" "$ROOT/components/Logo.tsx" "$BUILD/components/"
cp "$ROOT/lib/showcase.ts" "$ROOT/lib/demo.ts" "$ROOT/lib/types.ts" "$BUILD/lib/"
cp -r "$ROOT/public" "$BUILD/public"
cp "$ROOT/tsconfig.json" "$BUILD/"
cat > "$BUILD/next.config.mjs" <<CFG
export default {
  output: "export",
  basePath: process.env.BASE_PATH || "",
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: process.env.BASE_PATH || "" },
};
CFG
cat > "$BUILD/package.json" <<'PKG'
{ "private": true, "scripts": { "build": "next build" } }
PKG
ln -s "$ROOT/node_modules" "$BUILD/node_modules"
(cd "$BUILD" && npx next build)
mv "$BUILD/out" "$ROOT/showcase-site"
touch "$ROOT/showcase-site/.nojekyll"
rm -rf "$BUILD"
echo "Static showcase ready in showcase-site/"
