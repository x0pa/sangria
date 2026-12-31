#!/usr/bin/env bash
set -euo pipefail

VERSION="${1:-0.1.0}"
ARCH="${2:-amd64}"
BIN="${3:-./sangria}"
OUT_DIR="${4:-./dist}"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

PKG_NAME="sangria_${VERSION}_${ARCH}"
PKG_ROOT="$STAGE/$PKG_NAME"

mkdir -p \
  "$PKG_ROOT/DEBIAN" \
  "$PKG_ROOT/opt/sangria" \
  "$PKG_ROOT/usr/bin" \
  "$PKG_ROOT/usr/share/applications" \
  "$PKG_ROOT/usr/share/icons/hicolor/scalable/apps" \
  "$PKG_ROOT/usr/share/doc/sangria"

install -m 0755 "$BIN" "$PKG_ROOT/opt/sangria/sangria"
install -m 0755 "$ROOT/play.sh" "$PKG_ROOT/opt/sangria/play.sh"
if [[ -f /usr/local/lib/libwgpu_native.so ]]; then
  mkdir -p "$PKG_ROOT/opt/sangria/lib"
  install -m 0644 /usr/local/lib/libwgpu_native.so "$PKG_ROOT/opt/sangria/lib/libwgpu_native.so"
elif [[ -f "$HOME/.local/wgpu-native/lib/libwgpu_native.so" ]]; then
  mkdir -p "$PKG_ROOT/opt/sangria/lib"
  install -m 0644 "$HOME/.local/wgpu-native/lib/libwgpu_native.so" "$PKG_ROOT/opt/sangria/lib/libwgpu_native.so"
fi
install -m 0644 "$ROOT/packaging/sangria.desktop" "$PKG_ROOT/usr/share/applications/sangria.desktop"
install -m 0644 "$ROOT/packaging/sangria.svg" "$PKG_ROOT/usr/share/icons/hicolor/scalable/apps/sangria.svg"
install -m 0644 "$ROOT/LICENSE" "$PKG_ROOT/usr/share/doc/sangria/copyright"

cat > "$PKG_ROOT/usr/bin/sangria" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
exec /opt/sangria/play.sh "$@"
EOF
chmod 0755 "$PKG_ROOT/usr/bin/sangria"

INSTALLED_KB="$(du -sk "$PKG_ROOT/opt" "$PKG_ROOT/usr" | awk '{s+=$1} END {print s}')"

cat > "$PKG_ROOT/DEBIAN/control" <<EOF
Package: sangria
Version: ${VERSION}
Section: games
Priority: optional
Architecture: ${ARCH}
Installed-Size: ${INSTALLED_KB}
Maintainer: Sangria Contributors <https://github.com/x0pa/sangria>
Homepage: https://x0pa.github.io/sangria/
Depends: libc6, libvulkan1, libwayland-client0, libxcb1, libxcb-keysyms1, libxkbcommon0, libfontconfig1, libfreetype6, libharfbuzz0b, libpulse0 | libasound2t64 | libasound2
Description: Native 145 FPS Klondike Solitaire written in Blood
 Sangria is a lightweight native GPU-accelerated Klondike Solitaire game
 featuring spring-driven FLIP animations, custom vector suit artwork,
 three parlor felt themes (Velvet, Emerald, Midnight), and 49 pre-synthesized
 48 kHz stereo sound effects.
EOF

mkdir -p "$OUT_DIR"
dpkg-deb --build --root-owner-group "$PKG_ROOT" "$OUT_DIR/${PKG_NAME}.deb"
echo "Built: $OUT_DIR/${PKG_NAME}.deb"
