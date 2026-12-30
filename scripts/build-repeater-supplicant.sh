#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Build only the STA program from the same OpenWrt recipe and toolchain.
# Do not install into OpenWrt's rootfs or change hostapd's binary layout.
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
TOPDIR=$(cd "$1" && pwd)
work=$(cd "$2" && pwd)
out=$3
jobs=$4
export TOPDIR OPENWRT_BUILD=1
export PATH="$TOPDIR/staging_dir/host/bin:$TOPDIR/staging_dir/hostpkg/bin:$PATH"
target=("$TOPDIR"/staging_dir/target-aarch64_generic_musl*)
export STAGING_DIR="${target[0]}"
strip=("$TOPDIR"/staging_dir/toolchain-aarch64_generic_*/bin/aarch64-openwrt-linux-musl-strip)
tmp=$(mktemp -d "$work/u60-sta.XXXXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
cp -a "$TOPDIR/package/network/services/hostapd" "$tmp/recipe"
cp "$repo/patches/950-u60-obss-scan-freq.patch" "$tmp/recipe/patches/"
args=(-C "$tmp/recipe" -j"$jobs" BUILD_VARIANT=supplicant-full-openssl BUILD_DIR="$tmp/build")
make "${args[@]}" prepare
sources=("$tmp"/build/hostapd-supplicant-full-openssl/hostapd-*)
src=${sources[0]}
test -f "$src/wpa_supplicant/sme.c"
make "${args[@]}" "$src/.built"
"${strip[0]}" -o "$tmp/u60-wpa-supplicant" "$src/wpa_supplicant/wpa_supplicant"
install -m 0755 "$tmp/u60-wpa-supplicant" "$out/u60-wpa-supplicant"
