# Canifol Changelog

A short, human-readable list of what changed.

## 1.9.1 — Firmware / Dump Analyzers + POST Codes fixes

**Firmware Lab analyzers (new)**

- **eMMC / UFS health** — parses 16-byte CID/CSD registers and raw 512-byte EXT_CSD dumps: capacity from `SEC_COUNT`, serial, device type, power class, Pre-EOL info, life-time estimates for type A/B, boot and RPMB partition sizes. UFS health text reports are parsed for health/life/error lines.
- **SPI NAND dump analyzer** — JEDEC ID, vendor, model, capacity, page size + OOB, pages per block, erase block, block count, bad-block markers from spare area and erased-block heuristic when OOB is absent.
- **DDR4 / DDR5 SPD** — memory and module type, SDRAM density, tCK/speed estimate, module/DRAM manufacturer IDs, part number, serial and manufacturing date. DDR5 is labelled as a basic decode because its field map is revision-dependent.
- **SATA / NVMe SMART** — parses smartctl / nvme-cli text: health result, critical warning, temperature, available spare, percentage used, data units read/written, power-on hours and attribute table.
- **USB descriptors** — VID:PID, USB version, class, max packet, configurations, interfaces, endpoints, string descriptors and descriptor table.
- **PCI configuration space** — vendor:device, class, revision, header type, subsystem, interrupt line/pin and BAR0–BAR5 decoding.
- **Logic analyzer CSV** — Saleae / sigrok exports: I2C start/stop and bytes, SPI MOSI/MISO bytes, UART RX sampling at configurable baud.
- **JEDEC ID lookup** — database of common SPI NOR and SPI NAND chips (Winbond, GigaDevice, Macronix, Micron, Microchip, SK Hynix) with capacity/page/OOB/erase-block info.
- **UI** — the Analyzer modal opens from the Firmware header and right sidebar. Matching analyzers run automatically when a dump is opened; JEDEC lookup and logic CSV decoder are available inside the modal.
- Localisation RU/EN/ZH for the analyzer UI.
- 57 Rust library tests (6 new analyzer tests).

**POST Codes fixes**
- Fixed Smart-Beep audio on Android WebView/emulator: `playCodeAudio` is now async and waits for `AudioContext.resume()` to reach `running` before scheduling tones. Previously all tones could start at once after resume, producing an identical burst of noise for every code.
- Smart-Beep playback now uses a compact 12-tone code signature (START + 4 ASCII code bytes + checksum + STOP), so different codes sound different from the first code tone; symbol duration is 180 ms with a 120 ms lead-in.
- Larger typography across POST Codes (platform/models/chips/code list/meaning/actions/search) and larger SVG labels; screenshot refreshed.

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
