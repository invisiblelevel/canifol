//! Optional dump analyzers for Firmware Lab: eMMC EXT_CSD, SPI NAND layout,
//! SPD, SMART text reports, USB/PCI descriptors and Saleae/sigrok logic CSV.
use serde::Serialize;
use std::fs;

#[derive(Serialize, Clone, Debug)]
pub struct AnalysisEntry { pub label: String, pub value: String }
#[derive(Serialize, Clone, Debug)]
pub struct AnalysisTable { pub headers: Vec<String>, pub rows: Vec<Vec<String>> }
#[derive(Serialize, Clone, Debug)]
pub struct DumpAnalysis {
    pub id: String,
    pub title: String,
    pub summary: String,
    pub entries: Vec<AnalysisEntry>,
    pub table: Option<AnalysisTable>,
    pub warnings: Vec<String>,
}
impl DumpAnalysis {
    fn new(id: &str, title: &str, summary: &str) -> Self {
        Self { id: id.into(), title: title.into(), summary: summary.into(), entries: vec![], table: None, warnings: vec![] }
    }
    fn e(mut self, label: &str, value: impl Into<String>) -> Self {
        self.entries.push(AnalysisEntry { label: label.into(), value: value.into() }); self
    }
}

#[derive(Serialize, Clone, Debug)]
pub struct FlashChipInfo {
    pub id: String,
    pub vendor: String,
    pub model: String,
    pub kind: String,
    pub capacity_bytes: u64,
    pub page_size: u32,
    pub oob_size: u32,
    pub erase_block_bytes: u64,
    pub total_blocks: u64,
}

struct Chip { id: &'static [u8], vendor: &'static str, model: &'static str, kind: &'static str, bytes: u64, page: u32, oob: u32, ppb: u32 }

const CHIPS: &[Chip] = &[
    Chip { id: &[0xEF,0x40,0x14], vendor:"Winbond", model:"W25Q80DV", kind:"SPI NOR", bytes:1<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0xEF,0x40,0x15], vendor:"Winbond", model:"W25Q16JV", kind:"SPI NOR", bytes:2<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0xEF,0x40,0x16], vendor:"Winbond", model:"W25Q32JV", kind:"SPI NOR", bytes:4<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0xEF,0x40,0x17], vendor:"Winbond", model:"W25Q64JV", kind:"SPI NOR", bytes:8<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0xEF,0x40,0x18], vendor:"Winbond", model:"W25Q128JV", kind:"SPI NOR", bytes:16<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0xEF,0x40,0x19], vendor:"Winbond", model:"W25Q256JV", kind:"SPI NOR", bytes:32<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0xEF,0x40,0x20], vendor:"Winbond", model:"W25Q512JV", kind:"SPI NOR", bytes:64<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0xC8,0x40,0x15], vendor:"GigaDevice", model:"GD25Q16C", kind:"SPI NOR", bytes:2<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0xC8,0x40,0x16], vendor:"GigaDevice", model:"GD25Q32C", kind:"SPI NOR", bytes:4<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0xC8,0x40,0x17], vendor:"GigaDevice", model:"GD25Q64C", kind:"SPI NOR", bytes:8<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0xC8,0x40,0x18], vendor:"GigaDevice", model:"GD25Q128C", kind:"SPI NOR", bytes:16<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0xC2,0x20,0x15], vendor:"Macronix", model:"MX25L1606E", kind:"SPI NOR", bytes:2<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0xC2,0x20,0x16], vendor:"Macronix", model:"MX25L3206E", kind:"SPI NOR", bytes:4<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0xC2,0x20,0x17], vendor:"Macronix", model:"MX25L6406E", kind:"SPI NOR", bytes:8<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0xC2,0x20,0x18], vendor:"Macronix", model:"MX25L12835F", kind:"SPI NOR", bytes:16<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0x20,0xBA,0x18], vendor:"Micron", model:"MT25QL128ABA", kind:"SPI NOR", bytes:16<<20, page:256, oob:0, ppb:0 },
    Chip { id: &[0x1F,0x84,0x01], vendor:"Microchip/Atmel", model:"AT25SF041", kind:"SPI NOR", bytes:512<<10, page:256, oob:0, ppb:0 },
    Chip { id: &[0xEF,0xAA,0x21], vendor:"Winbond", model:"W25N01GV", kind:"SPI NAND", bytes:128<<20, page:2048, oob:64, ppb:64 },
    Chip { id: &[0xEF,0xAA,0x22], vendor:"Winbond", model:"W25N02KV", kind:"SPI NAND", bytes:256<<20, page:2048, oob:64, ppb:64 },
    Chip { id: &[0x2C,0x24,0x03], vendor:"Micron", model:"MT29F2G01ABAGD", kind:"SPI NAND", bytes:256<<20, page:2048, oob:64, ppb:64 },
    Chip { id: &[0xAD,0x26,0x01], vendor:"SK Hynix", model:"H27Q1G8T2B", kind:"SPI NAND", bytes:128<<20, page:2048, oob:64, ppb:64 },
];

fn read_cap(path: &str, max: usize) -> Result<(Vec<u8>, u64), String> {
    let meta = fs::metadata(path).map_err(|e| format!("Не удалось открыть файл: {}", e))?;
    if meta.len() > 512 * 1024 * 1024 { return Err("Файл больше 512 МБ — анализатор ограничен".into()); }
    let mut f = fs::File::open(path).map_err(|e| e.to_string())?;
    let mut buf = Vec::with_capacity((meta.len() as usize).min(max));
    use std::io::Read;
    f.by_ref().take(max as u64).read_to_end(&mut buf).map_err(|e| e.to_string())?;
    Ok((buf, meta.len()))
}

fn ascii(bytes: &[u8]) -> String {
    bytes.iter().map(|b| if (32..=126).contains(b) { *b as char } else { '.' }).collect::<String>().trim_matches(['.', ' ']).to_string()
}
fn le16(d: &[u8], o: usize) -> u16 { d.get(o..o+2).map(|b| u16::from_le_bytes([b[0], b[1]])).unwrap_or(0) }
fn le32(d: &[u8], o: usize) -> u32 { d.get(o..o+4).map(|b| u32::from_le_bytes([b[0], b[1], b[2], b[3]])).unwrap_or(0) }
fn hex(bytes: &[u8]) -> String { bytes.iter().map(|b| format!("{:02X}", b)).collect::<Vec<_>>().join(" ") }

fn chip_by_id(data: &[u8]) -> Option<&'static Chip> {
    if data.len() < 3 { return None; }
    CHIPS.iter().find(|c| c.id.len() >= 3 && data.starts_with(&c.id[..3]))
}

pub fn lookup_jedec_bytes(data: &[u8]) -> Option<FlashChipInfo> {
    let c = chip_by_id(data)?;
    let block = if c.kind == "SPI NAND" { c.page as u64 * c.ppb as u64 + c.oob as u64 * c.ppb as u64 } else { 65536 };
    Some(FlashChipInfo { id: hex(&c.id), vendor: c.vendor.into(), model: c.model.into(), kind: c.kind.into(), capacity_bytes: c.bytes, page_size: c.page, oob_size: c.oob, erase_block_bytes: block, total_blocks: c.bytes / block })
}

#[tauri::command]
pub fn lookup_jedec_id(id: String) -> Result<FlashChipInfo, String> {
    let clean = id.replace("0x", "").replace("0X", "").replace([' ', ',', ':'], "");
    if clean.len() < 6 || clean.len() > 8 || clean.len() % 2 != 0 { return Err("Введи 3 или 4 байта JEDEC ID, например EF 40 17".into()); }
    let mut bytes = Vec::new();
    for i in (0..clean.len()).step_by(2) {
        bytes.push(u8::from_str_radix(&clean[i..i+2], 16).map_err(|_| "JEDEC ID должен быть в HEX".to_string())?);
    }
    lookup_jedec_bytes(&bytes).ok_or_else(|| "Чип с таким JEDEC ID не найден в базе".into())
}

fn analyze_emmc(data: &[u8], size: u64) -> Option<DumpAnalysis> {
    if !(data.len() == 512 || data.len() == 4096 || size == 512) { return None; }
    if data.len() < 512 { return None; }
    let rev = data[192];
    let power = data[187];
    let sec_count = le32(data, 212) as u64;
    let serial = le32(data, 144);
    let card_type = data[196];
    let pre_eol = data[267];
    let life_a = data[268];
    let life_b = data[269];
    let boot_mult = data[226];
    let rpmb_mult = data[168];
    let plausible = sec_count > 0 && sec_count <= 0x0400_0000 || (rev > 0 && rev <= 10);
    if !plausible { return None; }
    let life = |v: u8| match v { 0 => "не задано", 1..=10 => { let names = ["0–10%","10–20%","20–30%","30–40%","40–50%","50–60%","60–70%","70–80%","80–90%","90–100%"]; names.get((v-1) as usize).copied().unwrap_or(">100%") }, 11 => ">100% (ресурс исчерпан)", _ => "неизвестно" };
    let eol = match pre_eol { 1 => "Normal", 2 => "Warning (скоро износ)", 3 => "Urgent (замени носитель)", _ => "не задано" };
    let mut a = DumpAnalysis::new("emmc", "eMMC / UFS health", "EXT_CSD raw 512-byte dump")
        .e("EXT_CSD revision", format!("{:.1}", (rev as f32)/10.0))
        .e("Capacity (SEC_COUNT)", format!("{} sectors · {:.1} GiB", sec_count, (sec_count*512) as f64/1073741824.0))
        .e("Serial number", format!("0x{:08X}", serial))
        .e("Device type", format!("0x{:02X}", card_type))
        .e("Power class", format!("0x{:02X}", power))
        .e("Pre-EOL info", format!("{} (0x{:02X})", eol, pre_eol))
        .e("Life time est. type A", life(life_a))
        .e("Life time est. type B", life(life_b))
        .e("Boot partition multiplier", format!("{} ({} KiB)", boot_mult, boot_mult as u64*128))
        .e("RPMB partition multiplier", format!("{} ({} KiB)", rpmb_mult, rpmb_mult as u64*128));
    if life_a >= 8 || life_b >= 8 || pre_eol >= 2 { a.warnings.push("Высокий износ eMMC — проверь ресурс NAND и делай резервную копию.".into()); }
    if data.len() == 4096 { a.warnings.push("Обнаружен 4K-дамп; поля EXT_CSD разобраны из первых 512 байт.".into()); }
    Some(a)
}

fn analyze_emmc_id(data: &[u8]) -> Option<DumpAnalysis> {
    if data.len() != 16 { return None; }
    let mid = match data[0] { 0x15=>"Samsung", 0x45=>"SanDisk", 0x90=>"SK Hynix", 0x11=>"Toshiba/Kioxia", 0x2C=>"Micron", 0x13=>"Micron", 0x70=>"Kingston", _=>"Unknown" };
    let pnm = ascii(&data[2..8]);
    let readable = data[2..8].iter().filter(|b| (0x20..=0x7E).contains(*b)).count() >= 4;
    if readable && data[0] != 0 {
        let mut a = DumpAnalysis::new("emmc_cid", "eMMC CID", "16-byte CID register")
            .e("Manufacturer", format!("{} (0x{:02X})", mid, data[0]))
            .e("OEM / application ID", format!("0x{:02X}", data[1]))
            .e("Product name", pnm).e("Product revision", format!("{}.{}", data[8] >> 4, data[8] & 0x0F))
            .e("Serial number", format!("0x{:08X}", le32(data, 9)))
            .e("Manufacturing date (raw)", format!("0x{:02X}{:02X}", data[13], data[14]))
            .e("CRC7", format!("0x{:02X}", data[15] >> 1));
        a.warnings.push("Поля MDT/CRC показаны как есть; проверь дату по маркировке чипа, если дата выглядит странно.".into());
        return Some(a);
    }
    let structure = data[0] >> 6;
    let read_bl_len = (data[5] & 0x0F) as u32;
    let c_size = (((data[6] & 0x03) as u32) << 10) | ((data[7] as u32) << 2) | ((data[8] as u32) >> 6);
    let cap = if structure == 1 { (c_size as u64 + 1) * 512 * 1024 } else if structure == 0 { (c_size as u64 + 1) * (1u64 << (read_bl_len + 2)) } else { 0 };
    let mut a = DumpAnalysis::new("emmc_csd", "eMMC CSD", "16-byte CSD register")
        .e("CSD structure", structure.to_string()).e("TAAC / NSAC", format!("0x{:02X} / 0x{:02X}", data[1], data[2]))
        .e("TRAN_SPEED", format!("0x{:02X}", data[3])).e("CCC", format!("0x{:04X}", le16(data, 4)))
        .e("READ_BL_LEN", format!("{} ({} B)", read_bl_len, 1u64 << read_bl_len.min(20)))
        .e("C_SIZE", c_size.to_string())
        .e("Capacity estimate", if cap > 0 { format!("{:.1} MiB", cap as f64/1048576.0) } else { "определяется через EXT_CSD".into() });
    a.warnings.push("CSD-регистр частично декодирован; для точной ёмкости и health используй EXT_CSD.".into());
    Some(a)
}

fn analyze_spd(data: &[u8]) -> Option<DumpAnalysis> {
    if data.len() < 256 { return None; }
    let typ = data[2];
    let mem = match typ { 0x0B => "DDR3", 0x0C => "DDR4", 0x12 => "DDR5", _ => return None };
    let module = match data[3] { 1 => "RDIMM", 2 => "UDIMM", 3 => "SODIMM", 4 => "LRDIMM", 5 => "Mini-DIMM", _ => "unknown" };
    let mut a = DumpAnalysis::new("spd", &format!("{} SPD", mem), &format!("{} bytes · module {}", data.len(), module));
    a = a.e("Memory type", mem).e("SPD bytes", data.len().to_string()).e("Module type", module).e("SPD revision", format!("{}.{}", data[1] >> 4, data[1] & 0x0F));
    if typ == 0x0C {
        let dens = match data[4] & 0x0F { 0=>"256Mb",1=>"512Mb",2=>"1Gb",3=>"2Gb",4=>"4Gb",5=>"8Gb",6=>"16Gb",7=>"32Gb",_=>"unknown" };
        let tck = data[18] as f64 * 0.125;
        let speed = if tck > 0.0 { 2000.0 / tck } else { 0.0 };
        let part = ascii(&data[329..349]);
        let mod_maker = format!("0x{:02X}{:02X}", data[320], data[321]);
        let dram_maker = format!("0x{:02X}{:02X}", data[350], data[351]);
        a = a.e("SDRAM density", dens).e("Speed (tCKAVGmin)", if speed > 0.0 { format!("≈ {:.0} MT/s (tCK {:.3} ns)", speed, tck) } else { "—".into() })
         .e("Module manufacturer ID", mod_maker).e("DRAM manufacturer ID", dram_maker).e("Part number", part).e("Serial", format!("0x{:08X}", le32(data, 325)));
        if data[323] > 0 { a = a.e("Manufacturing date", format!("20{:02X}-W{:02X}", data[324], data[323])); }
    } else if typ == 0x12 {
        let dens = data.get(4).map(|v| match v & 0x1F { 0=>"unknown", x if x > 0 => "encoded DDR5 density", _=>"unknown" }).unwrap_or("unknown");
        let tck = data.get(20).copied().unwrap_or(0) as f64 * 0.125;
        let speed = if tck > 0.0 { 2000.0 / tck } else { 0.0 };
        a = a.e("SDRAM density", dens).e("Speed (tCKAVGmin)", if speed > 0.0 { format!("≈ {:.0} MT/s (tCK {:.3} ns)", speed, tck) } else { "— извлечь не удалось".into() })
         .e("DDR5 SPD", "Базовое декодирование; часть полей DDR5 зависит от JEDEC-ревизии");
        a.warnings.push("DDR5 SPD имеет ревизионно-зависимую карту полей — проверь тайминги в SPD Tab/Thaiphoon для точного разбора.".into());
    } else {
        let dens = match data[4] & 0x0F { 0=>"256Mb",1=>"512Mb",2=>"1Gb",3=>"2Gb",4=>"4Gb",5=>"8Gb",_=>"unknown" };
        let tck = data[12] as f64 * 0.125;
        let speed = if tck > 0.0 { 2000.0 / tck } else { 0.0 };
        a = a.e("SDRAM density", dens).e("Speed (tCKmin)", if speed > 0.0 { format!("≈ {:.0} MT/s", speed) } else { "—".into() }).e("Part number", ascii(&data[73..91]));
    }
    Some(a)
}

fn analyze_nand(data: &[u8], size: u64) -> Option<DumpAnalysis> {
    let chip = chip_by_id(data)?;
    if chip.kind != "SPI NAND" { return None; }
    let info = lookup_jedec_bytes(data)?;
    let block_data = chip.page as u64 * chip.ppb as u64;
    let block_total = block_data + chip.oob as u64 * chip.ppb as u64;
    let mut bad = 0u64;
    let mut erased = 0u64;
    let mut has_oob = false;
    if block_total > 0 && size >= block_total && size % block_total == 0 {
        has_oob = true;
        for b in (0..(data.len() as u64)).step_by(block_total as usize) {
            let p = (b + block_data) as usize;
            if p < data.len() {
                if data[p] != 0xFF { bad += 1; }
            }
        }
    } else if block_data > 0 && size >= block_data && size % block_data == 0 {
        if data.len() as u64 >= block_data {
            for b in (0..(data.len() as u64)).step_by(block_data as usize) {
                if let Some(sl) = data.get(b as usize..(b+block_data) as usize) { if sl.iter().all(|x| *x == 0xFF) { erased += 1; } }
            }
        }
    }
    let mut a = DumpAnalysis::new("nand", "SPI NAND dump analyzer", &format!("{} · {} · {:.0} MiB", chip.vendor, chip.model, size as f64/1048576.0))
        .e("JEDEC ID", info.id).e("Chip", format!("{} {}", chip.vendor, chip.model)).e("Capacity", format!("{} MiB", chip.bytes>>20))
        .e("Page size / OOB", format!("{} + {} bytes", chip.page, chip.oob)).e("Pages per block", chip.ppb.to_string())
        .e("Erase block", format!("{} bytes ({:.0} KiB)", info.erase_block_bytes, info.erase_block_bytes as f64/1024.0))
        .e("Blocks in dump", (size / info.erase_block_bytes.max(1)).to_string());
    if has_oob { a = a.e("Bad blocks (OOB marker)", format!("{} (маркер spare[0] != 0xFF)", bad)); }
    else { a = a.e("Bad blocks", "OOB отсутствует — точный подсчёт невозможен".to_string()).e("Erased blocks", erased.to_string()); a.warnings.push("Дамп без OOB/spare: bad-block маркеры недоступны. Проверяй bad blocks через контроллер/NAND utility.".into()); }
    Some(a)
}

fn analyze_usb(data: &[u8]) -> Option<DumpAnalysis> {
    if data.len() < 18 || data[0] != 18 || data[1] != 1 { return None; }
    let d = &data[..18];
    let cls = |c: u8| match c { 0=>"Defined at interface level",1=>"Audio",2=>"CDC Communications",3=>"HID",7=>"Printer",8=>"Mass Storage",9=>"Hub",0x0A=>"CDC Data",0x0B=>"Smart Card",0x0D=>"Content Security",0x0E=>"Video",0xE0=>"Wireless Controller",0xEF=>"Miscellaneous / IAD",0xFE=>"Application Specific",0xFF=>"Vendor Specific",_=>"Unknown" };
    let mut a = DumpAnalysis::new("usb", "USB descriptor", &format!("Device {:04X}:{:04X}", le16(d,8), le16(d,10)))
        .e("VID:PID", format!("{:04X}:{:04X}", le16(d,8), le16(d,10)))
        .e("USB version", format!("{}.{}", d[3] >> 4, d[3] & 0x0F)).e("Device class", format!("{} (0x{:02X})", cls(d[4]), d[4]))
        .e("Subclass / protocol", format!("0x{:02X} / 0x{:02X}", d[5], d[6])).e("Max packet size (EP0)", (le16(d,7)).to_string())
        .e("Device release", format!("{}.{}", d[13] >> 4, d[13] & 0x0F)).e("Configurations", d[17].to_string());
    let mut i = 0usize; let mut strings = Vec::new(); let mut interfaces = 0usize; let mut endpoints = 0usize;
    while i + 2 <= data.len() { let len = data[i] as usize; if len < 2 || i + len > data.len() { break; } let typ = data[i+1]; if typ == 3 && len > 2 { strings.push(String::from_utf16_lossy(&data[i+2..i+len].chunks_exact(2).map(|c| u16::from_le_bytes([c[0],c[1]])).collect::<Vec<_>>())); } if typ == 4 { interfaces += 1; } if typ == 5 { endpoints += 1; } i += len; }
    if interfaces > 0 { a = a.e("Interfaces", interfaces.to_string()); }
    if endpoints > 0 { a = a.e("Endpoints", endpoints.to_string()); }
    if !strings.is_empty() { a = a.e("Strings", strings.into_iter().filter(|s| !s.is_empty()).collect::<Vec<_>>().join(" · ")); }
    a.table = Some(AnalysisTable { headers: vec!["Offset".into(),"Length".into(),"Type".into()], rows: descriptor_rows(data) });
    Some(a)
}
fn descriptor_rows(data: &[u8]) -> Vec<Vec<String>> {
    let names = |t: u8| match t { 1=>"DEVICE",2=>"CONFIG",3=>"STRING",4=>"INTERFACE",5=>"ENDPOINT",_=>"OTHER" };
    let mut rows=Vec::new(); let mut i=0; while i+2<=data.len() { let len=data[i] as usize; if len<2 || i+len>data.len(){break;} rows.push(vec![format!("0x{:02X}",i),len.to_string(),format!("{} (0x{:02X})",names(data[i+1]),data[i+1])]); i+=len; } rows
}

fn analyze_pci(data: &[u8]) -> Option<DumpAnalysis> {
    if !(data.len() == 256 || data.len() == 4096) || data.len() < 64 { return None; }
    let vendor = le16(data,0); let device = le16(data,2); let class_rev = le32(data,8);
    if vendor == 0 || vendor == 0xFFFF { return None; }
    let class_name = match (class_rev >> 24) as u8 { 0=>"Unclassified",1=>"Mass Storage",2=>"Network",3=>"Display",4=>"Multimedia",5=>"Memory",6=>"Bridge",0x0C=>"Serial Bus",0x0D=>"Wireless",0x0E=>"Intelligent I/O",0x0F=>"Satellite",0x10=>"Encryption",0x11=>"Signal Processing",0x12=>"Processing Accelerator",0x13=>"Non-Essential Instrumentation",0x40=>"Coprocessor",_=>"Unknown" };
    let mut a = DumpAnalysis::new("pci", "PCI configuration space", &format!("{:04X}:{:04X} · class {:06X}", vendor, device, class_rev >> 8))
        .e("Vendor:Device", format!("{:04X}:{:04X}", vendor, device)).e("Class", format!("{} ({:02X})", class_name, class_rev >> 24))
        .e("Revision / ProgIF", format!("{:02X} / {:02X}", class_rev & 0xFF, (class_rev >> 8) & 0xFF))
        .e("Header type", format!("0x{:02X}", data[14] & 0x7F)).e("Subsystem", format!("{:04X}:{:04X}", le16(data,44), le16(data,46)))
        .e("Interrupt line / pin", format!("{} / {}", data[60], data[61]));
    for i in 0..6 { let bar = le32(data, 16+i*4); if bar != 0 { let kind = if bar & 1 == 1 { format!("I/O 0x{:X}", bar & !3) } else { format!("MMIO 0x{:08X} ({:?})", bar & !0xF, if bar & 0x6 == 0x4 { "64-bit" } else { "32-bit" }) }; a = a.e(&format!("BAR{}", i), kind); } }
    Some(a)
}

fn smart_entries(text: &str) -> Option<DumpAnalysis> {
    let lower = text.to_lowercase();
    if !(lower.contains("smart") || lower.contains("nvme") || lower.contains("percentage used")) { return None; }
    let mut a = DumpAnalysis::new("smart", "SATA / NVMe SMART report", "Text smartctl / nvme-cli report");
    let mut rows = Vec::new();
    for line in text.lines() {
        let l = line.trim();
        let key = ["Critical Warning","Temperature","Available Spare","Available Spare Threshold","Percentage Used","Data Units Read","Data Units Written","Host Read Commands","Host Write Commands","Controller Busy Time","Power Cycles","Power On Hours","Unsafe Shutdowns","Media and Data Integrity Errors","Error Information Log Entries","SMART overall-health self-assessment test result"];
        if let Some(k) = key.iter().find(|k| l.to_lowercase().starts_with(&k.to_lowercase())) { if let Some((_,v)) = l.split_once(':') { a.entries.push(AnalysisEntry { label: k.to_string(), value: v.trim().to_string() }); } }
        let parts: Vec<&str> = l.split_whitespace().collect();
        if parts.len() >= 10 && parts[0].parse::<u32>().is_ok() && parts[0].len() <= 3 { let id=parts[0]; let name=parts[1]; let raw=parts.last().copied().unwrap_or(""); rows.push(vec![id.into(),name.into(),raw.into()]); }
    }
    if !rows.is_empty() { a.table = Some(AnalysisTable { headers: vec!["ID".into(),"Attribute".into(),"Raw value".into()], rows }); }
    if a.entries.is_empty() && a.table.is_none() { return None; }
    if lower.contains("failed") || lower.contains("critical warning: 0x0") && false { a.warnings.push("SMART сообщает об ошибке — сделай резервную копию.".into()); }
    Some(a)
}

fn text_logic(text: &str) -> Option<DumpAnalysis> {
    let head = text.lines().take(8).collect::<Vec<_>>().join(" ").to_lowercase();
    if !(head.contains("scl") || head.contains("sda") || head.contains("sck") || head.contains("mosi") || head.contains("miso") || head.contains("rx")) { return None; }
    if !(head.contains(',') || head.contains(';') || head.contains('\t')) { return None; }
    decode_logic_text(text, "auto", 115200).ok()
}

fn parse_num(s: &str) -> Option<f64> {
    let t: String = s.trim().chars().filter(|c| c.is_ascii_digit() || *c == '.' || *c == '-' || *c == 'e' || *c == 'E' || *c == '+').collect();
    t.parse::<f64>().ok()
}
fn logical(v: &str) -> bool { matches!(v.trim().to_lowercase().as_str(), "1" | "true" | "high") || parse_num(v).map(|n| n > 0.5).unwrap_or(false) }

/// Minimal logic analyser for common Saleae/sigrok CSV exports.
pub fn decode_logic_text(text: &str, protocol: &str, baud: u32) -> Result<DumpAnalysis, String> {
    let mut rows: Vec<Vec<String>> = Vec::new();
    for line in text.lines() {
        let sep = if line.contains(';') { ';' } else if line.contains('\t') { '\t' } else { ',' };
        let cols: Vec<String> = line.split(sep).map(|s| s.trim().trim_matches('"').to_string()).collect();
        if cols.len() >= 2 { rows.push(cols); }
    }
    if rows.is_empty() { return Err("CSV пуст".into()); }
    let header_idx = rows.iter().take(12).position(|r| { let j=r.join(" ").to_lowercase(); j.contains("scl")||j.contains("sda")||j.contains("sck")||j.contains("mosi")||j.contains("miso")||j.contains("rx")||j.contains("tx") }).ok_or("Не найдены колонки SCL/SDA/SCK/MOSI/MISO/RX/TX")?;
    let header = rows[header_idx].clone();
    let find = |names: &[&str]| header.iter().position(|h| { let l=h.to_lowercase(); names.iter().any(|n| l.contains(n)) });
    let time_i = find(&["time"]); let scl_i=find(&["scl","sck","clk"]); let sda_i=find(&["sda"]); let mosi_i=find(&["mosi","mo"]); let miso_i=find(&["miso","mi"]); let rx_i=find(&["rx","uart"]); let tx_i=find(&["tx"]);
    let data = &rows[header_idx+1..];
    let proto = if protocol != "auto" { protocol.to_string() } else if scl_i.is_some() && sda_i.is_some() { "i2c".into() } else if scl_i.is_some() && (mosi_i.is_some() || miso_i.is_some()) { "spi".into() } else if rx_i.is_some() || tx_i.is_some() { "uart".into() } else { return Err("Не удалось определить протокол по колонкам".into()); };
    let mut a = DumpAnalysis::new("logic", "Logic analyzer decode", &format!("{} · {} samples · {} columns", proto.to_uppercase(), data.len(), header.len()));
    a = a.e("Protocol", proto.to_uppercase()).e("Columns", header.join(" | ")).e("Rows", data.len().to_string());
    let mut table_rows = Vec::new();
    if proto == "i2c" {
        let (scl,sda)=(scl_i.ok_or("Нет SCL")?,sda_i.ok_or("Нет SDA")?);
        let mut prev_scl=logical(&data[0][scl]); let mut prev_sda=logical(&data[0][sda]); let mut in_frame=false; let mut byte_bits=0u8; let mut nbits=0; let mut events=Vec::<String>::new();
        for r in data.iter().skip(1) {
            if r.len()<=scl.max(sda) { continue; }
            let sc=logical(&r[scl]); let sd=logical(&r[sda]);
            if sc && !prev_scl && in_frame { byte_bits=(byte_bits<<1)|(sd as u8); nbits+=1; if nbits==8 { events.push(format!("0x{:02X}",byte_bits)); byte_bits=0;nbits=0;} }
            if sc && !prev_scl && !in_frame { if prev_sda && !sd { in_frame=true; events.push("START".into()); } }
            if sc && !prev_scl && in_frame && !sd && prev_scl { let _=sd; }
            if sc && !prev_scl && prev_sda && !sd && events.last().map(|s|s!="START").unwrap_or(false) { events.push("START".into()); in_frame=true; nbits=0; }
            if sc && !prev_scl && !prev_sda && sd && in_frame { events.push("STOP".into()); in_frame=false; nbits=0; }
            prev_scl=sc; prev_sda=sd;
        }
        for (i,e) in events.iter().enumerate() { table_rows.push(vec![i.to_string(), e.clone()]); }
        if events.is_empty() { a.warnings.push("I2C: переходов не найдено — проверь, что CSV содержит изменения SCL/SDA.".into()); }
    } else if proto == "spi" {
        let sck=scl_i.ok_or("Нет SCK")?; let mosi=mosi_i.ok_or("Нет MOSI")?;
        let mut prev=logical(&data[0][sck]); let mut byte=0u8; let mut n=0; let mut idx=0;
        for r in data.iter().skip(1) { if r.len()<=sck.max(mosi) {continue;} let sc=logical(&r[sck]); if sc && !prev { byte=(byte<<1)|(logical(&r[mosi]) as u8); n+=1; if n==8 { table_rows.push(vec![idx.to_string(),format!("MOSI 0x{:02X}",byte)]); idx+=1;byte=0;n=0; } } prev=sc; }
        if let Some(miso)=miso_i { let mut prev=logical(&data[0][sck]); let mut byte=0u8; let mut n=0; let mut idx=0; for r in data.iter().skip(1){ if r.len()<=sck.max(miso){continue;} let sc=logical(&r[sck]); if sc&&!prev { byte=(byte<<1)|(logical(&r[miso]) as u8); n+=1; if n==8 { table_rows.push(vec![idx.to_string(),format!("MISO 0x{:02X}",byte)]);idx+=1;byte=0;n=0;} } prev=sc; } }
        if table_rows.is_empty() { a.warnings.push("SPI: не найдено байтов — проверь SCK/MOSI и полярность.".into()); }
    } else if proto == "uart" {
        let rx=rx_i.ok_or("Нет RX")?; let ti=time_i.ok_or("Для UART нужна колонка time")?;
        let bit = 1.0/(baud.max(1) as f64); let mut prev=logical(&data[0][rx]);
        let rows_t: Vec<(f64,bool)> = data.iter().filter_map(|r| r.get(ti).and_then(|t| parse_num(t)).map(|t| (t, r.get(rx).map(|v| logical(v)).unwrap_or(false)))).collect();
        let mut i=0; while i<rows_t.len() { if !rows_t[i].1 && prev { let t0=rows_t[i].0; let mut v=0u8; let mut ok=true; for b in 0..8 { let tt=t0+bit*(1.5+b as f64); let sample=rows_t.iter().find(|(t,_)| *t>=tt).map(|(_,x)|*x); if let Some(bitv)=sample { if bitv {v|=1<<b;} } else { ok=false; } } if ok { table_rows.push(vec![format!("{:.6}",t0),format!("RX 0x{:02X} ('{}')",v, if v>=32&&v<127 {v as char} else {'.'})]); } } prev=rows_t[i].1; i+=1; }
        if table_rows.is_empty(){a.warnings.push(format!("UART: байты не найдены при baud {}. Проверь скорость и колонку RX.",baud));}
    } else { return Err(format!("Неизвестный протокол: {}", protocol)); }
    a.table = Some(AnalysisTable { headers: vec!["#".into(),"Decoded".into()], rows: table_rows.into_iter().enumerate().map(|(i,mut r)| { r.insert(0,i.to_string()); r }).collect() });
    Ok(a)
}

#[tauri::command]
pub async fn analyze_firmware_dump(path: String) -> Result<Vec<DumpAnalysis>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (data, size) = read_cap(&path, 256*1024*1024)?;
        let mut out = Vec::new();
        if let Ok(text) = std::str::from_utf8(&data) {
            if let Some(a) = smart_entries(text) { out.push(a); }
            if let Some(a) = text_logic(text) { out.push(a); }
            if text.to_lowercase().contains("ufs") && (text.to_lowercase().contains("health") || text.to_lowercase().contains("life")) {
                let mut a = DumpAnalysis::new("ufs", "UFS health report", "Text health report");
                for line in text.lines() { let l=line.trim(); for k in ["Pre-EOL","Life Time","Health","Temperature","Wear","Error","Serial","Model"] { if l.to_lowercase().contains(&k.to_lowercase()) && l.contains(':') { let (x,y)=l.split_once(':').unwrap_or((l,"")); a.entries.push(AnalysisEntry{label:x.trim().to_string(),value:y.trim().to_string()}); } } }
                if !a.entries.is_empty() { out.push(a); }
            }
        } else {
            if let Some(a) = analyze_spd(&data) { out.push(a); }
            if let Some(a) = analyze_emmc(&data, size) { out.push(a); }
            if let Some(a) = analyze_emmc_id(&data) { out.push(a); }
            if let Some(a) = analyze_usb(&data) { out.push(a); }
            if let Some(a) = analyze_pci(&data) { out.push(a); }
            if let Some(a) = analyze_nand(&data, size) { out.push(a); }
        }
        if out.is_empty() {
            let mut a = DumpAnalysis::new("unknown", "Автоанализ не распознал формат", "Файл можно анализировать вручную по JEDEC ID или через декодер логического CSV.");
            a = a.e("Размер", format!("{} байт ({:.2} MiB)", size, size as f64/1048576.0)).e("Первые байты", hex(&data[..data.len().min(16)]));
            out.push(a);
        }
        Ok(out)
    }).await.map_err(|e| format!("Analyzer task failed: {}", e))?
}

#[tauri::command]
pub async fn decode_logic_csv(path: String, protocol: String, baud: u32) -> Result<DumpAnalysis, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let meta=fs::metadata(&path).map_err(|e| e.to_string())?;
        if meta.len() > 64*1024*1024 { return Err("CSV больше 64 МБ".into()); }
        let text=fs::read_to_string(&path).map_err(|e| format!("Не удалось прочитать CSV как текст: {}",e))?;
        decode_logic_text(&text,&protocol,baud)
    }).await.map_err(|e| e.to_string())?
}

#[cfg(test)]
mod analysis_tests {
    use super::*;
    #[test]
    fn jedec_lookup_winbond() {
        let c = lookup_jedec_bytes(&[0xEF, 0x40, 0x17]).unwrap();
        assert_eq!(c.model, "W25Q64JV");
        assert_eq!(c.capacity_bytes, 8 << 20);
    }
    #[test]
    fn ddr4_spd_basic() {
        let mut d = vec![0u8; 512];
        d[2] = 0x0C; d[3] = 2; d[4] = 4; d[18] = 8;
        let a = analyze_spd(&d).unwrap();
        assert!(a.entries.iter().any(|e| e.value.contains("2000")));
    }
    #[test]
    fn usb_descriptor_basic() {
        let mut d = [0u8; 18];
        d[0] = 18; d[1] = 1; d[2] = 0x00; d[3] = 0x02; d[7] = 64;
        d[8..10].copy_from_slice(&0x046D_u16.to_le_bytes());
        d[10..12].copy_from_slice(&0xC52B_u16.to_le_bytes());
        d[17] = 1;
        let a = analyze_usb(&d).unwrap();
        assert!(a.entries.iter().any(|e| e.value == "046D:C52B"));
    }
    #[test]
    fn pci_config_basic() {
        let mut d = vec![0u8; 256];
        d[0..2].copy_from_slice(&0x8086_u16.to_le_bytes());
        d[2..4].copy_from_slice(&0x1234_u16.to_le_bytes());
        let a = analyze_pci(&d).unwrap();
        assert!(a.entries.iter().any(|e| e.value == "8086:1234"));
    }
    #[test]
    fn emmc_ext_csd_basic() {
        let mut d = vec![0u8; 512];
        d[192] = 8; d[212..216].copy_from_slice(&0x0010_0000u32.to_le_bytes());
        d[267] = 1; d[268] = 2; d[269] = 3;
        let a = analyze_emmc(&d, 512).unwrap();
        assert_eq!(a.id, "emmc");
    }
    #[test]
    fn smart_text_basic() {
        let a = smart_entries("SMART overall-health self-assessment test result: PASSED\nPercentage Used: 3%\n").unwrap();
        assert!(a.entries.iter().any(|e| e.label.contains("Percentage Used")));
    }
}
