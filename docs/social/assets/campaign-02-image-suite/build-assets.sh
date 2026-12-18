#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT
FONT="/System/Library/Fonts/HelveticaNeue.ttc"

suite="$ROOT_DIR/image-suite-campaign-02-suite-base.png"
workspace="$ROOT_DIR/image-suite-campaign-02-workspace-base.png"
before_after="$ROOT_DIR/image-suite-campaign-02-before-after-base.png"
build="$ROOT_DIR/image-suite-campaign-02-build-base.png"

label() {
  magick -size "$1" xc:none -font "$FONT" -pointsize "$2" -fill '#7df9ff' \
    -gravity northwest -annotate +0+0 'VOLYNX' -fill '#f5f7fb' -pointsize "$3" \
    -annotate +0+42 'IMAGE SUITE' "$4"
}

copy_square() {
  local base="$1" lang="$2" title="$3" body="$4" out="$5"
  magick "$base" -resize '1200x1200^' -gravity center -extent 1200x1200 \
    -fill '#070912c8' -draw 'rectangle 0,0 1200,360' \
    -fill '#070912b8' -draw 'rectangle 0,920 1200,1200' "$TMP_DIR/base.png"
  label '1000x110' 34 22 "$TMP_DIR/label.png"
  magick -size '1000x230' xc:none -font "$FONT" -pointsize 76 -interline-spacing 6 \
    -fill '#f5f7fb' -gravity northwest -annotate +0+0 "$title" "$TMP_DIR/title.png"
  magick -size '1000x150' xc:none -font "$FONT" -pointsize 30 -interline-spacing 6 \
    -fill '#c5cede' -gravity northwest -annotate +0+0 "$body" "$TMP_DIR/body.png"
  magick "$TMP_DIR/base.png" "$TMP_DIR/label.png" -geometry +72+62 -composite \
    "$TMP_DIR/title.png" -geometry +72+175 -composite \
    "$TMP_DIR/body.png" -geometry +72+980 -composite \
    -set comment "VOLYNX Image Suite campaign 02 — $lang" "$out"
}

copy_landscape() {
  local lang="$1" title="$2" body="$3" out="$4"
  magick "$suite" -resize '1600x900^' -gravity center -extent 1600x900 \
    -fill '#070912bf' -draw 'rectangle 0,0 760,900' "$TMP_DIR/base.png"
  label '620x110' 34 22 "$TMP_DIR/label.png"
  magick -size '620x260' xc:none -font "$FONT" -pointsize 60 -interline-spacing 6 \
    -fill '#f5f7fb' -gravity northwest -annotate +0+0 "$title" "$TMP_DIR/title.png"
  magick -size '620x130' xc:none -font "$FONT" -pointsize 28 -interline-spacing 6 \
    -fill '#c5cede' -gravity northwest -annotate +0+0 "$body" "$TMP_DIR/body.png"
  magick "$TMP_DIR/base.png" "$TMP_DIR/label.png" -geometry +70+72 -composite \
    "$TMP_DIR/title.png" -geometry +70+220 -composite \
    "$TMP_DIR/body.png" -geometry +70+575 -composite \
    -fill '#7df9ff' -draw 'roundrectangle 70,760 420,828 30,30' \
    -font "$FONT" -pointsize 24 -fill '#070912' -annotate +102+803 'VOLYNX.COM/LAB' \
    -set comment "VOLYNX Image Suite campaign 02 — $lang" "$out"
}

copy_landscape pt \
  $'A melhor ferramenta\né a que não interrompe\no fluxo.' \
  $'Uma suíte para preparar imagens\nsem trocar de contexto.' \
  "$ROOT_DIR/image-suite-campaign-02-suite-pt-BR.png"
copy_landscape en \
  $'The best tool is the one\nthat does not break\nyour flow.' \
  $'One suite for image work\nwithout changing context.' \
  "$ROOT_DIR/image-suite-campaign-02-suite-en-GB.png"

copy_square "$workspace" pt \
  $'Resultado\nprimeiro.' \
  $'Um espaço de criação\nque deixa o trabalho aparecer.' \
  "$ROOT_DIR/image-suite-campaign-02-workspace-pt-BR.png"
copy_square "$workspace" en \
  $'Make the result\nthe first screen.' \
  $'A creative workspace\nthat lets the work lead.' \
  "$ROOT_DIR/image-suite-campaign-02-workspace-en-GB.png"

copy_square "$before_after" pt \
  $'Do bruto\nao pronto.' \
  $'Transformação visível.\nFluxo mais claro.' \
  "$ROOT_DIR/image-suite-campaign-02-before-after-pt-BR.png"
copy_square "$before_after" en \
  $'From raw\nto ready.' \
  $'A visible transformation.\nA clearer workflow.' \
  "$ROOT_DIR/image-suite-campaign-02-before-after-en-GB.png"

copy_square "$build" pt \
  $'Construindo\nem público.' \
  $'Produto bom aparece\nno cuidado com o fluxo.' \
  "$ROOT_DIR/image-suite-campaign-02-build-pt-BR.png"
copy_square "$build" en \
  $'Building\nin public.' \
  $'Good products show\nin the care of the flow.' \
  "$ROOT_DIR/image-suite-campaign-02-build-en-GB.png"

echo "Campaign 02 assets generated in $ROOT_DIR"
