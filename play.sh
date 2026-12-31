#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
# Prefer bundled libwgpu_native.so when present (e.g. .deb / portable archive).
if [[ -d "$DIR/lib" ]]; then
    export LD_LIBRARY_PATH="$DIR/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
fi
# On hybrid GPU laptops (e.g. Intel iGPU + discrete NVIDIA/AMD), Mesa's Vulkan
# device-select layer otherwise defaults to the boot/integrated GPU. Prefer the
# discrete GPU when present and backed by an installed Vulkan ICD.
if [[ -z "${MESA_VK_DEVICE_SELECT:-}" ]]; then
    has_boot=0
    dgpu=""
    for dev in /sys/class/drm/card[0-9]/device; do
        [[ -r "$dev/boot_vga" && -r "$dev/vendor" && -r "$dev/device" ]] || continue
        if [[ "$(cat "$dev/boot_vga" 2>/dev/null)" == "1" ]]; then
            has_boot=1
        elif [[ -z "$dgpu" ]]; then
            ven="$(cat "$dev/vendor" 2>/dev/null)"
            did="$(cat "$dev/device" 2>/dev/null)"
            if [[ "$ven" == "0x10de" ]] && [[ -r /usr/share/vulkan/icd.d/nvidia_icd.json || -r /etc/vulkan/icd.d/nvidia_icd.json ]]; then
                dgpu="${ven#0x}:${did#0x}"
            elif [[ "$ven" == "0x1002" ]] && [[ -r /usr/share/vulkan/icd.d/radeon_icd.json || -r /etc/vulkan/icd.d/radeon_icd.json ]]; then
                dgpu="${ven#0x}:${did#0x}"
            fi
        fi
    done
    if [[ "$has_boot" == "1" && -n "$dgpu" ]]; then
        export MESA_VK_DEVICE_SELECT="${dgpu}!"
    fi
fi
# Prefer X11/XWayland on GNOME Wayland so the window gets full native titlebar,
# shadows, drag/resize borders, and minimize/maximize/close chrome.
if [[ "${XDG_SESSION_DESKTOP:-}" == *gnome* || "${XDG_SESSION_DESKTOP:-}" == *ubuntu* ]] && [[ -n "${DISPLAY:-}" ]]; then
    exec env -u WAYLAND_DISPLAY "$DIR/sangria" "$@"
fi
exec "$DIR/sangria" "$@"
