#!/usr/bin/env bash
# Build the GitHub Pages site: promo page at the root, web app under app/.
#   scripts/build-site.sh -> _site/   (relative paths, so it works on github.io/tiny-table/ and a custom domain)
set -euo pipefail
BASE="${BASE:-./}"
cd "$(dirname "$0")/.."
npm run build -- --base="${BASE}" --outDir=_site/app --emptyOutDir
cp site/index.html site/site.css site/site.js public/favicon.svg public/icon.svg public/apple-touch-icon.png _site/
echo "Built _site (promo at the root, app under app/)"
