<p align="center">
  <img src="docs/cover.jpg" alt="Canifol — electronics repair assistant" width="100%">
</p>

<h1 align="center">Canifol</h1>

<p align="center">
  <b>One workbench for electronics repair.</b><br>
  Calculators · Datasheets · Pinouts · SMD database · BoardView · Firmware lab · Bench Mode · Knowledge Base
</p>

<p align="center">
  <a href="https://github.com/invisiblelevel/canifol/releases"><img src="https://img.shields.io/badge/version-1.8.2-blue?style=for-the-badge" alt="Version 1.8.2"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green?style=for-the-badge" alt="MIT License"></a>
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Android-0078D6?style=for-the-badge" alt="Windows, macOS, Linux and Android">
  <a href="https://tauri.app/"><img src="https://img.shields.io/badge/Tauri-2-24C8DB?style=for-the-badge" alt="Tauri 2"></a>
  <a href="https://svelte.dev/"><img src="https://img.shields.io/badge/Svelte-5-FF3E00?style=for-the-badge" alt="Svelte 5"></a>
</p>

<p align="center">
  <a href="#english">English</a> ·
  <a href="#русский">Русский</a> ·
  <a href="#中文">中文</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="https://invisiblelevel.github.io/canifol/">Website</a>
</p>

---

## Screenshots

<p align="center">
  <img src="docs/screenshots/lamps.png" alt="Lamps pinouts — amplifier tube 6N1P with SVG scheme and pin 1 key marker" width="100%">
</p>

<p align="center"><sub><b>Lamps pinouts</b> — 22 indicator and 28 amplifier tubes with custom SVG schemes and localized pin tables.</sub></p>

| Calculators | Capacitor ESR |
| :---: | :---: |
| <img src="docs/screenshots/led-resistor.png" alt="LED resistor calculator with schematic and E24 result"> | <img src="docs/screenshots/esr.png" alt="Capacitor ESR calculator for 680 uF 400 V"> |
| **Resistor calculator** — LED series resistor, E24, current, power and schematic | **ESR database** — 680 µF 400 V high-voltage electrolytes |

| Bench Mode | Settings |
| :---: | :---: |
| <img src="docs/screenshots/bench.png" alt="Breadboard Mode with a resistor selected in Inspector and live color bands"> | <img src="docs/screenshots/themes.png" alt="Settings with five color themes and 70–200% interface scale"> |
| **Breadboard Mode** — selected part Inspector, live parameters and resistor color bands | **Settings** — Amber, Graphite, Ocean, Forest, Light; interface scale 70–200% |

> **6,000+ schematics and BoardViews (10+ GB)** for laptops, GPUs and consoles — searchable and readable right inside the app.

---

## English

**Canifol** is a free, cross-platform repair workbench: component calculators, datasheet search, pinouts, an SMD code database, BoardView, a firmware/dump editor, a schematic sketch pad, a virtual breadboard and a 10+ GB knowledge base. It works offline after the first launch.

### What's inside

| | |
| --- | --- |
| **Calculators** | Resistors (SMD, color code, Ohm's law, divider with live schematic, LED resistor), capacitors (marking, Xc, ESR incl. 400/450 V), inductors, BMS, transistors. |
| **Datasheets** | DigiKey, LCSC, Farnell and TME search, offline PDF cache, built-in viewer. |
| **Pinouts** | Connectors, imported and Soviet ICs, dev boards, and **Lamps** — 22 indicator + 28 amplifier tubes with custom SVG schemes. |
| **BoardView** | FZ, CAE, PCB, TVW, BRD, KiCad, EAGLE, EasyEDA, IPC-D-356 and more; layers, nets, components, ratsnest. |
| **Firmware / Dumps** | SPI/NAND/eMMC/BIOS/ME/SPD analysis, hex editing, regions, diff, backup + `CONFIRM`, ME wizard, external tools, lossless BIN/HEX/S-record/UF2 converter. |
| **Bench Mode** | Virtual PSU, UT33A+ multimeter, wires, drag-and-drop parts and 150+ behavioral ICs; live Inspector and resistor bands. |
| **Sketch & Knowledge Base** | Draw schematics, load a board photo, export PNG. Browse 6,000+ schematics and BoardViews, download for offline use. |

### New in 1.8.2

- **Voltage divider schematic** — Vin, R1, Vout, R2, GND with live values and ratio.
- **ESR database expansion** — high-voltage 400/450 V electrolytes: 680 µF 400 V, 1000 µF 400 V, 1500–6800 µF 450 V, plus more low-voltage values.
- **LED resistor calculator** — nearest E24, actual current, power rating and schematic.
- **All-platform releases** — one `v*` tag builds Windows, macOS Universal, Linux and Android packages.

### Install

| Platform | Package |
| --- | --- |
| **Windows** | `Canifol_1.8.2_x64-setup.exe` / `.msi` |
| **macOS** | Universal `.dmg` / `.app` |
| **Linux** | `.deb`, `.rpm`, `.AppImage` (`chmod +x` for AppImage) |
| **Android** | `Canifol v1.8.2.apk` (allow install from unknown sources) |

All files are attached to [Releases](https://github.com/invisiblelevel/canifol/releases). Full version history: [CHANGELOG.md](CHANGELOG.md).

### Build

```bash
git clone https://github.com/invisiblelevel/canifol.git
cd canifol
npm install
npm run tauri dev                    # development
npm run tauri build                  # desktop release
npm run tauri android build -- --apk # Android APK
```

Copy `src-tauri/.env.example` to `src-tauri/.env` to add datasheet API keys. Pushing a `v*` tag runs [build-release.yml](.github/workflows/build-release.yml) and creates a draft release with all platforms.

> **Firmware safety:** every write requires typed `CONFIRM` and creates an automatic SHA-256 backup. You can damage a device with a wrong image — always verify size and checksum before flashing.

---

## Русский

**Canifol** — бесплатная кроссплатформенная мастерская ремонтника: калькуляторы компонентов, поиск даташитов, распиновки, база SMD-кодов, BoardView, редактор прошивок и дампов, набросок схем, виртуальная макетная плата и база знаний на 10+ ГБ. После первого запуска работает офлайн.

### Что внутри

| | |
| --- | --- |
| **Калькуляторы** | Резисторы (SMD, цветовая маркировка, закон Ома, делитель с живой схемой, LED-резистор), конденсаторы (маркировка, Xc, ESR включая 400/450 В), катушки, BMS, транзисторы. |
| **Даташиты** | Поиск через DigiKey, LCSC, Farnell и TME, офлайн-кэш PDF, встроенный просмотрщик. |
| **Распиновки** | Разъёмы, импортные и советские микросхемы, платы разработчика и **«Лампы»** — 22 индикаторные + 28 усилительных со своими SVG-схемами. |
| **BoardView** | FZ, CAE, PCB, TVW, BRD, KiCad, EAGLE, EasyEDA, IPC-D-356 и другие; слои, цепи, компоненты, ratsnest. |
| **Прошивки / Дампы** | Анализ SPI/NAND/eMMC/BIOS/ME/SPD, hex-правка, регионы, diff, бэкап + `CONFIRM`, мастер ME, внешние утилиты, lossless-конвертер BIN/HEX/S-record/UF2. |
| **Макетный режим** | Виртуальный БП, мультиметр UT33A+, провода, детали и 150+ поведенческих микросхем; живой Inspector и цветные кольца резисторов. |
| **Набросок и База знаний** | Рисование схем, фото платы как фон, экспорт PNG. 6 000+ схем и BoardView, скачивание базы для офлайна. |

### Новое в 1.8.2

- **Схема делителя напряжения** — Vin, R1, Vout, R2, GND с живыми значениями и коэффициентом.
- **Расширение базы ESR** — высоковольтные электролиты 400/450 В: 680 мкФ 400 В, 1000 мкФ 400 В, 1500–6800 мкФ 450 В, плюс больше низковольтных номиналов.
- **Калькулятор LED-резистора** — ближайший E24, фактический ток, мощность и схема.
- **Релиз для всех платформ** — один тег `v*` собирает Windows, macOS Universal, Linux и Android.

### Установка

| Платформа | Пакет |
| --- | --- |
| **Windows** | `Canifol_1.8.2_x64-setup.exe` / `.msi` |
| **macOS** | Universal `.dmg` / `.app` |
| **Linux** | `.deb`, `.rpm`, `.AppImage` (для AppImage: `chmod +x`) |
| **Android** | `Canifol v1.8.2.apk` (разрешить установку из неизвестных источников) |

Все файлы — в [Releases](https://github.com/invisiblelevel/canifol/releases). Полная история версий: [CHANGELOG.md](CHANGELOG.md).

### Сборка

```bash
git clone https://github.com/invisiblelevel/canifol.git
cd canifol
npm install
npm run tauri dev                    # разработка
npm run tauri build                  # релиз для десктопа
npm run tauri android build -- --apk # APK Android
```

Для API даташитов скопируй `src-tauri/.env.example` в `src-tauri/.env`. Пуш тега `v*` запускает [build-release.yml](.github/workflows/build-release.yml) и создаёт draft-релиз со всеми платформами.

> **Безопасность прошивок:** каждая запись требует ввести `CONFIRM` и автоматически создаёт бэкап с SHA-256. Неверный образ может вывести устройство из строя — проверяй размер и контрольную сумму перед прошивкой.

---

## 中文

**Canifol** 是一款免费、跨平台的电子维修工作台：元器件计算器、数据表搜索、引脚图、SMD 代码数据库、BoardView、固件/转储编辑器、原理图草图板、虚拟面包板和 10+ GB 知识库。首次启动后可完全离线使用。

### 功能一览

| | |
| --- | --- |
| **计算器** | 电阻（SMD、色环、欧姆定律、带实时原理图的分压器、LED 电阻）、电容（标记、Xc、包括 400/450 V 的 ESR）、电感、BMS、晶体管。 |
| **数据表** | DigiKey、LCSC、Farnell、TME 搜索，离线 PDF 缓存，内置阅读器。 |
| **引脚图** | 连接器、进口和苏联 IC、开发板，以及 **电子管**——22 个指示管 + 28 个放大管，配有自定义 SVG 示意图。 |
| **BoardView** | FZ、CAE、PCB、TVW、BRD、KiCad、EAGLE、EasyEDA、IPC-D-356 等；图层、网络、元器件、飞线。 |
| **固件 / 转储** | SPI/NAND/eMMC/BIOS/ME/SPD 分析、Hex 编辑、区域、diff、备份 + `CONFIRM`、ME 向导、外部工具、无损 BIN/HEX/S-record/UF2 转换器。 |
| **实验电路板** | 虚拟电源、UT33A+ 万用表、导线、可拖放元件和 150+ 行为级 IC；实时 Inspector 和电阻色环。 |
| **草图板与知识库** | 绘制原理图、加载电路板照片、导出 PNG。浏览 6,000+ 原理图和 BoardView，可下载离线使用。 |

### 1.8.2 新功能

- **分压器原理图** — Vin、R1、Vout、R2、GND，实时显示数值和分压比。
- **扩展 ESR 数据库** — 新增 400/450 V 高压电解电容：680 µF 400 V、1000 µF 400 V、1500–6800 µF 450 V，以及更多低压规格。
- **LED 电阻计算器** — 最近 E24、实际电流、功率和原理图。
- **全平台发布** — 推送一个 `v*` 标签即可构建 Windows、macOS Universal、Linux 和 Android 安装包。

### 安装

| 平台 | 安装包 |
| --- | --- |
| **Windows** | `Canifol_1.8.2_x64-setup.exe` / `.msi` |
| **macOS** | Universal `.dmg` / `.app` |
| **Linux** | `.deb`、`.rpm`、`.AppImage`（AppImage 需 `chmod +x`） |
| **Android** | `Canifol v1.8.2.apk`（允许安装未知来源应用） |

所有文件见 [Releases](https://github.com/invisiblelevel/canifol/releases)。完整版本历史：[CHANGELOG.md](CHANGELOG.md)。

### 构建

```bash
git clone https://github.com/invisiblelevel/canifol.git
cd canifol
npm install
npm run tauri dev                    # 开发
npm run tauri build                  # 桌面发布
npm run tauri android build -- --apk # Android APK
```

将 `src-tauri/.env.example` 复制为 `src-tauri/.env` 可配置数据表 API 密钥。推送 `v*` 标签会运行 [build-release.yml](.github/workflows/build-release.yml)，生成包含所有平台的 draft release。

> **固件安全：** 每次写入都需要输入 `CONFIRM`，并自动创建带 SHA-256 的备份。错误的镜像可能损坏设备——刷写前务必核对大小和校验和。

---

<p align="center"><sub>Canifol is open source under the MIT license. Full version history: <a href="CHANGELOG.md">CHANGELOG.md</a>.</sub></p>
