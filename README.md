<div align="center">

# ♠ SANGRIA

**Klondike Solitaire, poured in pure Blood.**

A silky-smooth **145 FPS** native desktop Klondike Solitaire game written in [**Blood**](https://github.com/anomalyco/blood) — complete with spring-driven FLIP physics, custom vector playing-card artwork, 3 parlor felt themes, 48 kHz pre-synthesized stereo sound effects, and a playable Web edition.

<p>
  <a href="https://x0pa.github.io/sangria/play/"><img src="https://img.shields.io/badge/Play%20Online-Live%20Web%20Edition-E8C460?style=for-the-badge&logo=googlechrome&logoColor=161B26&labelColor=4C1628" alt="Play Online"></a>
  <a href="https://x0pa.github.io/sangria/"><img src="https://img.shields.io/badge/Website-GitHub%20Pages-C61D39?style=for-the-badge&logo=githubpages&logoColor=FAF5EB&labelColor=18080F" alt="Website"></a>
  <a href="https://github.com/x0pa/sangria/releases/latest"><img src="https://img.shields.io/github/v/release/x0pa/sangria?style=for-the-badge&label=Release&color=2A9D6F&labelColor=0F2A1E" alt="Latest Release"></a>
</p>

<p>
  <a href="https://github.com/x0pa/sangria/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/x0pa/sangria/ci.yml?branch=main&style=flat-square&label=CI" alt="CI Status"></a>
  <a href="https://github.com/x0pa/sangria/actions/workflows/pages.yml"><img src="https://img.shields.io/github/actions/workflow/status/x0pa/sangria/pages.yml?branch=main&style=flat-square&label=Pages" alt="Pages Status"></a>
  <img src="https://img.shields.io/badge/Blood-v0.0.26-C61D39?style=flat-square" alt="Blood v0.0.26">
  <img src="https://img.shields.io/badge/Platform-Linux%20%7C%20macOS%20%7C%20Windows%20%7C%20Web-3B82C4?style=flat-square" alt="Platforms">
  <img src="https://img.shields.io/badge/FPS-145%20Measured-E8C460?style=flat-square" alt="145 FPS">
  <img src="https://img.shields.io/badge/Tests-27%2F27%20Passing-2A9D6F?style=flat-square" alt="27/27 Tests Passing">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-FAF5EB?style=flat-square&labelColor=2A121C" alt="MIT License"></a>
</p>

<br>

<a href="https://x0pa.github.io/sangria/play/">
  <img src="website/assets/shot-velvet.png" alt="Sangria Klondike Solitaire — Velvet Theme" width="900">
</a>

<p>
  <a href="https://x0pa.github.io/sangria/play/"><strong>Play in Browser</strong></a>
  &nbsp;·&nbsp;
  <a href="https://x0pa.github.io/sangria/"><strong>Landing Page</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/x0pa/sangria/releases/latest"><strong>Downloads</strong></a>
  &nbsp;·&nbsp;
  <a href="#build-from-source"><strong>Build from Source</strong></a>
  &nbsp;·&nbsp;
  <a href="#controls"><strong>Controls</strong></a>
</p>

</div>

---

## ✨ Highlights

- **Zero-Electron Native Speed** — Compiles down to a **1.5 MB** native GPU-accelerated executable (`pkg/ui` + `pkg/ui/app` + `pkg/motion`) with ~72–114 µs CPU `draw()` time.
- **Buttery 145 FPS Motion** — Native FLIP spring card gliding, staggered 28-card deal launch from the Stock deck, velocity-driven drag tilt, flip reveal pop, damped invalid-move shake, and a classic physics-driven **Victory Waterfall & Confetti** cascade.
- **Custom Vector Card Artwork** — Every suit pip (♠ ♥ ♦ ♣), royal crown (J/Q/K), Ace medallion, and diamond-lattice gold filigree card back is drawn crisp at any DPI via `ui.canvas`.
- **Three Parlor Themes** — Switch instantly (`T` or HUD button) between **Velvet** (Bordeaux & Emerald backs), **Emerald** (Monte Carlo green & Crimson backs), and **Midnight** (Sapphire & Navy backs).
- **49 Pre-Synthesized 48 kHz Stereo SFX** — Tactile card-deal riffles, pickup/place snaps, airy flips, ascending C-major pentatonic foundation chimes, undo tick, hint bell, invalid thump, and a Cmaj9 victory fanfare using Blood's `audio` + `audio.sfx` packages over a lock-free 16-voice PipeWire/ALSA mixer on Linux.
- **Play Everywhere** — Native builds for **Linux**, **macOS**, and **Windows**, plus a zero-dependency **Web Edition** playable right in your browser on GitHub Pages.

## 🎨 Parlor Themes & Victory Cascade

<table>
  <tr>
    <td align="center" width="33%">
      <img src="website/assets/shot-emerald.png" alt="Emerald Theme"><br>
      <sub><b>Emerald</b> · Monte Carlo Felt</sub>
    </td>
    <td align="center" width="33%">
      <img src="website/assets/shot-midnight.png" alt="Midnight Theme with Hint"><br>
      <sub><b>Midnight</b> · Smart Hints</sub>
    </td>
    <td align="center" width="33%">
      <img src="website/assets/shot-victory.png" alt="Victory Waterfall"><br>
      <sub><b>Victory</b> · Bouncing Cascade & Confetti</sub>
    </td>
  </tr>
</table>

## ⚡ Measured Performance

Measured on the release binary (`./play.sh`, RTX 3050 Vulkan X11):

| Scenario | Effective FPS | Avg Frame Time | CPU `draw()` |
|---|---:|---:|---:|
| Staggered Deal Cascade | **143 FPS** | 6.95 ms | 72 µs |
| Active Card Dragging (1:1) | **145 FPS** | 6.86 ms | 114 µs |
| Victory Waterfall & Confetti | **156 FPS** | 6.41 ms | 221 µs |

> Even on integrated Intel Graphics, Sangria sustains **81–124 FPS** across deal, drag, and cascade animations.

## 📦 Downloads

Grab the latest prebuilt release from [**GitHub Releases**](https://github.com/x0pa/sangria/releases/latest):

| Platform | Artifact | Notes |
|---|---|---|
| **Web (Browser)** | [Play Online →](https://x0pa.github.io/sangria/play/) | Zero install · desktop & touch · Web Audio SFX |
| **Ubuntu / Debian** | `sangria_0.1.0_amd64.deb` | `sudo apt install ./sangria_0.1.0_amd64.deb` (adds app launcher & icon) |
| **Linux (`x86_64`)** | `sangria-linux-x86_64.tar.gz` | Portable archive with `./play.sh` (auto-selects discrete GPU & native chrome) |
| **macOS (`arm64`)** | `sangria-macos-arm64.tar.gz` | Apple Silicon native binary |
| **Windows (`x86_64`)** | `sangria-windows-x86_64.zip` | Native Windows executable |
| **Web Bundle** | `sangria-web.tar.gz` | Self-hostable landing page + playable web game |

Every release includes `SHA256SUMS.txt` for checksum verification.

## 🎮 Controls

| Input | Action |
|---|---|
| **Drag** | Move a card or face-up tableau stack |
| **Click** | Select card / move selected card to target |
| **Double-Click / Right-Click** | Smart auto-move (foundation preferred) |
| `Space` | Draw from Stock (or recycle Waste) |
| `Ctrl+Z` / `U` | Undo last move |
| `H` | Show animated Hint |
| `A` | Auto-Finish (when unlocked) |
| `N` | New Deal |
| `D` | Toggle Draw 1 / Draw 3 |
| `T` | Cycle Theme (Velvet → Emerald → Midnight) |
| `M` | Toggle Sound / Mute |
| `F11` | Toggle Fullscreen |
| `Esc` | Clear selection & hint |

## 🛠 Build from Source

Requires **Blood `v0.0.26`** and **Clang 16+**.

```sh
git clone https://github.com/x0pa/sangria.git
cd sangria

# Check, lint, and run all 27 unit & headless UI tests
blood check
blood lint
blood test

# Build optimized release binary
blood build --release sangria.main -o ./sangria

# Launch (Linux launcher selects native chrome & discrete GPU automatically)
./play.sh
```

To regenerate the 2× Retina screenshots in `website/assets/`:

```sh
./sangria --capture-shots ./website/assets
```

## 🧱 Architecture

| File | Responsibility |
|---|---|
| [`engine.blood`](engine.blood) | Pure Klondike rules engine, shuffle, scoring, undo snapshots, 5-tier hints, auto-complete |
| [`art.blood`](art.blood) | Themes/palettes, responsive board layout, drop-target hit testing, custom vector card painters |
| [`sfx.blood`](sfx.blood) | 49 pre-synthesized 48 kHz stereo cues via `audio` + `audio.sfx` |
| [`audio_out.c`](audio_out.c) | Lock-free 16-voice Linux PulseAudio/PipeWire & ALSA mixer (`audio_out_stub.c` for macOS/Windows) |
| [`main.blood`](main.blood) | `ui.app.Runner` desktop app, FLIP animations, drag/click/shortcut routing, victory waterfall, shot capture |
| [`website/`](website/) | Landing page + interactive mockups + playable Web Edition ([`website/play/`](website/play/)) |

## 📄 License

Released under the [MIT License](LICENSE).
