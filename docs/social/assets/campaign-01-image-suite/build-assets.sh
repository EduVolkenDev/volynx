#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT
FONT="/System/Library/Fonts/HelveticaNeue.ttc"

vertical="$ROOT_DIR/image-suite-campaign-01-vertical-base.png"
square="$ROOT_DIR/image-suite-campaign-01-square-base.png"
landscape="$ROOT_DIR/image-suite-campaign-01-landscape-base.png"

brand() {
  magick -size "$1" xc:none -font "$FONT" -pointsize "$2" \
    -fill '#7df9ff' -gravity northwest -annotate +0+0 'VOLYNX' \
    -fill '#f5f7fb' -font "$FONT" -pointsize "$3" -annotate +0+42 "$4" "$5"
}

headline() {
  magick -size "$1" xc:none -font "$FONT" -pointsize "$2" \
    -interline-spacing 8 -fill '#f5f7fb' -gravity northwest -annotate +0+0 "$3" "$4"
}

body() {
  magick -size "$1" xc:none -font "$FONT" -pointsize "$2" \
    -interline-spacing 6 -fill '#b8c1d4' -gravity northwest -annotate +0+0 "$3" "$4"
}

cta() {
  magick -size "$1" xc:none -font "$FONT" -pointsize "$2" \
    -fill '#070912' -gravity northwest -annotate +0+0 "$3" "$4"
}

make_vertical() {
  local lang="$1" headline_text="$2" body_text="$3" cta_text="$4" out="$5"
  local base="$TMP_DIR/vertical.png"
  magick "$vertical" -resize '1080x1920^' -gravity center -extent 1080x1920 \
    -fill '#070912c8' -draw 'rectangle 0,0 1080,650' \
    -fill '#070912b8' -draw 'rectangle 0,1650 1080,1920' "$base"
  brand '900x110' 34 22 'IMAGE SUITE' "$TMP_DIR/brand.png"
  headline '900x430' 66 "$headline_text" "$TMP_DIR/headline.png"
  body '900x130' 30 "$body_text" "$TMP_DIR/body.png"
  cta '360x78' 26 "$cta_text" "$TMP_DIR/cta.png"
  magick "$base" \
    "$TMP_DIR/brand.png" -geometry +72+70 -composite \
    "$TMP_DIR/headline.png" -geometry +72+215 -composite \
    "$TMP_DIR/body.png" -geometry +72+535 -composite \
    -fill '#7df9ff' -draw 'roundrectangle 72,1730 430,1810 32,32' \
    "$TMP_DIR/cta.png" -geometry +104+1752 -composite \
    -set comment "VOLYNX Image Suite campaign 01 — $lang" "$out"
}

make_square() {
  local lang="$1" title="$2" body_text="$3" out="$4"
  local base="$TMP_DIR/square.png"
  magick "$square" -resize '1200x1200^' -gravity center -extent 1200x1200 \
    -fill '#070912a8' -draw 'rectangle 0,0 1200,330' \
    -fill '#070912c0' -draw 'rectangle 0,900 1200,1200' "$base"
  brand '1000x110' 34 22 'IMAGE SUITE' "$TMP_DIR/brand.png"
  headline '1000x190' 82 "$title" "$TMP_DIR/headline.png"
  body '1000x150' 30 "$body_text" "$TMP_DIR/body.png"
  magick "$base" \
    "$TMP_DIR/brand.png" -geometry +72+62 -composite \
    "$TMP_DIR/headline.png" -geometry +72+172 -composite \
    "$TMP_DIR/body.png" -geometry +72+970 -composite \
    -set comment "VOLYNX Image Suite campaign 01 — $lang" "$out"
}

make_landscape() {
  local lang="$1" headline_text="$2" body_text="$3" out="$4"
  local base="$TMP_DIR/landscape.png"
  magick "$landscape" -resize '1600x900^' -gravity center -extent 1600x900 \
    -fill '#070912b8' -draw 'rectangle 0,0 760,900' "$base"
  brand '620x110' 34 22 'IMAGE SUITE' "$TMP_DIR/brand.png"
  headline '620x270' 62 "$headline_text" "$TMP_DIR/headline.png"
  body '620x150' 29 "$body_text" "$TMP_DIR/body.png"
  magick "$base" \
    "$TMP_DIR/brand.png" -geometry +70+72 -composite \
    "$TMP_DIR/headline.png" -geometry +70+220 -composite \
    "$TMP_DIR/body.png" -geometry +70+565 -composite \
    -fill '#7df9ff' -draw 'roundrectangle 70,760 420,828 30,30' \
    -font "$FONT" -pointsize 24 -fill '#070912' -annotate +102+803 'VOLYNX.COM/LAB' \
    -set comment "VOLYNX Image Suite campaign 01 — $lang" "$out"
}

make_vertical pt \
  $'Sua imagem não precisa\nir para um servidor.' \
  $'Processamento local\nno navegador.' \
  'TESTE A FERRAMENTA  →' \
  "$ROOT_DIR/image-suite-campaign-01-vertical-pt-BR.png"
make_vertical en \
  $'Your image does not need\nto leave your device.' \
  $'Local processing\nin the browser.' \
  'TRY THE TOOL  →' \
  "$ROOT_DIR/image-suite-campaign-01-vertical-en-GB.png"

make_square pt \
  'REMOVE BG' \
  $'Recorte limpo.\nFluxo sem atrito.' \
  "$ROOT_DIR/image-suite-campaign-01-square-pt-BR.png"
make_square en \
  'REMOVE BG' \
  $'Clean isolation.\nNo-friction workflow.' \
  "$ROOT_DIR/image-suite-campaign-01-square-en-GB.png"

make_landscape pt \
  $'Crie sem interromper\no fluxo.' \
  $'Upscale  ·  Compress  ·  Convert  ·  Remove BG' \
  "$ROOT_DIR/image-suite-campaign-01-landscape-pt-BR.png"
make_landscape en \
  $'Create without breaking\nthe flow.' \
  $'Upscale  ·  Compress  ·  Convert  ·  Remove BG' \
  "$ROOT_DIR/image-suite-campaign-01-landscape-en-GB.png"

echo "Campaign assets generated in $ROOT_DIR"
