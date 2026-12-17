#!/bin/sh
set -e
cd "$(dirname "$0")"
rm -rf dist
mkdir -p dist
npx esbuild src/main.tsx --bundle --minify --outdir=dist --entry-names=app --loader:.tsx=tsx --jsx=automatic --define:process.env.NODE_ENV='"production"'
cp index.html manifest.json manifest.webmanifest sw.js catalog.json finishing.json dist/
cp -r icons dist/
BUILD=$(date +%Y%m%d%H%M%S)
sed -i "s/__BUILD__/$BUILD/g" dist/sw.js
sed -i "s#\./app\.js\"#./app.js?v=$BUILD\"#; s#\./app\.css\"#./app.css?v=$BUILD\"#" dist/index.html
touch dist/.nojekyll
grep -o 'app\.[a-z]*?v=[0-9]*' dist/index.html
grep -o "hasr-[0-9]*" dist/sw.js | head -1
