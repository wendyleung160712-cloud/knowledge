#!/usr/bin/env bash
# Build the three static apps the way GitHub Pages serves them.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

npm ci
npm run lint
npm run build

npm ci --prefix grade3-weekend-vocab
npm run lint --prefix grade3-weekend-vocab
npm run build --prefix grade3-weekend-vocab

npm ci --prefix study-hub
npm test --prefix study-hub
npm run lint --prefix study-hub
npm run build --prefix study-hub

rm -rf site
mkdir -p site/grade3 site/study
cp -a dist/. site/
cp -a grade3-weekend-vocab/dist/. site/grade3/
cp -a study-hub/dist/. site/study/
touch site/.nojekyll
echo "Site assembled in $root/site"
