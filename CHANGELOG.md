# Canifol Changelog

A short, human-readable list of what changed.

## 1.9.0 — POST Codes

**New section: POST Codes**

- Desktop motherboards and laptops → manufacturer → model/family → code.
- **307 codes · 14 models · 10 manufacturers/BIOS vendors**.
- **Lenovo Smart-Beep** (204 ThinkStation + ThinkPad codes, lenigma MIT) with real **FSK audio playback** — 18 tone sounds, START/STOP framing and checksum, not just a beep count.
- Classic Lenovo/ThinkPad beep codes, AMI/Award/Phoenix BIOS beeps.
- Desktop **Q-LED / Debug LED**: ASUS, MSI, Gigabyte.
- Laptop **LED blink codes**: Dell Latitude amber/white, HP Caps Lock/Num Lock and major.minor, MSI battery LED (community), ASUS ROG/TUF/VivoBook LED (community, explicitly unverified).
- Search across all platforms, category filters, severity and confidence badges, repair steps and source links.
- SVG signal visual: motherboard/laptop, Q-LED indicators, 7-segment POST display and LED animation.
- Audio is synthesised locally with Web Audio API; LED sequences play as timed animation. Stop button cancels everything.
- Localised RU/EN/ZH.

**Documentation & landing**

- README now features the POST Codes section, new screenshot and updated feature map in English/Russian/Chinese.
- Landing page screenshots refreshed: BoardView, POST Codes and Datasheet PDF viewer; feature cards now include BoardView, Firmware Lab, POST Codes and Breadboard Mode.
- Version 1.9.0 in package.json, lock files, Cargo, tauri.conf and About.

## 1.8.2 — Calculators & all-platform releases

**New**
- Voltage divider now shows a live SVG schematic: Vin → R1 → Vout → R2 → GND, with values and division ratio.
- LED series-resistor calculator: supply, LED forward drop, current and LED count → ideal R, nearest E24, actual current and power rating, with a schematic.
- ESR database expanded to 5 datasets: more 680–22000 µF electrolytics and high-voltage 400/450 V parts, including **680 µF 400 V** and **1000 µF 400 V**. General mode picks high-voltage data automatically at 250 V+.
- One release workflow now builds **Windows, macOS Universal, Linux and Android** from a single `v*` tag.
- Android CI no longer uses the broken `setup-android@v3` action; it uses the runner's preinstalled SDK, installs platform `android-37.0`, build-tools `36.0.0` and NDK `30.0.16248370`, and generates a JKS CI signing key.
- Linux CI prefetches and caches Tauri's AppImage tools (AppRun, linuxdeploy and plugins) with retries, so a transient GitHub `Connection refused` no longer kills the job after `.deb` and `.rpm` were already built.

**Bench Mode**
- Fixed adding ICs (renderer crash on chips), canvas smearing after resize, and state-update loops.
- Selecting a part opens Inspector; parameters edit live; resistor color bands update immediately.
- Added Reset View and a color-band preview.

## 1.8.1 — Interface, converter & lamps

- Resizable sidebar and firmware panels; interface zoom **70–200%**; larger, rem-based firmware typography.
- Firmware converter: lossless **BIN/RAW ↔ Intel HEX ↔ Motorola S-record ↔ UF2**, with read-back verification and UF2 Family ID. UEFI/AMI BIOS capsules can be unpacked to raw payload.
- Firmware drag-and-drop, localized help modal, selected-byte highlight.
- New **Lamps** pinout tab: 22 indicator and 28 amplifier tubes with SVG schemes, pin-1/key marker and localized pin tables.

## 1.8.0 — Firmware lab, themes & BoardView

- Firmware/Dumps workstation: Intel Flash Descriptor regions, signatures, hex viewer, search, diff, export.
- Safe editing: `CONFIRM`, automatic SHA-256 backup, restore, fill/replace/swap/pad, Intel ME wizard, external tool runner, Android import/export.
- Five themes: Amber, Graphite, Ocean, Forest, Light.
- BoardView: FZ-zlib, `.brd` Nails nets, high-contrast yellow net highlight, ratsnest fallback, component labels from pins, faster hit testing.

## Earlier

- **1.7.x** — Bench Mode (beta), realistic parts and presets, knowledge-base fixes.
- **1.6.x** — more pinouts (SPI flash, import and Soviet ICs), datasheet and BoardView fixes.

Older technical records are available in the repository's local build history and release notes.
