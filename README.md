<p align="center">
  <img src="docs/cover.jpg" alt="Canifol — electronics repair assistant" width="100%">
</p>

<h1 align="center">Canifol</h1>

<p align="center">
  <b>The whole repair bench. One offline app.</b><br>
  BoardView · Datasheets · Pinouts · Firmware Lab · Breadboard Simulator · Calculators · Sketch · Knowledge Base
</p>

<p align="center">
  <a href="https://github.com/invisiblelevel/canifol/releases/latest">
    <img src="https://img.shields.io/badge/Download-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Android-ff9f1c?style=for-the-badge" alt="Download Canifol">
  </a>
  <a href="https://github.com/invisiblelevel/canifol/releases">
    <img src="https://img.shields.io/badge/version-1.9.1-blue?style=for-the-badge" alt="Version 1.9.1">
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-green?style=for-the-badge" alt="MIT License">
  </a>
</p>

<p align="center">
  <a href="#english">English</a> ·
  <a href="#русский">Русский</a> ·
  <a href="#中文">中文</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="https://invisiblelevel.github.io/canifol/">Website</a>
</p>

---

## Why Canifol

Most repair utilities do one thing. Canifol puts the tools you reach for **during a real repair** into one app — and several of them go far beyond a simple calculator.

| | |
| --- | --- |
| **🔎 BoardView that finds the fault** | Open FZ, CAE, PCB, TVW, BRD, KiCad, EAGLE, EasyEDA, IPC-D-356 and more. Trace nets, highlight connections, search parts, toggle copper layers and see a ratsnest when the file has no copper geometry. |
| **🩺 POST Codes — hear the failure** | A searchable boot-diagnostics reference for desktop boards and laptops: Lenovo Smart-Beep FSK audio (204 codes), Q-LED / Debug LED, Dell amber/white, HP Caps Lock, classic BIOS beeps and community LED reports. Select a code and play the real signal. |
| **📄 Datasheets without browser tabs** | Search DigiKey, LCSC, Farnell and TME inside the app, read the PDF in a built-in viewer and keep favourites for offline use. |
| **🧪 A breadboard that actually simulates** | Virtual PSU, UT33A+ multimeter, wires, probes, 16 real parts and 150+ behavioral ICs — with live voltage, current, faults and presets. |
| **🛠 Firmware Lab — edit without being reckless** | Inspect SPI/NAND/eMMC/BIOS/ME/SPD dumps, map Intel regions, edit bytes, diff two dumps, run ME cleanup, and convert BIN/HEX/S-record/UF2. Every write requires `CONFIRM` and creates an automatic SHA-256 backup. |
| **💡 Pinouts you won't find elsewhere** | Connectors, ICs, dev boards — plus a dedicated **Lamps** section with 22 indicator and 28 amplifier tubes, each with a hand-drawn SVG envelope, pin-1/key marker and localized pin table. |
| **⚡ Calculators that show the circuit** | Resistors, capacitors, inductors, BMS and transistors, including live SVG voltage-divider and LED-resistor schematics, color codes and a high-voltage ESR database. |
| **📚 A 10+ GB repair library inside the app** | 6,000+ schematics and BoardViews for laptops, GPUs and consoles. Search, open PDFs/BoardViews in place or download the whole library for offline work. |
| **✏️ Sketch and think visually** | Draw schematics with pencil/wire/text, stamp components, load a board photo as background and export PNG. |

> **One toolbox instead of ten browser tabs, three folders of PDFs and a dozen loose utilities.**

---

## Screenshots

<p align="center">
  <img src="docs/screenshots/boardview.png" alt="BoardView — SWITCH NS-HAC-CPU-20 board with highlighted net and component pins" width="100%">
</p>

<p align="center"><sub><b>BoardView</b> — SWITCH NS-HAC-CPU-20. Net tracing, copper/lines/pins/components toggles and a selected-net card, right inside the app.</sub></p>

<p align="center">
  <img src="docs/screenshots/postcodes.png" alt="POST Codes — laptop and desktop diagnostics with signal playback" width="100%">
</p>

<p align="center"><sub><b>POST Codes</b> — desktop vs laptop, manufacturer → model → code, repair steps and real signal playback. Lenovo Smart-Beep is synthesised as 18 FSK tones; LED models play their blink sequence.</sub></p>

<p align="center">
  <img src="docs/screenshots/datasheets-pdf.png" alt="Built-in PDF viewer showing the LM7805 datasheet" width="100%">
</p>

<p align="center"><sub><b>Datasheets</b> — search results, offline PDF cache and a built-in viewer: page navigation, zoom, fullscreen and download.</sub></p>

| Datasheet search | Lamps pinouts |
| :---: | :---: |
| <img src="docs/screenshots/datasheets.png" alt="Datasheet search results for LM7805"> | <img src="docs/screenshots/lamps.png" alt="Lamps pinouts — 6Н1П tube with SVG scheme"> |
| **DigiKey · LCSC · Farnell · TME** — search for a part and open the PDF immediately | **Indicator & amplifier tubes** — 50 lamps with custom SVG schemes and pin tables |

| Breadboard Mode | Calculator examples |
| :---: | :---: |
| <img src="docs/screenshots/bench.png" alt="Breadboard Mode with selected resistor, Inspector, live wires and PSU/multimeter"> | <img src="docs/screenshots/led-resistor.png" alt="LED resistor calculator with schematic and E24 result"> |
| **Live circuit sandbox** — PSU, UT33A+ multimeter, wires, 150+ ICs, Inspector and live resistor color bands | **LED resistor** — ideal R, nearest E24, actual current, power and schematic |

| Capacitor ESR | Themes |
| :---: | :---: |
| <img src="docs/screenshots/esr.png" alt="Capacitor ESR calculator for 680 µF 400 V"> | <img src="docs/screenshots/themes.png" alt="Settings — five color themes and 70–200% interface scale"> |
| **High-voltage ESR** — 680 µF 400 V and other 400/450 V electrolytes | **Five themes** — Amber, Graphite, Ocean, Forest, Light; zoom 70–200% |

---

## English

**Canifol** is a free, cross-platform electronics repair workstation. It runs on Windows, macOS, Linux and Android, and works offline after the first launch.

### Feature map

| Module | What you get |
| --- | --- |
| **BoardView** | 20+ formats: FZ/CAE, XZZ PCB, TVW, Test_Link BRD/BV/BVR/CST, KiCad, EAGLE, EasyEDA, IPC-D-356 and more. Layers, copper, pads, vias, net highlight, component search, ratsnest, zoom/pan/pinch. |
| **Firmware / Dumps** | Intel Flash Descriptor regions, signature scan, 4 KB hex pages, byte edits, fill/replace/swap/pad, ME wizard, SHA-256 backups + restore, binary diff, external tools. Converter: BIN/RAW ↔ Intel HEX ↔ Motorola S-record ↔ UF2 plus UEFI/AMI capsule extraction. |
| **Dump Analyzers** | Auto-detect eMMC/UFS CID/CSD/EXT_CSD health, SPI NAND layout and bad blocks, DDR4/DDR5 SPD, SATA/NVMe SMART reports, USB descriptors, PCI config space, Saleae/sigrok I2C/SPI/UART CSV and JEDEC ID lookup. |
| **POST Codes** | Two platforms (desktop motherboards / laptops) → manufacturer → model → 307 codes. Lenovo ThinkStation/ThinkPad Smart-Beep with real FSK audio playback, classic beep codes, Dell amber/white LED, HP Caps Lock and major.minor, ASUS/MSI/Gigabyte Q-LED / Debug LED, AMI/Award/Phoenix beeps. Search, categories, confidence badges, sources and repair steps. |
| **Datasheets** | Search DigiKey, LCSC, Farnell and TME; cached PDFs; favourite PDFs offline; built-in reader; copy to any folder. |
| **Breadboard Mode** | PSU 0–30 V with current limit, UT33A+ multimeter (DC V, AC V, Ω, continuity, diode, capacitance), draggable probes, 16 parts, 150+ ICs, presets, Inspector, live colors and faults. |
| **Calculators** | Resistor: SMD, color bands, Ohm's law, series/parallel, voltage divider with live schematic, E24 picker, LED resistor. Capacitor: marking, Xc, connections, ESR (low-ESR, audio, high-temp, 400/450 V high-voltage). Inductor: marking, Xl, connections, Wheeler. BMS: balancing, pack, shunt, MOSFET. Transistors: analog search, parametric search, base resistor. |
| **Pinouts** | Connectors, imported ICs, Soviet ICs, dev boards and **Lamps** (22 indicator + 28 amplifier tubes) with SVG schemes, search and Favorites. |
| **Sketch** | Schematic drawing with pencil/wire/dot/text, component stamps, PCB-photo background, zoom/pan/pinch and PNG export. |
| **Knowledge Base** | 6,000+ schematics and BoardViews (10+ GB), search by model/category/file, in-app PDF and BoardView previews, Google Drive sync with MEGA fallback and full offline download. |
| **Favorites / RSS / Settings** | Offline favourites; repair videos from YouTube and Bilibili; five themes; interface zoom; cache/database cleanup; RU/EN/ZH localization. |

### New in 1.9.1

- **POST Codes audio + readability fix** — Smart-Beep now waits for the WAV audio playback context to start before scheduling tones, uses a compact 12-tone code signature (different for every code) and 180 ms symbols. POST Codes typography and SVG labels are enlarged for comfortable reading.
- **Firmware dump analyzers** — auto-detect eMMC/UFS EXT_CSD health, SPI NAND layout/bad blocks, DDR4/DDR5 SPD, SATA/NVMe SMART, USB/PCI descriptors, logic CSV (I2C, SPI, UART) and JEDEC ID lookup. Firmware Lab opens them in a dedicated Analyzer modal.
- **POST Codes section** — desktop motherboards and laptops, manufacturers, models, 307 diagnostic codes with repair steps and source links. Lenovo Smart-Beep, beep patterns and LED sequences can be played directly in the app; desktop Q-LED/DEBUG LEDs are visualised.
- **Voltage divider schematic** — Vin, R1, Vout, R2, GND with live values and ratio.
- **Expanded ESR database** — high-voltage 400/450 V electrolytes: 680 µF 400 V, 1000 µF 400 V, 1500–6800 µF 450 V, plus more low-voltage values.
- **LED resistor calculator** — nearest E24, actual current, power rating and schematic.
- **All-platform releases** — one `v*` tag builds Windows, macOS Universal, Linux and Android packages.

### Install

| Platform | Package |
| --- | --- |
| **Windows** | `Canifol_1.9.1_x64-setup.exe` / `.msi` |
| **macOS** | Universal `.dmg` / `.app` |
| **Linux** | `.deb`, `.rpm`, `.AppImage` (`chmod +x` for AppImage) |
| **Android** | `Canifol v1.9.1.apk` (allow install from unknown sources) |

All packages: [Releases](https://github.com/invisiblelevel/canifol/releases). Version history: [CHANGELOG.md](CHANGELOG.md).

### Build

```bash
git clone https://github.com/invisiblelevel/canifol.git
cd canifol
npm install
npm run tauri dev                    # development
npm run tauri build                  # desktop release
npm run tauri android build -- --apk # Android APK
```

Copy `src-tauri/.env.example` to `src-tauri/.env` to add datasheet API keys. Pushing a `v*` tag runs [build-release.yml](.github/workflows/build-release.yml) and creates a draft release for Windows, macOS, Linux and Android.

> **Firmware safety:** every write requires typed `CONFIRM` and creates an automatic SHA-256 backup. A wrong image can brick a device — always verify size and checksum before flashing.

---

## Русский

**Canifol** — бесплатная кроссплатформенная мастерская ремонтника. Работает на Windows, macOS, Linux и Android; после первого запуска — полностью офлайн.

### Карта возможностей

| Модуль | Что внутри |
| --- | --- |
| **BoardView** | 20+ форматов: FZ/CAE, XZZ PCB, TVW, Test_Link BRD/BV/BVR/CST, KiCad, EAGLE, EasyEDA, IPC-D-356 и другие. Слои, медь, площадки, виа, подсветка цепей, поиск компонентов, ratsnest, зум/панорамирование/пинч. |
| **Прошивки / Дампы** | Регионы Intel Flash Descriptor, поиск сигнатур, hex по 4 КБ, правка байтов, fill/replace/swap/pad, мастер ME, бэкапы SHA-256 + восстановление, diff, внешние утилиты. Конвертер: BIN/RAW ↔ Intel HEX ↔ Motorola S-record ↔ UF2 и распаковка UEFI/AMI-капсул. |
| **Анализаторы дампов** | Автоопределение eMMC/UFS CID/CSD/EXT_CSD health, SPI NAND layout и bad blocks, DDR4/DDR5 SPD, SATA/NVMe SMART, USB descriptors, PCI config space, I2C/SPI/UART CSV Saleae/sigrok и поиск по JEDEC ID. |
| **POST-коды** | Две платформы (настольные платы / ноутбуки) → производитель → модель → 307 кодов. Lenovo ThinkStation/ThinkPad Smart-Beep с реальным FSK-звуком, классические beep-коды, Dell amber/white, HP Caps Lock и major.minor, ASUS/MSI/Gigabyte Q-LED / Debug LED, AMI/Award/Phoenix. Поиск, категории, метки достоверности, источники и действия. |
| **Даташиты** | Поиск DigiKey, LCSC, Farnell, TME; кэш PDF; избранные PDF офлайн; встроенный просмотрщик; сохранение в любую папку. |
| **Макетный режим** | БП 0–30 В с ограничением тока, UT33A+ (DC V, AC V, Ω, прозвонка, диод, ёмкость), перетаскиваемые щупы, 16 деталей, 150+ ИС, пресеты, Inspector, живая индикация и faults. |
| **Калькуляторы** | Резисторы: SMD, цветовые коды, закон Ома, соединения, делитель с живой схемой, подбор E24, LED-резистор. Конденсаторы: маркировка, Xc, соединения, ESR (low-ESR, audio, high-temp, высоковольтные 400/450 В). Катушки: маркировка, Xl, соединения, Уилер. BMS: балансир, сборка, шунт, MOSFET. Транзисторы: поиск аналогов, подбор, базовый резистор. |
| **Распиновки** | Разъёмы, импортные и советские ИС, платы разработчика и **«Лампы»** (22 индикаторные + 28 усилительных) со SVG-схемами, поиском и избранным. |
| **Набросок** | Рисование схем карандашом/проводом/точкой/текстом, штампы компонентов, фото платы как фон, зум/панорамирование/пинч, экспорт PNG. |
| **База знаний** | 6 000+ схем и BoardView (10+ ГБ), поиск по модели/категории/файлу, встроенный просмотр PDF и BoardView, синхронизация Google Drive с фоллбэком на MEGA и полное офлайн-скачивание. |
| **Избранное / RSS / Настройки** | Офлайн-избранное; видео с YouTube и Bilibili; пять тем; масштаб интерфейса; очистка кэша и базы; локализация RU/EN/ZH. |

### Новое в 1.9.1

- **POST-коды: исправлен звук и читаемость** — Smart-Beep рендерится в WAV и проигрывается системным аудиоэлементом (без планирования осцилляторов Web Audio), использует компактную 12-тоновую подпись кода (у каждого кода своя) и длительность символа 180 мс. Шрифты и SVG-подписи в POST-кодах увеличены.
- **Анализаторы дампов** — автоопределение eMMC/UFS EXT_CSD health, SPI NAND layout/bad blocks, DDR4/DDR5 SPD, SATA/NVMe SMART, USB/PCI descriptors, логических CSV (I2C, SPI, UART) и поиск JEDEC ID. Firmware Lab открывает их в отдельном окне «Анализаторы».
- **Раздел POST-коды** — настольные платы и ноутбуки, производители, модели, 307 диагностических кодов с действиями и ссылками на источники. Lenovo Smart-Beep, beep-паттерны и LED-последовательности воспроизводятся прямо в приложении; Q-LED / Debug LED визуализируются.
- **Схема делителя напряжения** — Vin, R1, Vout, R2, GND с живыми значениями и коэффициентом.
- **Расширение базы ESR** — высоковольтные электролиты 400/450 В: 680 мкФ 400 В, 1000 мкФ 400 В, 1500–6800 мкФ 450 В, плюс больше низковольтных номиналов.
- **Калькулятор LED-резистора** — ближайший E24, фактический ток, мощность и схема.
- **Релиз для всех платформ** — один тег `v*` собирает Windows, macOS Universal, Linux и Android.

### Установка

| Платформа | Пакет |
| --- | --- |
| **Windows** | `Canifol_1.9.1_x64-setup.exe` / `.msi` |
| **macOS** | Universal `.dmg` / `.app` |
| **Linux** | `.deb`, `.rpm`, `.AppImage` (для AppImage: `chmod +x`) |
| **Android** | `Canifol v1.9.1.apk` (разрешить установку из неизвестных источников) |

Все пакеты: [Releases](https://github.com/invisiblelevel/canifol/releases). История версий: [CHANGELOG.md](CHANGELOG.md).

### Сборка

```bash
git clone https://github.com/invisiblelevel/canifol.git
cd canifol
npm install
npm run tauri dev                    # разработка
npm run tauri build                  # релиз для десктопа
npm run tauri android build -- --apk # APK Android
```

Для API даташитов скопируй `src-tauri/.env.example` в `src-tauri/.env`. Пуш тега `v*` запускает [build-release.yml](.github/workflows/build-release.yml) и создаёт draft-релиз для Windows, macOS, Linux и Android.

> **Безопасность прошивок:** каждая запись требует ввести `CONFIRM` и автоматически создаёт бэкап с SHA-256. Неверный образ может вывести устройство из строя — проверяй размер и контрольную сумму перед прошивкой.

---

## 中文

**Canifol** 是一款免费、跨平台的电子维修工作台。支持 Windows、macOS、Linux 和 Android，首次启动后可完全离线使用。

### 功能地图

| 模块 | 内容 |
| --- | --- |
| **BoardView** | 支持 20+ 种格式：FZ/CAE、XZZ PCB、TVW、Test_Link BRD/BV/BVR/CST、KiCad、EAGLE、EasyEDA、IPC-D-356 等。图层、铜箔、焊盘、过孔、网络高亮、元件搜索、飞线、缩放/平移/双指缩放。 |
| **固件 / 转储** | Intel Flash Descriptor 区域、签名扫描、4 KB Hex 分页、字节编辑、fill/replace/swap/pad、ME 向导、SHA-256 备份与恢复、diff、外部工具。转换器：BIN/RAW ↔ Intel HEX ↔ Motorola S-record ↔ UF2，并可解包 UEFI/AMI BIOS 胶囊。 |
| **转储分析器** | 自动识别 eMMC/UFS CID/CSD/EXT_CSD 健康、SPI NAND 布局和坏块、DDR4/DDR5 SPD、SATA/NVMe SMART、USB 描述符、PCI 配置空间、Saleae/sigrok I2C/SPI/UART CSV 和 JEDEC ID 查询。 |
| **POST 代码** | 两个平台（台式主板 / 笔记本）→ 厂商 → 型号 → 307 个代码。Lenovo ThinkStation/ThinkPad Smart-Beep 真实 FSK 音频、经典蜂鸣、Dell amber/white LED、HP Caps Lock 和 major.minor、ASUS/MSI/Gigabyte Q-LED / Debug LED、AMI/Award/Phoenix。搜索、分类、可信度标记、来源和维修步骤。 |
| **数据表** | 搜索 DigiKey、LCSC、Farnell、TME；离线 PDF 缓存；收藏 PDF；内置阅读器；保存到任意文件夹。 |
| **实验电路板** | 0–30 V 限流电源、UT33A+ 万用表（DC V、AC V、Ω、通断、二极管、电容）、可拖动探针、16 种元件、150+ 行为级 IC、预设、Inspector、实时状态和故障。 |
| **计算器** | 电阻：SMD、色环、欧姆定律、串并联、带实时原理图的分压器、E24 选型、LED 电阻。电容：标记、Xc、连接、ESR（low-ESR、音频、高温、400/450 V 高压）。电感：标记、Xl、连接、Wheeler。BMS：均衡、电池组、分流器、MOSFET。晶体管：型号搜索、参数选型、基极电阻。 |
| **引脚图** | 连接器、进口和苏联 IC、开发板，以及 **电子管**（22 个指示管 + 28 个放大管），带 SVG 示意图、搜索和收藏。 |
| **草图板** | 铅笔/导线/点/文字绘制原理图、元件图章、PCB 照片背景、缩放/平移/双指缩放、导出 PNG。 |
| **知识库** | 6,000+ 原理图和 BoardView（10+ GB），按型号/类别/文件名搜索，内置 PDF 和 BoardView 预览，Google Drive 同步 + MEGA 备用，支持完整离线下载。 |
| **收藏 / RSS / 设置** | 离线收藏；YouTube、Bilibili 维修视频；五种主题；界面缩放；缓存和数据库清理；RU/EN/ZH 本地化。 |

### 1.9.1 新功能

- **POST 代码声音与可读性修复** — Smart-Beep 现在渲染为 WAV 并由系统音频元素播放（不进行 Web Audio 振荡器调度），使用紧凑的 12 音调代码签名（每个代码不同），每个符号 180 ms。POST 代码的字体和 SVG 标签已放大。
- **固件转储分析器** — 自动识别 eMMC/UFS CID/CSD/EXT_CSD 健康、SPI NAND 布局/坏块、DDR4/DDR5 SPD、SATA/NVMe SMART、USB/PCI 描述符、逻辑分析 CSV（I2C、SPI、UART）和 JEDEC ID 查询。Firmware Lab 在独立的“分析器”窗口中显示结果。
- **POST 代码** — 台式主板和笔记本、厂商、型号、307 个诊断代码，包含处理步骤和来源链接。Lenovo Smart-Beep、蜂鸣模式和 LED 序列可直接在应用中播放；Q-LED / Debug LED 可视化显示。
- **分压器原理图** — Vin、R1、Vout、R2、GND，实时显示数值和分压比。
- **扩展 ESR 数据库** — 新增 400/450 V 高压电解电容：680 µF 400 V、1000 µF 400 V、1500–6800 µF 450 V，以及更多低压规格。
- **LED 电阻计算器** — 最近 E24、实际电流、功率和原理图。
- **全平台发布** — 推送一个 `v*` 标签即可构建 Windows、macOS Universal、Linux 和 Android 安装包。

### 安装

| 平台 | 安装包 |
| --- | --- |
| **Windows** | `Canifol_1.9.1_x64-setup.exe` / `.msi` |
| **macOS** | Universal `.dmg` / `.app` |
| **Linux** | `.deb`、`.rpm`、`.AppImage`（AppImage 需 `chmod +x`） |
| **Android** | `Canifol v1.9.1.apk`（允许安装未知来源应用） |

所有安装包：[Releases](https://github.com/invisiblelevel/canifol/releases)。版本历史：[CHANGELOG.md](CHANGELOG.md)。

### 构建

```bash
git clone https://github.com/invisiblelevel/canifol.git
cd canifol
npm install
npm run tauri dev                    # 开发
npm run tauri build                  # 桌面发布
npm run tauri android build -- --apk # Android APK
```

将 `src-tauri/.env.example` 复制为 `src-tauri/.env` 可配置数据表 API 密钥。推送 `v*` 标签会运行 [build-release.yml](.github/workflows/build-release.yml)，生成 Windows、macOS、Linux 和 Android 的 draft release。

> **固件安全：** 每次写入都需要输入 `CONFIRM`，并自动创建带 SHA-256 的备份。错误的镜像可能损坏设备——刷写前务必核对大小和校验和。

---

<div align="center">
<sub>MIT licensed · <a href="CHANGELOG.md">Changelog</a> · <a href="https://github.com/invisiblelevel/canifol/releases">Releases</a> · <a href="https://invisiblelevel.github.io/canifol/">Website</a></sub>
</div>
