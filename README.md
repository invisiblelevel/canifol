<div align="center">

<img src="docs/logo.png" width="110" alt="Canifol logo" />

<h1>Canifol</h1>

<p><strong>Cross-platform electronics repair toolkit — calculators, datasheets, pinouts, SMD database, BoardView, firmware/dump lab, sketch pad, RSS, Bench Mode (beta) and a 10+ GB Knowledge Base.</strong></p>

<p><em>Кросс-платформенный инструмент ремонтника — калькуляторы, даташиты, распиновки, SMD-база, BoardView, набросок схем, RSS, Макетный режим (бета) и База знаний на 10+ ГБ.</em></p>

<p><em>跨平台电子维修工具包 — 计算器、数据表、引脚图、SMD 数据库、BoardView、草图板、RSS、实验电路板（测试版）和 10+ GB 知识库。</em></p>

<p>
  <a href="https://github.com/invisiblelevel/canifol/releases"><img src="https://img.shields.io/badge/version-1.8.2-blue.svg" alt="Version 1.8.2" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green.svg" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20Android%20%7C%20Linux-0078D6.svg" alt="Windows, Android, Linux" />
  <a href="https://tauri.app/"><img src="https://img.shields.io/badge/tauri-2-24C8DB.svg" alt="Tauri 2" /></a>
  <a href="https://svelte.dev/"><img src="https://img.shields.io/badge/svelte-5-FF3E00.svg" alt="Svelte 5" /></a>
  <img src="https://img.shields.io/badge/rust%20tests-51%20passing-brightgreen.svg" alt="51 Rust tests" />
</p>

<p>
  <a href="#english">English</a> ·
  <a href="#русский">Русский</a> ·
  <a href="#中文">中文</a> ·
  <a href="https://invisiblelevel.github.io/canifol/">Landing page</a>
</p>

</div>

> ### 📚 **KNOWLEDGE BASE: 6,000+ FILES (10+ GB) OF SCHEMATICS AND BOARDVIEWS FOR LAPTOPS, GPUS AND CONSOLES — RIGHT INSIDE THE APP.**
> ### 💾 **NO NEED TO DOWNLOAD ARCHIVES — EVERYTHING OPENS IN ONE CLICK.**

---

## Screenshots

| Pinouts | SMD code search | Built-in PDF viewer |
| :---: | :---: | :---: |
| <img src="docs/screenshot1.png" width="240" alt="Pinouts" /> | <img src="docs/screenshot2.png" width="240" alt="SMD code search" /> | <img src="docs/screenshot3.png" width="240" alt="PDF viewer" /> |
| Microchips, connectors, dev boards | 270,974 components by package code | Datasheets without leaving the app |

---

## English

Canifol is a free toolkit for electronics repair technicians. It combines component calculators, datasheet search, pinouts, an SMD code database, a full-featured **BoardView**, a **firmware/dump lab** for SPI/NAND/eMMC/BIOS images, a **sketch pad** for drawing schematics, a **Bench Mode** circuit sandbox (beta), an **RSS feed** with repair videos, and a **Knowledge Base** — all inside one app. After the first launch it works fully offline.

**Available on Windows, Android and Linux.** The desktop build ships as a standard Windows installer (`.exe`), the mobile build as a standalone Android APK (`.apk`), and the Linux build as `.deb`, `.rpm` and `.AppImage` (auto-built via GitHub Actions). All files are attached to every release.

### What's new in 1.8.2

- **Voltage divider schematic** — the divider calculator now draws the real circuit: Vin, R1, Vout node, R2 and GND with live resistance/voltage values and the Vout/Vin ratio.
- **Expanded ESR database** — 5 datasets with high-voltage electrolyte rows: 680 µF 400 V, 1000 µF 400 V, 1500 µF 450 V, 2200 µF 450 V, up to 6800 µF 450 V, plus more 680–22000 µF low-voltage entries. General mode automatically switches to high-voltage data for 250 V+.
- **LED resistor calculator** — input supply, LED forward voltage, current and number of LEDs in series; get ideal R, nearest E24, actual current, resistor power and recommended power rating, with a live LED schematic.
- **All-platform release workflow** — one tag push (`v1.8.2`) builds Windows installers, macOS universal DMG/app, Linux deb/rpm/AppImage and Android APK and uploads them to one draft GitHub release.

- **Lamps pinout section** — a new tab in Pinouts with 22 indicator tubes (ИН-1…ИН-19, ИВ-3…ИВ-22) and 28 amplifier tubes (6Н1П…6П45С, EL34, EL84, 12AX7, 6L6GC, KT88, 300B, 2A3, 807). Each lamp has a custom SVG envelope/electrode scheme and a localized pin table.
- **Resizable workspace** — drag the sidebar edge and the dividers between the firmware left/hex/right panels. Widths are persisted in localStorage.
- **Readability and scaling** — all firmware typography is rem-based, hex rows and labels are larger, and the global interface scale now applies everywhere at startup. Range extended to 70–200%, with 175% and 200% presets for 4K.
- **Firmware converter** — lossless BIN/RAW ↔ Intel HEX ↔ Motorola S-record ↔ UF2 conversion with read-back byte verification and UF2 Family ID support. UEFI/AMI BIOS capsules can be unpacked to a raw payload; exotic vendor containers still need a dedicated parser.
- **Firmware drag-and-drop and help** — drop a dump straight into the window; the ? button opens a localized guide to every action and safety rule.
- **Firmware / Dumps mode (NEW, beta)** — a new full-screen workstation for SPI NOR, NAND, eMMC, BIOS/UEFI, Intel ME, EC, GPU VBIOS and DDR3/DDR4/DDR5 SPD dumps. Read-only until you explicitly enable editing; every write needs `CONFIRM` and creates an automatic timestamped backup with SHA-256.
- **Safe editing and operations** — click a hex byte to edit it, fill a region with `0xFF`/`0x00`, replace from a donor file, swap 16/32-bit words, pad/trim, and restore from backups. Intel ME wizard warns about brick risk and supports explicit ME fill operations. External tools such as `me_cleaner`/`ifdtool` can be launched with arguments and logs.
- **Intel descriptor map** — automatic IFD detection, Descriptor / BIOS / ME / GbE / PDR / DevExp / EC regions with offsets, sizes and fill percentage. Click a region to jump straight to it in the hex viewer.
- **Hex viewer and signatures** — virtual 4 KB pages, address jump, byte/text search, highlighted hits, and signature scanning for UEFI `_FVH`, Intel ME `$MAN`/`$MN2`, ZIP, SquashFS, FAT, PEM certificates and AMI BIOS markers.
- **Safe export and diff** — export a selected region or the whole dump to `.bin`, compare two dumps block-by-block, inspect changed ranges, jump to a difference and download a JSON report.
- **Dump summary** — image type, typical flash size, SHA-256, CRC32 and warnings (size mismatch, Intel ME present, etc.).
- **Theme chooser** — Amber, Graphite, Ocean, Forest and Light themes in Settings; the top-bar button still switches quickly between the selected dark theme and Light.
- **BoardView fixes** — FZ-zlib support, net highlighting from Nails for `.brd`, a high-contrast yellow net focus with dimmed background, dashed ratsnest for dumps without net-tagged copper, component labels built from pins when the format omits component records, and a faster cursor/pin hit-test path.

> :warning: **Notice — The author is not responsible for any damage to devices resulting from improper or careless handling of firmware files..**

### Bench and parts from 1.7.1

- **More real bench parts** — inductor, fuse, transformer, potentiometer, SPST switch, relay and triac — all with live simulation, not placeholders. The fuse blows and can be reset; the triac latches from its gate and resets on power-off; relay contacts follow the coil; the potentiometer is a real three-terminal divider; the transformer preserves isolation and applies a turns ratio.
- **Power button moved to the PSU** — the main power switch now sits on the laboratory PSU panel, where it belongs, and the top toolbar is less cluttered.
- **Four new presets** — fuse protection, relay + LED, transformer + LED and triac load switch, plus the existing 555/7805/TL494/74HC00/MCU examples.
- **Smaller fixes and polish** — safe state handling for fuses/triacs, clearer part values, RU/EN/ZH labels for all new parts, a compact Parts / Inspector palette without a scrollbar, and realistic canvas artwork for every component.

#### Bench Mode from 1.7.0

- **Bench Mode (Beta)** — interactive breadboard canvas with `+V` and `GND` rails, snap grid, zoom/pan, touch and pinch support, context menu, and two themes (*Amber* and *Cobalt*).
- **Virtual Bench PSU & UT33A+ Multimeter** — adjustable PSU (`0–30 V`, current limit, `CV`/`CC` modes, circuit status and `+V`/`GND` probes) paired with a `UT33A+` multimeter (`DC V`, `AC V`, `Ω`, continuity with sound icon, diode, capacitance) and draggable snapping probes.
- **Circuit Solver & IC Engine** — Union-Find net analysis, node voltage/current propagation with net-wide voltage fixes, short-circuit and overload detection, parameterized BJT/MOSFET behavior (`hfe`, `vceSat`, `rdsOn`), and a behavioral IC engine (`chips/engine.ts`): regulators, `555` timers, PWM controllers, op-amps/comparators, logic gates, drivers, optocouplers, MCU GPIO/PWM and configurable generic chips. A chip picker built from the Pinouts database adds 150+ imported and Soviet chips/modules with search, category filters and a pin inspector.
- **Multilingual UI & Inspector Fixes** — localized in Russian, English and Chinese (`NEW` + `BETA` badge in navigation) with clean parameter labels and layout fixes in the part inspector.

#### Also included from 1.6.2

- **Portable builds fixed** — datasheet API credentials are embedded at compile time from `src-tauri/.env` or CI secrets, so a portable `.exe`/APK can search DigiKey, LCSC, Farnell and TME without a local `.env` file.
- **30 new pinouts** — 10 BIOS/firmware SPI flash chips (W25Q32JV, W25Q64JV, W25Q128JV, W25Q256JV, MX25L6406E, MX25L12835F, GD25Q64C, GD25Q128C, SST25VF016B, EN25Q128), 10 import ICs (MAX7219, DS1307, PCF8591, MAX3232, 74HC165, ACS712, MAX6675, TP4056, NCP1117, LM2576) and 10 Soviet ICs (K155LE1, K155LA1, K155LN1, K555ID7, K555IR1, K555LP5, K555LI1, K155IE6, KR544UD1, K157UD2).
- **Cleaner build scripts** — API keys are no longer hardcoded in the local PowerShell scripts; local builds read `src-tauri/.env`, CI uses repository secrets.

#### Also included from 1.6.1

- **Knowledge Base downloads fixed** — files are no longer saved as a "2 KB corrupt PDF". The app now validates HTTP status and payload type, verifies PDF/JSON integrity, retries Google Drive confirmations, and automatically re-downloads corrupt cached files.
- **Clear download errors** — if Google Drive is blocked or a quota is exceeded, you get the real reason and an **Open in browser** fallback instead of a broken file. System proxy is honored.
- **Better offline database controls** — the selected folder is now used by Settings as well (size and cleanup), and only database files are removed.
- **BoardView parser fixes** — GenCAD units (`UNITS USER/MM/INCH/MIL`) are converted to mm, pads keep their real positions, plain-text FZ is supported, Apple BRD/BRD2 outlines are sanity-checked, TVW parsing is faster and ASCII TVW components get real bounds, XZZ is hardened against malformed files.
- **Datasheet improvements** — offline favorites are found again, PDFs can be saved to any folder (Desktop, Downloads, USB), binary PDF transfer is much faster, LCSC reports real API errors and resolves datasheet URLs in parallel.
- **UI and Sketch fixes** — no more results-list crashes or HTML injection in Knowledge Base highlighting, PDF previews release memory, theme/language stay in sync, EN/ZH pinouts no longer truncate, units (mΩ, mH) are correct, and Sketch gets working Delete, Android taps, drag-undo, storage handling and file saving.
- **Release stability** — 51 Rust unit tests, parser panics no longer abort the app, and BoardView files are size-limited.

### Features

- **Resistors** — SMD code, color codes, Ohm's law, series/parallel, voltage divider, resistor picker.
- **Capacitors** — marking, SMD code, reactance (Xc), connections, ESR check.
- **Inductors** — marking, reactance (Xl), connections, Wheeler geometry.
- **BMS** — balancing resistor, S/P pack, current shunt, MOSFET protection.
- **Transistors** — analog search (DigiKey + LCSC + Soviet database), parametric search, base resistor calculator.
- **Datasheets** — search via **DigiKey, LCSC, Farnell and TME**, download PDFs with local caching, offline favorites, built-in PDF viewer.
- **Pinouts** — connectors, imported ICs, Soviet microchips, development boards (Arduino Mega 2560, Raspberry Pi Pico, MCP2515, MCP23017, ESP32-CAM, NRF24L01+ and more), plus a Lamps tab with 22 indicator and 28 amplifier tubes and SVG schemes.
- **SMD Code Search** — database of 270,974 components. Search by the code printed on the package, with prefix lookup.
- **Favorites** — save SMD codes, pinouts, and datasheets. Offline PDF support.
- **BoardView** — open `.fz`, `.cae`, `.cad`, `.bdv`, `.asc`, `.pcb`, `.tvw`, `.brd`, `.bv`, `.bvr`, `.cst`, `.gr`, `.f2b`, `.kicad_pcb`, `.json` and IPC-D-356, highlight nets, search components, toggle TOP / BOTTOM / Both layers, per-layer visibility and three color themes (Canifol, OpenBoardView, Light).
- **Firmware / Dumps (beta)** — SPI/NAND/eMMC/BIOS/ME/GPU/SPD dump analysis with Intel regions, hex viewer, signature scan, region export, binary diff, byte editing, fill/replace/swap/pad operations, ME wizard, backups, external tool runner and a lossless BIN/Intel HEX/S-record/UF2 converter.
- **Sketch pad** — draw schematics with pencil/wire/point/text, stamp components, load a PCB photo as background, pan/zoom/pinch, export to PNG.
- **Bench Mode (Beta)** — breadboard simulation with PSU, `UT33A+` multimeter, draggable probes, parameterized transistors, behavioral IC simulation, and working inductors, fuses, transformers, potentiometers, switches, relays and triacs.
- **RSS feed** — YouTube videos (RU/EN) and Bilibili videos (ZH) from repair channels. Native fullscreen on Android, iframe on desktop.
- **Knowledge Base** — 6,000+ schematics and BoardViews (10+ GB) for laptops, GPUs and consoles. Synced from Google Drive with MEGA fallback, smart search (by model, category and file name), built-in PDF and BoardView viewers. Download the whole base for offline use with progress, speed and ETA.
- **Localization** — English, Russian and Chinese, with automatic system language detection.
- **Settings** — interface zoom (70–200%), five color themes (Amber, Graphite, Ocean, Forest, Light), unified cache size and cleanup, offline favorites cleanup, RSS cache cleanup, local database size and cleanup.

### Tech stack

Tauri 2 · Svelte 5 (runes) · Rust · Vite · `svelte-pdf-view` · `pcbrepair` · `gencad` · `des` (XZZ) · `encoding_rs` (RSS) · `megalib` (MEGA fallback).

### Install

| Platform | File | How |
| --- | --- | --- |
| **Windows** | `Canifol_1.8.2_x64-setup.exe` | Download from [Releases](https://github.com/invisiblelevel/canifol/releases) and run the installer. |
| **Android** | `Canifol v1.8.2.apk` | Download the APK, allow installation from unknown sources, install. |
| **Linux** | `.deb`, `.rpm`, `.AppImage` | Download from Releases. For AppImage: `chmod +x` and run. |

### Build from source

```bash
git clone https://github.com/invisiblelevel/canifol.git
cd canifol
npm install

npm run tauri dev                              # development
npm run tauri build                            # Windows release
npm run tauri build -- --no-bundle             # release exe only
npm run tauri android build -- --apk           # Android APK
npm run tauri android build -- --apk --debug   # debug APK
```

> **Note:** always produce release binaries with `npm run tauri build`. It enables Tauri's `custom-protocol` feature. A plain `cargo build --release` produces a dev-mode binary that tries to open `http://localhost:1420` and shows a connection error.

> **Datasheet search:** copy `src-tauri/.env.example` to `src-tauri/.env` and fill in your API keys before building. The keys are embedded at compile time, so the portable exe/APK does not need a `.env` file.

---

## Русский

Canifol — бесплатный инструмент для ремонтников электроники. Калькуляторы компонентов, поиск даташитов, распиновки, база SMD-кодов, полноценный **BoardView**, **лаборатория прошивок и дампов** (SPI/NAND/eMMC/BIOS), **набросок схем**, **Макетный режим (бета)**, **RSS-лента** с видео по ремонту и **База знаний** — всё в одном приложении. После первого запуска работает полностью офлайн.

**Доступно на Windows, Android и Linux.** Десктопная версия поставляется как обычный установщик (`.exe`), мобильная — как отдельный APK (`.apk`), Linux — как `.deb`, `.rpm` и `.AppImage` (автосборка через GitHub Actions). Все файлы прикрепляются к каждому релизу.

### Что нового в 1.8.2

- **Схема делителя напряжения** — калькулятор теперь рисует реальную схему: Vin, R1, узел Vout, R2 и GND с актуальными значениями и коэффициентом Vout/Vin.
- **Расширенная база ESR** — 5 наборов с высоковольтными электролитами: 680 мкФ 400 В, 1000 мкФ 400 В, 1500 мкФ 450 В, 2200 мкФ 450 В, до 6800 мкФ 450 В, плюс больше номиналов 680–22000 мкФ. Для 250 В+ общий режим сам переключается на высоковольтные данные.
- **Калькулятор резистора для LED** — напряжение питания, падение на LED, ток и количество LED последовательно; расчёт идеального R, ближайшего E24, фактического тока, мощности и рекомендуемого номинала резистора, со схемой.
- **Единый релизный workflow** — один тег (`v1.8.2`) собирает установщики Windows, macOS Universal, Linux deb/rpm/AppImage и Android APK в один draft-релиз.

- **Раздел «Лампы»** — новая вкладка в распиновках: 22 индикаторные лампы (ИН-1…ИН-19, ИВ-3…ИВ-22) и 28 усилительных (6Н1П…6П45С, EL34, EL84, 12AX7, 6L6GC, KT88, 300B, 2A3, 807). Для каждой — SVG-схема баллона/электродов и локализованная таблица выводов.
- **Ресайз интерфейса** — тянущиеся границы сайдбара и панелей «Прошивок»; ширины запоминаются.
- **Читаемость и масштаб** — шрифты прошивок в rem, hex-строки и подписи крупнее, глобальный масштаб применяется при старте. Диапазон 70–200%, пресеты 175% и 200% для 4K.
- **Конвертер прошивок** — lossless BIN/RAW ↔ Intel HEX ↔ Motorola S-record ↔ UF2 с обратной проверкой байтов; для UF2 указывается Family ID. UEFI/AMI BIOS-капсулы распаковываются в raw-payload; экзотические вендорские контейнеры всё ещё требуют отдельного парсера.
- **Drag-and-drop и справка** — дамп можно перетащить в окно; кнопка «?» открывает локализованную справку по всем действиям.
- **Режим «Прошивки / Дампы» (NEW, beta)** — рабочее место для SPI NOR, NAND, eMMC, BIOS/UEFI, Intel ME, EC, GPU VBIOS и SPD DDR3/DDR4/DDR5. До включения правки — только чтение; запись требует `CONFIRM` и создаёт бэкап с SHA-256.
- **Безопасная правка и операции** — правка байтов в hex-просмотре, заливка `0xFF`/`0x00`, замена региона из донора, byte-swap 16/32, pad/trim и восстановление из бэкапа. Мастер Intel ME предупреждает о риске и умеет явно заливать регион ME. Внешние утилиты (`me_cleaner`, `ifdtool`) запускаются с аргументами и логом.
- **Карта регионов Intel** — автоопределение IFD и регионов Descriptor / BIOS / ME / GbE / PDR / DevExp / EC, смещения, размеры и заполнение. Клик по региону перекидывает hex-просмотр.
- **Hex-просмотр и сигнатуры** — страницы по 4 КБ, переход по адресу, поиск байтов/строк, подсветка находок и поиск сигнатур UEFI `_FVH`, Intel ME `$MAN`/`$MN2`, ZIP, SquashFS, FAT, PEM и AMI BIOS.
- **Безопасный экспорт и diff** — экспорт региона или всего дампа в `.bin`, сравнение двух дампов по блокам, список изменённых диапазонов, переход к отличию и JSON-отчёт.
- **Сводка дампа** — тип образа, типовой размер флешки, SHA-256, CRC32 и предупреждения.
- **Выбор темы** — Янтарь, Графит, Океан, Лес и Светлая в настройках; верхняя кнопка быстро переключает выбранную тёмную тему и светлую.
- **Исправления BoardView** — FZ-zlib, net из Nails для `.brd`, жёлтая подсветка цепи с затемнением фона, пунктирный ratsnest для дампов без медных дорожек, подписи компонентов из пинов и ускоренный hit-test.

#### Макетный режим из 1.7.0

- **Макетный режим (Бета)** — интерактивная макетная плата с шинами `+V` и `GND`, привязкой к сетке, зумом/панорамированием, поддержкой тача и пинч-зума, контекстным меню и двумя темами (*Канифоль* и *Лаборатория*).
- **Виртуальные БП и мультиметр `UT33A+`** — лабораторный БП (`0–30 В`, ограничение тока, режимы `CV`/`CC`, статус цепи и щупы `+V`/`GND`) плюс мультиметр `UT33A+` (`DC V`, `AC V`, `Ω`, прозвонка со звуковым индикатором, диод, ёмкость) и перетаскиваемые щупы с примагничиванием к точкам.
- **Симулятор цепей и движок микросхем** — поиск цепей через Union-Find, расчёт напряжений и токов с распространением напряжения на всю цепь, детекция КЗ и перегрузок, параметрические модели транзисторов (`hfe`, `vceSat`, `rdsOn`) и поведенческая логика микросхем (`chips/engine.ts`: стабилизаторы, `555`, ШИМ-контроллеры, ОУ/компараторы, логика, драйверы, оптопары, GPIO/ШИМ МК и настраиваемые универсальные чипы). Выбор микросхем из базы Распиновок: 150+ импортных и советских микросхем/модулей с поиском, фильтрами по категориям и инспектором выводов.
- **Локализация и инспектор параметров** — перевод на русский, английский и китайский языки (бейджи `NEW` + `BETA` в навигации), читаемые подписи параметров и исправленная вёрстка поля ввода в панели выбранного элемента.

#### Также включены исправления 1.6.2

- **Починены портативные сборки** — ключи API даташитов вшиваются при компиляции из `src-tauri/.env` или секретов CI, поэтому портативный `.exe`/APK ищет даташиты на DigiKey, LCSC, Farnell и TME без локального `.env`.
- **30 новых распиновок** — 10 микросхем BIOS/прошивок SPI Flash (W25Q32JV, W25Q64JV, W25Q128JV, W25Q256JV, MX25L6406E, MX25L12835F, GD25Q64C, GD25Q128C, SST25VF016B, EN25Q128), 10 импортных (MAX7219, DS1307, PCF8591, MAX3232, 74HC165, ACS712, MAX6675, TP4056, NCP1117, LM2576) и 10 советских (К155ЛЕ1, К155ЛА1, К155ЛН1, К555ИД7, К555ИР1, К555ЛП5, К555ЛИ1, К155ИЕ6, КР544УД1, К157УД2).
- **Чище сборочные скрипты** — ключи API больше не захардкожены в отслеживаемых PowerShell-скриптах; локальная сборка читает `src-tauri/.env`, CI — секреты репозитория.

#### Также включены исправления 1.6.1

- **Починена загрузка Базы знаний** — файлы больше не сохраняются как «2 КБ битый PDF». Проверяются HTTP-статус и тип ответа, целостность PDF/JSON, обрабатываются подтверждения Google Drive, а битый кэш перекачивается автоматически.
- **Понятные ошибки загрузки** — если Google Drive заблокирован или превышена квота, приложение показывает реальную причину и предлагает **«Открыть в браузере»** вместо повреждённого файла. Системный прокси учитывается.
- **Удобнее офлайн-база** — выбранная папка теперь используется и в Настройках (размер и очистка), удаляются только файлы базы.
- **Исправления парсеров BoardView** — GenCAD переводит единицы (`UNITS USER/MM/INCH/MIL`) в миллиметры, пады получают реальные координаты, поддерживается plain-text FZ, контуры Apple BRD/BRD2 проверяются на адекватность, TVW разбирается быстрее и строит границы ASCII-компонентов, XZZ защищён от битых файлов.
- **Улучшения даташитов** — офлайн-избранное снова находится, PDF сохраняется в любую папку (Рабочий стол, Загрузки, USB), бинарная передача PDF стала быстрее, LCSC показывает реальные ошибки API и параллельно получает ссылки.
- **Интерфейс и Набросок** — устранены падения списка результатов и HTML-инъекция в подсветке Базы, PDF-просмотр освобождает память, тема и язык синхронизированы, распиновки EN/ZH больше не обрезаются, единицы (мОм, мГн) корректны; в Наброске работают Del, тапы на Android, Undo перетаскивания, сохранение файлов и обработка заполненного хранилища.
- **Стабильность релиза** — 51 юнит-тест, паника парсера больше не роняет приложение, файлы BoardView ограничены по размеру.

### Что умеет

- **Резисторы** — SMD-код, цвета, закон Ома, соединения, делитель, подбор.
- **Конденсаторы** — маркировка, SMD, реактивное сопротивление (Xc), соединения, ESR.
- **Катушки** — маркировка, реактивное сопротивление (Xl), соединения, геометрия (Уилер).
- **BMS** — балансир, S/P сборка, шунт, защита на MOSFET.
- **Транзисторы** — поиск аналога (DigiKey + LCSC + советская база), подбор по параметрам, расчёт базового резистора.
- **Даташиты** — поиск через **DigiKey, LCSC, Farnell и TME**, скачивание PDF с локальным кэшем, офлайн-избранное, встроенный просмотрщик.
- **Распиновки** — разъёмы, импортные микросхемы, советские микросхемы, платы разработчика (Arduino Mega 2560, Raspberry Pi Pico, MCP2515, MCP23017, ESP32-CAM, NRF24L01+ и другие), а также вкладка «Лампы»: 22 индикаторные и 28 усилительных ламп со SVG-схемами.
- **Поиск по SMD-кодам** — база на 270 974 компонента. Поиск по коду на корпусе, включая поиск по префиксу.
- **Избранное** — сохранение SMD-кодов, распиновок и даташитов. Офлайн-доступ к PDF.
- **BoardView** — открытие `.fz`, `.cae`, `.cad`, `.bdv`, `.asc`, `.pcb`, `.tvw`, `.brd`, `.bv`, `.bvr`, `.cst`, `.gr`, `.f2b`, `.kicad_pcb`, `.json` и IPC-D-356, подсветка цепей, поиск компонентов, слои TOP / BOTTOM / Оба, видимость слоёв и три цветовые темы (Canifol, OpenBoardView, Light).
- **Прошивки / Дампы (Бета)** — анализ SPI/NAND/eMMC/BIOS/ME/GPU/SPD: карта регионов Intel, hex-просмотр, поиск сигнатур, экспорт региона, diff, правка байтов, заливка/замена/swap/pad, мастер ME, бэкапы, запуск внешних утилит и lossless-конвертер BIN/Intel HEX/S-record/UF2.
- **Набросок** — рисование схем карандашом/проводом/точкой/текстом, штампы компонентов, загрузка фото платы как фона, зум/панорамирование/пинч, экспорт в PNG.
- **Макетный режим (Бета)** — макетная плата с БП, мультиметром `UT33A+`, перетаскиваемыми щупами, параметрическими транзисторами, логикой микросхем и рабочими индуктивностями, предохранителями, трансформатором, переменным резистором, выключателем, реле и симистором.
- **RSS-лента** — видео с YouTube (RU/EN) и Bilibili (ZH) каналов по ремонту. Нативный фуллскрин на Android, iframe на десктопе.
- **База знаний** — 6 000+ схем и BoardView (10+ ГБ) для ноутбуков, видеокарт и консолей. Синхронизируется с Google Drive (фоллбэк на MEGA), умный поиск (по модели, категории и имени файла), встроенный просмотр PDF и BoardView. Скачивание всей базы офлайн с прогрессом, скоростью и ETA.
- **Локализация** — русский, английский, китайский. Автоопределение языка системы.
- **Настройки** — масштаб интерфейса (70–200%), пять цветовых тем (Янтарь, Графит, Океан, Лес, Светлая), размер единого кэша и его очистка, очистка офлайн-избранного, очистка кэша RSS, размер и очистка локальной базы.

### Стек

Tauri 2 · Svelte 5 (руны) · Rust · Vite · `svelte-pdf-view` · `pcbrepair` · `gencad` · `des` (XZZ) · `encoding_rs` (RSS) · `megalib` (фоллбэк на MEGA).

### Установка

| Платформа | Файл | Как установить |
| --- | --- | --- |
| **Windows** | `Canifol_1.8.2_x64-setup.exe` | Скачать из [Releases](https://github.com/invisiblelevel/canifol/releases) и запустить установщик. |
| **Android** | `Canifol v1.8.2.apk` | Скачать APK, разрешить установку из неизвестных источников, установить. |
| **Linux** | `.deb`, `.rpm`, `.AppImage` | Скачать из Releases. Для AppImage: `chmod +x` и запустить. |

### Сборка из исходников

```bash
git clone https://github.com/invisiblelevel/canifol.git
cd canifol
npm install

npm run tauri dev                              # 开发模式
npm run tauri build                            # релиз (Windows)
npm run tauri build -- --no-bundle             # только exe
npm run tauri android build -- --apk           # релиз (Android APK)
npm run tauri android build -- --apk --debug   # debug APK
```

> **Важно:** релизные бинарники собирай только через `npm run tauri build` — эта команда включает фичу Tauri `custom-protocol`. Обычный `cargo build --release` даёт dev-сборку, которая пытается открыть `http://localhost:1420` и показывает ошибку соединения.

> **Поиск даташитов:** скопируй `src-tauri/.env.example` в `src-tauri/.env` и заполни ключи API перед сборкой. Ключи вшиваются при компиляции, поэтому портативному exe/APK файл `.env` не нужен.

---

## 中文

Canifol 是一款免费的电子维修技术人员工具。内置元器件计算器、数据表搜索、引脚图、SMD 代码数据库、功能齐全的 **BoardView**、**固件 / 转储实验室**（SPI/NAND/eMMC/BIOS）、**草图板**（绘制原理图）、**实验电路板（测试版）**、**RSS 订阅**（维修视频）以及 **知识库**。首次启动后完全支持离线使用。

**支持 Windows、Android 和 Linux。** 桌面版为标准 Windows 安装程序 (`.exe`)，移动版为独立的 Android APK (`.apk`)，Linux 版为 `.deb`、`.rpm` 和 `.AppImage`（通过 GitHub Actions 自动构建）。所有文件均附在每次发布中。

### 1.8.2 新功能与修复

- **分压器原理图** — 分压计算器现在绘制实际电路：Vin、R1、Vout 节点、R2、GND，并实时显示电阻/电压值和 Vout/Vin 比例。
- **扩展 ESR 数据库** — 5 组数据，新增高压电解电容：680 µF 400 V、1000 µF 400 V、1500 µF 450 V、2200 µF 450 V，最高 6800 µF 450 V，并扩展 680–22000 µF 低压规格。250 V 以上自动使用高压数据。
- **LED 限流电阻计算器** — 输入电源电压、LED 正向压降、电流和串联数量，得到理论 R、最近 E24、实际电流、功率及推荐电阻功率，并显示 LED 原理图。
- **全平台发布 workflow** — 推送一个 `v1.8.2` 标签即可构建 Windows 安装程序、macOS Universal、Linux deb/rpm/AppImage 和 Android APK，并上传到同一个 draft release。

- **电子管引脚图** — 引脚图新增“电子管”标签：22 个指示管（ИН-1…ИН-19、ИВ-3…ИВ-22）和 28 个放大管（6Н1П…6П45С、EL34、EL84、12AX7、6L6GC、KT88、300B、2A3、807）。每个电子管都有 SVG 管壳/电极示意图和本地化引脚表。
- **可调整界面** — 可拖动侧边栏和固件页面三栏之间的分隔条，宽度会保存。
- **可读性与缩放** — 固件字体改为 rem，Hex 行和标签更大；全局缩放从启动即生效，范围 70–200%，新增 175%/200% 预设。
- **固件转换器** — 无损 BIN/RAW ↔ Intel HEX ↔ Motorola S-record ↔ UF2，写入后回读校验；UF2 支持 Family ID。UEFI/AMI BIOS 胶囊可解包为 raw payload；特殊厂商容器仍需专用解析器。
- **拖放与帮助** — 可将固件拖入窗口；? 按钮打开本地化操作说明。
- **固件 / 转储模式（NEW，测试版）** — 面向 SPI NOR、NAND、eMMC、BIOS/UEFI、Intel ME、EC、GPU VBIOS 和 DDR3/DDR4/DDR5 SPD 的全屏工作区。默认只读；写入需要 `CONFIRM` 并自动创建 SHA-256 备份。
- **安全编辑与操作** — Hex 字节编辑、`0xFF`/`0x00` 填充、从 donor 文件替换、16/32 位字节交换、填充/裁剪和备份恢复。Intel ME 向导会提示风险并支持显式填充 ME 区域；可运行 `me_cleaner`/`ifdtool` 等外部工具并查看日志。
- **Intel 区域图** — 自动识别 IFD 及 Descriptor / BIOS / ME / GbE / PDR / DevExp / EC 区域，显示偏移、大小和填充率；点击区域即可跳转。
- **Hex 视图与签名** — 4 KB 分页、地址跳转、字节/文本搜索、命中高亮，以及 UEFI `_FVH`、Intel ME `$MAN`/`$MN2`、ZIP、SquashFS、FAT、PEM 和 AMI BIOS 签名扫描。
- **安全导出与 diff** — 导出选中区域或整个转储为 `.bin`，按块比较两个转储，查看差异范围、跳转并下载 JSON 报告。
- **转储摘要** — 镜像类型、典型闪存容量、SHA-256、CRC32 和警告。
- **主题选择** — 设置中提供琥珀、石墨、海洋、森林和浅色主题；顶部按钮快速切换。
- **BoardView 修复** — FZ-zlib、`.brd` 的 Nails 网络、黄色网络高亮与背景变暗、无铜走线时的虚线 ratsnest、从引脚生成元件标签，以及更快的命中测试。

#### 来自 1.7.0 的电路板模式

- **实验电路板（测试版）** — 交互式面包板画布，支持 `+V` 和 `GND` 电源轨、吸附网格、缩放/平移、触摸与双指缩放、上下文菜单以及两种主题（琥珀色与钴蓝色）。
- **虚拟电源与 `UT33A+` 万用表** — 可调直流电源（`0–30 V`、限流、`CV`/`CC` 模式、回路状态与 `+V`/`GND` 探针）搭配 `UT33A+` 万用表（`DC V`、`AC V`、`Ω`、通断蜂鸣图标、二极管、电容）及可拖动吸附探针。
- **电路求解器与芯片引擎** — 基于 Union-Find 的网络分析、节点电压/电流传播（修复为整条网络生效）、短路与过载检测、参数化三极管/MOSFET 模型（`hfe`、`vceSat`、`rdsOn`）以及芯片行为引擎（`chips/engine.ts`，涵盖稳压器、`555` 定时器、PWM 控制器、运放/比较器、逻辑门、驱动器、光耦、MCU GPIO/PWM 和可配置通用芯片）。芯片选择器直接使用引脚图数据库，提供 150+ 进口与苏联芯片/模块，支持搜索、分类过滤和引脚检查器。
- **多语言界面与参数面板修复** — 支持俄语、英语和中文（导航栏带 `NEW` + `BETA` 标识），并修复了选中元件面板中的参数标签显示与输入框裁剪。

#### 同时包含 1.6.2 新功能与修复

- **修复便携版** — 数据表 API 密钥在编译时从 `src-tauri/.env` 或 CI Secrets 嵌入，便携版 `.exe`/APK 无需本地 `.env` 即可搜索 DigiKey、LCSC、Farnell 和 TME。
- **新增 30 个引脚图** — 10 个 BIOS/固件 SPI 闪存（W25Q32JV、W25Q64JV、W25Q128JV、W25Q256JV、MX25L6406E、MX25L12835F、GD25Q64C、GD25Q128C、SST25VF016B、EN25Q128）、10 个进口芯片（MAX7219、DS1307、PCF8591、MAX3232、74HC165、ACS712、MAX6675、TP4056、NCP1117、LM2576）和 10 个苏联芯片（K155LE1、K155LA1、K155LN1、K555ID7、K555IR1、K555LP5、K555LI1、K155IE6、KR544UD1、K157UD2）。
- **构建脚本更干净** — API 密钥不再硬编码在受版本控制的 PowerShell 脚本中；本地构建读取 `src-tauri/.env`，CI 使用仓库 Secrets。

#### 同时包含 1.6.1 修复

- **修复知识库下载** — 文件不再被保存成“2 KB 的损坏 PDF”。现在会校验 HTTP 状态和响应类型、检查 PDF/JSON 完整性、处理 Google Drive 确认流程，并自动重新下载损坏的缓存。
- **明确的下载错误** — 如果 Google Drive 被屏蔽或超出配额，会显示真实原因并提供 **在浏览器中打开**，而不是损坏文件。支持系统代理。
- **离线数据库更完善** — 设置中的大小统计和清理也会使用所选文件夹，并且只删除数据库文件。
- **BoardView 解析器修复** — GenCAD 的 `UNITS USER/MM/INCH/MIL` 会转换为毫米，焊盘保留真实坐标，支持纯文本 FZ，Apple BRD/BRD2 轮廓会做合理性检查，TVW 解析更快且 ASCII 组件有真实边界，XZZ 对损坏文件更安全。
- **数据表改进** — 离线收藏恢复正常，PDF 可保存到任意文件夹（桌面、下载、U 盘），二进制传输更快，LCSC 显示真实 API 错误并并行获取数据表链接。
- **界面与草图板** — 修复结果列表崩溃和知识库高亮中的 HTML 注入，PDF 预览会释放内存，主题/语言保持同步，EN/ZH 引脚图不再被截断，单位（mΩ、mH）正确；草图板的 Delete、Android 触摸、拖动撤销、文件保存和存储已满处理均已修复。
- **发布稳定性** — 51 个 Rust 单元测试，解析器 panic 不再导致应用退出，BoardView 文件有大小限制。

### 功能

- **电阻器** — SMD 代码、色环、欧姆定律、串并联、分压器、电阻选择。
- **电容器** — 标识、SMD 代码、电抗 (Xc)、连接、ESR 检查。
- **电感器** — 标识、电抗 (Xl)、连接、Wheeler 几何。
- **BMS** — 均衡电阻、串/并联电池组、电流分流器、MOSFET 保护。
- **晶体管** — 模拟搜索（DigiKey + LCSC + 苏联数据库）、参数搜索、基极电阻计算器。
- **数据表** — 通过 **DigiKey、LCSC、Farnell 和 TME** 搜索，下载 PDF 并本地缓存，离线收藏，内置 PDF 查看器。
- **引脚图** — 连接器、进口 IC、苏联微芯片、开发板（Arduino Mega 2560、Raspberry Pi Pico、MCP2515、MCP23017、ESP32-CAM、NRF24L01+ 等），以及包含 22 个指示管和 28 个放大管 SVG 示意图的“电子管”标签。
- **SMD 代码搜索** — 270,974 个元器件数据库。按封装上印刷的代码搜索，支持前缀查找。
- **收藏夹** — 保存 SMD 代码、引脚图和数据表。支持离线 PDF。
- **BoardView** — 打开 `.fz`、`.cae`、`.cad`、`.bdv`、`.asc`、`.pcb`、`.tvw`、`.brd`、`.bv`、`.bvr`、`.cst`、`.gr`、`.f2b`、`.kicad_pcb`、`.json` 和 IPC-D-356 文件，高亮网络，搜索元器件，切换 TOP / BOTTOM / 双层、逐层显示和三种配色主题（Canifol、OpenBoardView、Light）。
- **固件 / 转储（测试版）** — SPI/NAND/eMMC/BIOS/ME/GPU/SPD 分析：Intel 区域图、Hex 视图、签名扫描、区域导出、二进制 diff、字节编辑、填充/替换/交换/裁剪、ME 向导、备份、外部工具运行器和无损 BIN/Intel HEX/S-record/UF2 转换器。
- **草图板** — 用铅笔/导线/点/文本绘制原理图，图章组件，加载 PCB 照片作为背景，缩放/平移/双指缩放，导出为 PNG。
- **实验电路板（测试版）** — 配备电源、`UT33A+` 万用表、可拖动探针、参数化三极管、芯片行为模拟，以及可工作的电感、保险丝、变压器、电位器、开关、继电器和双向晶闸管。
- **RSS 订阅** — 来自 YouTube（俄语/英语）和 Bilibili（中文）维修频道的视频。Android 上原生全屏，桌面端使用 iframe。
- **知识库** — 6000+ 个原理图和 BoardView（10+ GB），适用于笔记本电脑、显卡和游戏机。从 Google Drive 同步（带 MEGA 备用源），智能搜索（按型号、类别和文件名），内置查看 PDF 和 BoardView 文件。可离线下载整个数据库，显示进度、速度和预计剩余时间。
- **本地化** — 英语、俄语和中文，自动检测系统语言。
- **设置** — 界面缩放 (70–200%)、五种颜色主题（琥珀、石墨、海洋、森林、浅色）、统一缓存大小和清理、离线收藏夹清理、RSS 缓存清理、本地数据库大小和清理。

### 技术栈

Tauri 2 · Svelte 5 (runes) · Rust · Vite · `svelte-pdf-view` · `pcbrepair` · `gencad` · `des`（XZZ）· `encoding_rs`（RSS）· `megalib`（MEGA 备用源）。

### 安装

| 平台 | 文件 | 安装方法 |
| --- | --- | --- |
| **Windows** | `Canifol_1.8.2_x64-setup.exe` | 从 [Releases](https://github.com/invisiblelevel/canifol/releases) 下载并运行安装程序。 |
| **Android** | `Canifol v1.8.2.apk` | 下载 APK，允许从未知来源安装，然后安装。 |
| **Linux** | `.deb`、`.rpm`、`.AppImage` | 从 Releases 下载。AppImage 需 `chmod +x` 后运行。 |

### 从源码构建

```bash
git clone https://github.com/invisiblelevel/canifol.git
cd canifol
npm install

npm run tauri dev                              # 开发模式
npm run tauri build                            # 发布 (Windows)
npm run tauri build -- --no-bundle             # 仅 exe
npm run tauri android build -- --apk           # 发布 (Android APK)
npm run tauri android build -- --apk --debug   # 调试 APK
```

> **重要：** 发布版本必须使用 `npm run tauri build` 构建，它会启用 Tauri 的 `custom-protocol` 功能。直接运行 `cargo build --release` 会得到开发版，尝试打开 `http://localhost:1420` 并显示连接错误。

> **数据表搜索：** 构建前请将 `src-tauri/.env.example` 复制为 `src-tauri/.env` 并填写 API 密钥。密钥会在编译时嵌入，因此便携版 exe/APK 不需要 `.env` 文件。

---

## License

MIT — see [LICENSE](LICENSE).

## Author

INV.LVL · [@invisiblelevel](https://github.com/invisiblelevel)

<div align="center">
<sub>Built with Rust, Tauri 2 and Svelte 5. Datasheets from DigiKey, LCSC, Farnell and TME. Knowledge Base powered by Google Drive with MEGA fallback.</sub>
</div>