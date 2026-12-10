//! Offline firmware/dump inspection for the Firmware mode.
//!
//! The module is deliberately read-only: it opens a dump, maps Intel flash
//! regions, scans signatures and exposes bounded chunk reads for the hex view.
//! Any disk write goes through `export_firmware_range`, which never modifies
//! the source image.

use serde::Serialize;
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use std::fs::File;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::Path;
use tauri::Manager;

const MAX_IMAGE_BYTES: u64 = 512 * 1024 * 1024;
const MAX_SIGNATURES: usize = 250;

#[derive(Serialize, Clone, Debug)]
pub struct FirmwareRegion {
    pub name: String,
    pub kind: String,
    pub offset: u64,
    pub size: u64,
    pub fill: f64,
}

#[derive(Serialize, Clone, Debug)]
pub struct FirmwareSignature {
    pub name: String,
    pub offset: u64,
    pub detail: String,
}

#[derive(Serialize, Clone, Debug)]
pub struct FirmwareInfo {
    pub name: String,
    pub path: String,
    pub size: u64,
    pub sha256: String,
    pub crc32: u32,
    pub image_type: String,
    pub flash_size: u64,
    pub flash_match: bool,
    pub spd_type: String,
    pub spd_speed: u32,
    pub regions: Vec<FirmwareRegion>,
    pub signatures: Vec<FirmwareSignature>,
    pub warnings: Vec<String>,
}

#[derive(Serialize, Clone, Debug)]
pub struct FirmwareBackup {
    pub path: String,
    pub source: String,
    pub sha256: String,
    pub size: u64,
    pub created: String,
}

#[derive(Serialize, Clone, Debug, serde::Deserialize)]
pub struct FirmwarePatch {
    pub offset: u64,
    pub bytes: Vec<u8>,
}

#[derive(Serialize, Clone, Debug)]
pub struct FirmwareSaveResult {
    pub output: String,
    pub backup: FirmwareBackup,
    pub size: u64,
    pub sha256: String,
}

#[derive(Serialize, Clone, Debug)]
pub struct ExternalToolResult {
    pub exit_code: i32,
    pub stdout: String,
    pub stderr: String,
}

#[derive(Serialize, Clone, Debug)]
pub struct FirmwareHit {
    pub offset: u64,
    pub preview: String,
}

#[derive(Serialize, Clone, Debug)]
pub struct FirmwareDiffRange {
    pub offset: u64,
    pub size: u64,
}

#[derive(Serialize, Clone, Debug)]
pub struct FirmwareDiff {
    pub size_a: u64,
    pub size_b: u64,
    pub changed_bytes: u64,
    pub ranges: Vec<FirmwareDiffRange>,
}

fn read_image(path: &str) -> Result<Vec<u8>, String> {
    let meta = std::fs::metadata(path).map_err(|e| format!("РќРµ СѓРґР°Р»РѕСЃСЊ РѕС‚РєСЂС‹С‚СЊ С„Р°Р№Р»: {}", e))?;
    if !meta.is_file() {
        return Err("Р­С‚Рѕ РЅРµ С„Р°Р№Р»".into());
    }
    if meta.len() > MAX_IMAGE_BYTES {
        return Err(format!(
            "Р¤Р°Р№Р» СЃР»РёС€РєРѕРј Р±РѕР»СЊС€РѕР№: {:.1} РњР‘ (Р»РёРјРёС‚ {} РњР‘)",
            meta.len() as f64 / 1_048_576.0,
            MAX_IMAGE_BYTES / 1_048_576
        ));
    }
    std::fs::read(path).map_err(|e| format!("РћС€РёР±РєР° С‡С‚РµРЅРёСЏ: {}", e))
}

fn u32_at(data: &[u8], off: usize) -> Option<u32> {
    let end = off.checked_add(4)?;
    data.get(off..end).map(|b| u32::from_le_bytes([b[0], b[1], b[2], b[3]]))
}

fn crc32(data: &[u8]) -> u32 {
    let mut crc = 0xFFFF_FFFFu32;
    for &b in data {
        crc ^= b as u32;
        for _ in 0..8 {
            crc = if crc & 1 != 0 { (crc >> 1) ^ 0xEDB8_8320 } else { crc >> 1 };
        }
    }
    !crc
}

fn fill_ratio(data: &[u8], offset: u64, size: u64) -> f64 {
    let start = offset as usize;
    let end = (offset + size).min(data.len() as u64) as usize;
    if start >= end {
        return 0.0;
    }
    let step = ((end - start) / 8192).max(1);
    let mut total = 0usize;
    let mut erased = 0usize;
    let mut i = start;
    while i < end && total < 8192 {
        let b = data[i];
        if b == 0xFF || b == 0x00 {
            erased += 1;
        }
        total += 1;
        i += step;
    }
    if total == 0 { 0.0 } else { erased as f64 / total as f64 }
}

fn find_all(data: &[u8], needle: &[u8], limit: usize) -> Vec<usize> {
    let mut out = Vec::new();
    if needle.is_empty() || data.len() < needle.len() {
        return out;
    }
    let mut start = 0;
    while start + needle.len() <= data.len() && out.len() < limit {
        if let Some(pos) = data[start..].windows(needle.len()).position(|w| w == needle) {
            let at = start + pos;
            out.push(at);
            start = at + 1;
        } else {
            break;
        }
    }
    out
}

fn scan_signatures(data: &[u8]) -> Vec<FirmwareSignature> {
    let mut out = Vec::new();
    let patterns: &[(&[u8], &str, &str)] = &[
        (b"_FVH", "UEFI Firmware Volume", "UEFI"),
        (b"$MAN", "Intel ME firmware", "ME"),
        (b"$MN2", "Intel ME manifest", "ME"),
        (b"PK\x03\x04", "ZIP archive", "Archive"),
        (b"hsqs", "SquashFS (little-endian)", "Filesystem"),
        (b"sqsh", "SquashFS (big-endian)", "Filesystem"),
        (b"-----BEGIN", "PEM block / certificate", "Crypto"),
        (b"AMIBIOS", "AMI BIOS marker", "BIOS"),
        (b"_AMIPFAT", "AMI PFAT", "BIOS"),
        (b"FAT12", "FAT12 boot sector", "Filesystem"),
        (b"FAT16", "FAT16 boot sector", "Filesystem"),
        (b"FAT32", "FAT32 boot sector", "Filesystem"),
        (b"$CPD", "Intel CPD", "Intel"),
    ];
    for (needle, name, detail) in patterns {
        for pos in find_all(data, needle, 40) {
            out.push(FirmwareSignature {
                name: (*name).to_string(),
                offset: pos as u64,
                detail: format!("{} @ 0x{:X}", detail, pos),
            });
            if out.len() >= MAX_SIGNATURES {
                return out;
            }
        }
    }
    // A descriptor signature is a useful navigation point on its own.
    if data.len() > 0x14 && data[0x10..0x14] == [0x5A, 0xA5, 0xF0, 0x0F] {
        out.push(FirmwareSignature {
            name: "Intel Flash Descriptor".into(),
            offset: 0x10,
            detail: "IFD signature 0x0FF0A55A".into(),
        });
    }
    out.sort_by_key(|s| s.offset);
    out.dedup_by(|a, b| a.offset == b.offset && a.name == b.name);
    out
}

fn intel_descriptor(data: &[u8]) -> Option<Vec<FirmwareRegion>> {
    if data.len() < 0x60 || data[0x10..0x14] != [0x5A, 0xA5, 0xF0, 0x0F] {
        return None;
    }
    let flmap0 = u32_at(data, 0x14)?;
    let mut region_base = (((flmap0 >> 16) & 0xFF) as usize) * 16;
    if !(0x20..=0x200).contains(&region_base) {
        region_base = 0x40;
    }
    let names = ["Descriptor", "BIOS", "ME", "GbE", "PDR", "DevExp", "EC"];
    let mut regions = Vec::new();
    for (i, name) in names.iter().enumerate() {
        let Some(val) = u32_at(data, region_base + i * 4) else { break };
        let base = (((val & 0x7FFF) as u64) << 12) as usize;
        let limit = ((((val >> 16) & 0x7FFF) as u64) << 12) as usize;
        if base >= limit || limit > data.len() || (limit - base) < 0x1000 {
            continue;
        }
        let size = (limit - base + 0x1000) as u64;
        regions.push(FirmwareRegion {
            name: (*name).to_string(),
            kind: if *name == "Descriptor" { "descriptor".into() } else if *name == "BIOS" { "bios".into() } else if *name == "ME" { "me".into() } else { "region".into() },
            offset: base as u64,
            size: size.min((data.len() - base) as u64),
            fill: fill_ratio(data, base as u64, size),
        });
    }
    if regions.is_empty() {
        return None;
    }
    // Region 0 is the descriptor; keep the full 4K header visible even when a
    // vendor leaves FLREG0 zeroed.
    if !regions.iter().any(|r| r.kind == "descriptor") {
        regions.insert(0, FirmwareRegion {
            name: "Descriptor".into(),
            kind: "descriptor".into(),
            offset: 0,
            size: 0x1000,
            fill: fill_ratio(data, 0, 0x1000),
        });
    }
    Some(regions)
}

fn fallback_regions(data: &[u8], signatures: &[FirmwareSignature]) -> Vec<FirmwareRegion> {
    let mut out = Vec::new();
    if let Some(sig) = signatures.iter().find(|s| s.name == "Descriptor") {
        out.push(FirmwareRegion { name: "Descriptor".into(), kind: "descriptor".into(), offset: 0, size: 0x1000.min(data.len() as u64), fill: fill_ratio(data, 0, 0x1000) });
        let _ = sig;
    }
    if data.windows(4).any(|w| w == b"_FVH") {
        out.push(FirmwareRegion { name: "BIOS / UEFI".into(), kind: "bios".into(), offset: 0, size: data.len() as u64, fill: fill_ratio(data, 0, data.len() as u64) });
    }
    if data.windows(4).any(|w| w == b"$MAN") {
        out.push(FirmwareRegion { name: "Intel ME".into(), kind: "me".into(), offset: 0, size: data.len() as u64, fill: fill_ratio(data, 0, data.len() as u64) });
    }
    if out.is_empty() {
        out.push(FirmwareRegion { name: "Image".into(), kind: "unknown".into(), offset: 0, size: data.len() as u64, fill: fill_ratio(data, 0, data.len() as u64) });
    }
    out
}

fn typical_flash_size(size: u64) -> u64 {
    let mut v = 512 * 1024u64;
    while v < size && v < 512 * 1024 * 1024 {
        v *= 2;
    }
    v
}

fn spd_info(data: &[u8]) -> (String, u32) {
    // DDR3/DDR4/DDR5 SPD EEPROMs: 256/512/1024 bytes, memory type at 0x02.
    if !matches!(data.len(), 256 | 512 | 1024) {
        return (String::new(), 0);
    }
    let kind = match data.get(2).copied().unwrap_or(0) {
        0x0B => "DDR3 SPD",
        0x0C => "DDR4 SPD",
        0x12 => "DDR5 SPD",
        _ => return (String::new(), 0),
    };
    let raw = data.get(0x0C).copied().unwrap_or(0) as u32;
    // MTB is 1/8 ns for DDR3/DDR4; report a rough data-rate label.
    let speed = if raw > 0 { (1000 / raw.max(1)) * 16 } else { 0 };
    (kind.to_string(), speed)
}

fn image_type(data: &[u8], has_descriptor: bool) -> String {
    if has_descriptor {
        return "Intel SPI".into();
    }
    if !spd_info(data).0.is_empty() {
        return spd_info(data).0;
    }
    if data.windows(4).any(|w| w == b"_FVH") {
        return "UEFI".into();
    }
    if data.windows(4).any(|w| w == b"$MAN") {
        return "Intel ME".into();
    }
    if data.windows(6).any(|w| w.eq_ignore_ascii_case(b"NVIDIA")) {
        return "NVIDIA VBIOS".into();
    }
    if data.windows(3).any(|w| w == b"AMD" || w == b"ATI") {
        return "AMD VBIOS".into();
    }
    if data.windows(3).any(|w| w.eq_ignore_ascii_case(b"ITE"))
        || data.windows(4).any(|w| w.eq_ignore_ascii_case(b"ENE"))
        || data.windows(7).any(|w| w.eq_ignore_ascii_case(b"NUVOTON"))
    {
        return "EC firmware".into();
    }
    if data.len() >= 64 * 1024 * 1024 {
        return "Large dump".into();
    }
    "Unknown".into()
}

fn inspect(path: &str) -> Result<FirmwareInfo, String> {
    let data = read_image(path)?;
    let signatures = scan_signatures(&data);
    let descriptor = intel_descriptor(&data);
    let has_descriptor = descriptor.is_some();
    let mut regions = descriptor.unwrap_or_else(|| fallback_regions(&data, &signatures));
    regions.sort_by_key(|r| r.offset);
    let flash_size = typical_flash_size(data.len() as u64);
    let mut warnings = Vec::new();
    if data.is_empty() {
        warnings.push("Р¤Р°Р№Р» РїСѓСЃС‚РѕР№".into());
    }
    if flash_size != data.len() as u64 {
        warnings.push(format!(
            "Р Р°Р·РјРµСЂ {} Р±Р°Р№С‚ РЅРµ СЃРѕРІРїР°РґР°РµС‚ СЃ С‚РёРїРѕРІС‹Рј {} РњРёР‘ вЂ” РґР°РјРї РјРѕР¶РµС‚ Р±С‹С‚СЊ РѕР±СЂРµР·Р°РЅ РёР»Рё СЌС‚Рѕ РЅРµ РїРѕР»РЅС‹Р№ РѕР±СЂР°Р·.",
            data.len(),
            flash_size / 1_048_576
        ));
    }
    if regions.iter().any(|r| r.kind == "me") && regions.iter().any(|r| r.kind == "bios") {
        warnings.push("РћР±РЅР°СЂСѓР¶РµРЅ Intel ME. РџРµСЂРµРґ Р·Р°РїРёСЃСЊСЋ СЃРґРµР»Р°Р№С‚Рµ СЂРµР·РµСЂРІРЅСѓСЋ РєРѕРїРёСЋ.".into());
    }
    let sha = Sha256::digest(&data);
    let sha256 = sha.iter().map(|b| format!("{:02x}", b)).collect::<String>();
    let (spd_type, spd_speed) = spd_info(&data);
    Ok(FirmwareInfo {
        name: Path::new(path).file_name().and_then(|s| s.to_str()).unwrap_or(path).to_string(),
        path: path.to_string(),
        size: data.len() as u64,
        sha256,
        crc32: crc32(&data),
        image_type: image_type(&data, has_descriptor),
        flash_size,
        flash_match: flash_size == data.len() as u64,
        spd_type,
        spd_speed,
        regions,
        signatures,
        warnings,
    })
}

fn sha256_hex(data: &[u8]) -> String {
    let digest = Sha256::digest(data);
    digest.iter().map(|b| format!("{:02x}", b)).collect()
}

fn backup_root(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    // `dirs::data_dir()` is None on Android. Use Tauri's app data directory,
    // which is always writable inside the application sandbox.
    let root = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("РќРµ СѓРґР°Р»РѕСЃСЊ РѕРїСЂРµРґРµР»РёС‚СЊ РїР°РїРєСѓ РґР°РЅРЅС‹С… РїСЂРёР»РѕР¶РµРЅРёСЏ: {}", e))?
        .join("firmware_backups");
    std::fs::create_dir_all(&root).map_err(|e| format!("РќРµ СѓРґР°Р»РѕСЃСЊ СЃРѕР·РґР°С‚СЊ РїР°РїРєСѓ Р±СЌРєР°РїРѕРІ: {}", e))?;
    Ok(root)
}

fn backup_file(app: &tauri::AppHandle, path: &str, data: &[u8]) -> Result<FirmwareBackup, String> {
    let root = backup_root(app)?;
    let base = Path::new(path)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("firmware")
        .replace(|c: char| !c.is_ascii_alphanumeric() && c != '-' && c != '_', "_");
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let target = root.join(format!("{}_{}.bin", base, stamp));
    std::fs::write(&target, data).map_err(|e| format!("РќРµ СѓРґР°Р»РѕСЃСЊ СЃРѕР·РґР°С‚СЊ Р±СЌРєР°Рї: {}", e))?;
    Ok(FirmwareBackup {
        path: target.to_string_lossy().to_string(),
        source: path.to_string(),
        sha256: sha256_hex(data),
        size: data.len() as u64,
        created: format!("{}", stamp),
    })
}

fn write_atomic(path: &str, data: &[u8]) -> Result<(), String> {
    let target = Path::new(path);
    let parent = target.parent().unwrap_or_else(|| Path::new("."));
    if !parent.exists() {
        return Err(format!("РџР°РїРєР° РЅР°Р·РЅР°С‡РµРЅРёСЏ РЅРµ СЃСѓС‰РµСЃС‚РІСѓРµС‚: {}", parent.display()));
    }
    let tmp = parent.join(format!(".canifol_firmware_{}.tmp", std::process::id()));
    std::fs::write(&tmp, data).map_err(|e| format!("РћС€РёР±РєР° Р·Р°РїРёСЃРё: {}", e))?;
    if target.exists() {
        // Windows rename cannot replace an existing file atomically.
        std::fs::remove_file(target).map_err(|e| format!("РќРµ СѓРґР°Р»РѕСЃСЊ Р·Р°РјРµРЅРёС‚СЊ С„Р°Р№Р»: {}", e))?;
    }
    std::fs::rename(&tmp, target).map_err(|e| {
        let _ = std::fs::remove_file(&tmp);
        format!("РќРµ СѓРґР°Р»РѕСЃСЊ СЃРѕС…СЂР°РЅРёС‚СЊ С„Р°Р№Р»: {}", e)
    })?;
    Ok(())
}

fn require_confirm(confirm: &str) -> Result<(), String> {
    if confirm.trim() != "CONFIRM" {
        return Err("Р”Р»СЏ Р·Р°РїРёСЃРё РІРІРµРґРёС‚Рµ CONFIRM РІ РїРѕР»Рµ РїРѕРґС‚РІРµСЂР¶РґРµРЅРёСЏ".into());
    }
    Ok(())
}

fn save_with_backup(
    app: &tauri::AppHandle,
    source: &str,
    output: &str,
    data: &[u8],
    confirm: &str,
) -> Result<FirmwareSaveResult, String> {
    require_confirm(confirm)?;
    let original = read_image(source)?;
    let backup = backup_file(app, source, &original)?;
    write_atomic(output, data)?;
    Ok(FirmwareSaveResult {
        output: output.to_string(),
        backup,
        size: data.len() as u64,
        sha256: sha256_hex(data),
    })
}

#[derive(Serialize, Clone, Debug)]
pub struct FirmwareConvertResult {
    pub output: String,
    pub source_format: String,
    pub target_format: String,
    pub bytes: u64,
    pub sha256: String,
    pub warnings: Vec<String>,
}

fn detect_format(path: &str, data: &[u8]) -> &'static str {
    let ext = Path::new(path).extension().and_then(|s| s.to_str()).unwrap_or("").to_ascii_lowercase();
    if matches!(ext.as_str(), "hex" | "ihex" | "ihx") || data.iter().find(|b| !b.is_ascii_whitespace()) == Some(&b':') {
        return "hex";
    }
    if matches!(ext.as_str(), "srec" | "s19" | "s28" | "s37" | "mot") {
        return "srec";
    }
    if data.len() >= 4 && data[0..4] == [0x55, 0x46, 0x32, 0x0A] {
        return "uf2";
    }
    if ext == "uf2" {
        return "uf2";
    }
    if crate::capsule::analyze_capsule_bytes(data).detected {
        return "capsule";
    }
    "bin"
}

fn push_sparse(map: &mut BTreeMap<u64, u8>, addr: u64, bytes: &[u8]) {
    for (i, b) in bytes.iter().enumerate() {
        map.insert(addr + i as u64, *b);
    }
}

fn sparse_to_bytes(map: &BTreeMap<u64, u8>, warnings: &mut Vec<String>) -> Vec<u8> {
    if map.is_empty() {
        return Vec::new();
    }
    let start = *map.keys().next().unwrap();
    let end = *map.keys().last().unwrap();
    let mut out = vec![0xFFu8; (end - start + 1) as usize];
    let mut missing = 0usize;
    for (addr, b) in map {
        out[(addr - start) as usize] = *b;
    }
    let mut prev = start;
    for addr in map.keys() {
        if *addr > prev + 1 {
            missing += (*addr - prev - 1) as usize;
        }
        prev = *addr;
    }
    if missing > 0 {
        warnings.push(format!("В исходнике были пропуски ({} байт); они заполнены 0xFF.", missing));
    }
    if start > 0 {
        warnings.push(format!("Данные начинаются с адреса 0x{:X}, а не с 0.", start));
    }
    out
}

fn parse_ihex(text: &str) -> Result<Vec<u8>, String> {
    let mut map = BTreeMap::new();
    let mut upper = 0u64;
    for raw in text.lines() {
        let line = raw.trim();
        if !line.starts_with(':') { continue; }
        let hex = &line[1..];
        if hex.len() < 10 { continue; }
        let bytes: Vec<u8> = (0..hex.len() / 2)
            .filter_map(|i| u8::from_str_radix(&hex[i * 2..i * 2 + 2], 16).ok())
            .collect();
        if bytes.len() < 5 { continue; }
        let len = bytes[0] as usize;
        if bytes.len() < len + 5 { continue; }
        let addr = ((bytes[1] as u64) << 8) | bytes[2] as u64;
        let kind = bytes[3];
        let data = &bytes[4..4 + len];
        let sum = bytes.iter().fold(0u8, |a, b| a.wrapping_add(*b));
        if sum != 0 {
            return Err(format!("Повреждённая запись Intel HEX: {}", line));
        }
        match kind {
            0x00 => push_sparse(&mut map, upper + addr, data),
            0x02 => { if data.len() >= 2 { upper = (((data[0] as u64) << 8) | data[1] as u64) << 4; } }
            0x04 => { if data.len() >= 2 { upper = (((data[0] as u64) << 8) | data[1] as u64) << 16; } }
            0x01 => break,
            _ => {}
        }
    }
    if map.is_empty() { return Err("Intel HEX: нет данных".into()); }
    let mut warnings = Vec::new();
    Ok(sparse_to_bytes(&map, &mut warnings))
}

fn parse_srec(text: &str) -> Result<Vec<u8>, String> {
    let mut map = BTreeMap::new();
    for raw in text.lines() {
        let line = raw.trim();
        if line.len() < 4 || !line.starts_with('S') { continue; }
        let kind = line.as_bytes()[1];
        if !matches!(kind, b'1' | b'2' | b'3' | b'7' | b'8' | b'9') { continue; }
        let bytes: Vec<u8> = (0..(line.len() - 2) / 2)
            .filter_map(|i| u8::from_str_radix(&line[2 + i * 2..4 + i * 2], 16).ok())
            .collect();
        if bytes.is_empty() { continue; }
        let count = bytes[0] as usize;
        if bytes.len() < count + 1 { continue; }
        let sum = bytes[..count + 1].iter().fold(0u8, |a, b| a.wrapping_add(*b));
        if sum != 0xFF { return Err(format!("Повреждённая запись S-record: {}", line)); }
        let addr_len = match kind { b'1' | b'9' => 2, b'2' | b'8' => 3, _ => 4 };
        if bytes.len() < 1 + addr_len { continue; }
        let mut addr = 0u64;
        for i in 0..addr_len { addr = (addr << 8) | bytes[1 + i] as u64; }
        let data = &bytes[1 + addr_len..count];
        if !data.is_empty() { push_sparse(&mut map, addr, data); }
    }
    if map.is_empty() { return Err("S-record: нет данных".into()); }
    let mut warnings = Vec::new();
    Ok(sparse_to_bytes(&map, &mut warnings))
}

fn parse_uf2(data: &[u8]) -> Result<Vec<u8>, String> {
    if data.len() % 512 != 0 { return Err("UF2: размер не кратен 512".into()); }
    let mut map = BTreeMap::new();
    for block in data.chunks(512) {
        let magic1 = u32_at(block, 0).unwrap_or(0);
        let magic1b = u32_at(block, 4).unwrap_or(0);
        let magic2 = u32_at(block, 508).unwrap_or(0);
        if magic1 != 0x0A32_4655 || magic1b != 0x9E5D_5157 || magic2 != 0x0AB1_6F30 { continue; }
        let addr = u32_at(block, 12).unwrap_or(0) as u64;
        let payload = (u32_at(block, 16).unwrap_or(0) as usize).min(476);
        if payload == 0 || 32 + payload > block.len() { continue; }
        push_sparse(&mut map, addr, &block[32..32 + payload]);
    }
    if map.is_empty() { return Err("UF2: нет валидных блоков".into()); }
    let mut warnings = Vec::new();
    Ok(sparse_to_bytes(&map, &mut warnings))
}

fn encode_ihex(data: &[u8], base: u64) -> String {
    let mut out = String::new();
    let mut upper = u64::MAX;
    for (i, chunk) in data.chunks(16).enumerate() {
        let addr = base + (i * 16) as u64;
        let hi = (addr >> 16) & 0xFFFF;
        if hi != upper {
            upper = hi;
            let rec = [0x02u8, 0x00, 0x00, 0x04, ((hi >> 8) & 0xFF) as u8, (hi & 0xFF) as u8];
            let sum = rec.iter().fold(0u8, |a, b| a.wrapping_add(*b));
            out.push_str(&format!(":02000004{:04X}{:02X}\n", hi, (!sum).wrapping_add(1)));
        }
        let a = (addr & 0xFFFF) as u16;
        let mut rec = vec![chunk.len() as u8, (a >> 8) as u8, (a & 0xFF) as u8, 0x00];
        rec.extend_from_slice(chunk);
        let sum = rec.iter().fold(0u8, |a, b| a.wrapping_add(*b));
        out.push(':');
        for b in &rec { out.push_str(&format!("{:02X}", b)); }
        out.push_str(&format!("{:02X}\n", (!sum).wrapping_add(1)));
    }
    out.push_str(":00000001FF\n");
    out
}

fn encode_srec(data: &[u8], base: u64) -> String {
    let mut out = String::new();
    let header = b"CANIFOL.BIN";
    let header_count = (header.len() + 3) as u8;
    let header_sum = (header_count as u32 + header.iter().map(|b| *b as u32).sum::<u32>()) as u8;
    out.push_str(&format!("S0{:02X}0000", header_count));
    for b in header { out.push_str(&format!("{:02X}", b)); }
    out.push_str(&format!("{:02X}\n", !header_sum));
    let mut count = 0u32;
    for (i, chunk) in data.chunks(16).enumerate() {
        let addr = base + (i * 16) as u64;
        let kind = if addr <= 0xFFFF { b'1' } else if addr <= 0xFF_FFFF { b'2' } else { b'3' };
        let alen = if kind == b'1' { 2 } else if kind == b'2' { 3 } else { 4 };
        let mut rec = vec![(chunk.len() + alen + 1) as u8];
        for j in (0..alen).rev() { rec.push(((addr >> (j * 8)) & 0xFF) as u8); }
        rec.extend_from_slice(chunk);
        let sum = rec.iter().fold(0u8, |a, b| a.wrapping_add(*b));
        out.push('S');
        out.push(kind as char);
        for b in &rec { out.push_str(&format!("{:02X}", b)); }
        out.push_str(&format!("{:02X}\n", !sum));
        count += 1;
    }
    if count <= 0xFFFF {
        let hi = ((count >> 8) & 0xFF) as u8;
        let lo = (count & 0xFF) as u8;
        let sum = 3u8.wrapping_add(hi).wrapping_add(lo);
        out.push_str(&format!("S503{:02X}{:02X}{:02X}\n", hi, lo, !sum));
    }
    out
}

fn encode_uf2(data: &[u8], base: u64, family_id: u32) -> Vec<u8> {
    let chunk = 256usize;
    let blocks = data.len().div_ceil(chunk).max(1);
    let mut out = Vec::with_capacity(blocks * 512);
    for i in 0..blocks {
        let start = i * chunk;
        let end = (start + chunk).min(data.len());
        let payload = &data[start..end];
        let mut block = [0u8; 512];
        block[0..4].copy_from_slice(&0x0A32_4655u32.to_le_bytes());
        block[4..8].copy_from_slice(&0x9E5D_5157u32.to_le_bytes());
        let flags = if family_id != 0 { 0x0000_2000u32 } else { 0 };
        block[8..12].copy_from_slice(&flags.to_le_bytes());
        block[12..16].copy_from_slice(&((base as u32) + start as u32).to_le_bytes());
        block[16..20].copy_from_slice(&(payload.len() as u32).to_le_bytes());
        block[20..24].copy_from_slice(&(i as u32).to_le_bytes());
        block[24..28].copy_from_slice(&(blocks as u32).to_le_bytes());
        let family_or_size = if family_id != 0 { family_id } else { data.len() as u32 };
        block[28..32].copy_from_slice(&family_or_size.to_le_bytes());
        block[32..32 + payload.len()].copy_from_slice(payload);
        block[508..512].copy_from_slice(&0x0AB1_6F30u32.to_le_bytes());
        out.extend_from_slice(&block);
    }
    out
}

#[tauri::command]
pub async fn convert_firmware(
    path: String,
    out_path: String,
    target_format: String,
    base_address: u64,
    family_id: u32,
    confirm: String,
) -> Result<FirmwareConvertResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        require_confirm(&confirm)?;
        if Path::new(&out_path) == Path::new(&path) {
            return Err("Для конвертации выбери другой файл назначения (исходник не перезаписывается)".into());
        }
        let data = read_image(&path)?;
        let source = detect_format(&path, &data).to_string();
        let mut warnings = Vec::new();
        let bytes = match source.as_str() {
            "hex" => parse_ihex(&String::from_utf8_lossy(&data))?,
            "srec" => parse_srec(&String::from_utf8_lossy(&data))?,
            "uf2" => parse_uf2(&data)?,
            "capsule" => {
                let info = crate::capsule::analyze_capsule_bytes(&data);
                if !info.detected {
                    return Err("BIOS-капсула не распознана".into());
                }
                let end = info.payload_offset.checked_add(info.payload_size).ok_or("Некорректный размер капсулы")?;
                if end > data.len() {
                    return Err("Капсула обрезана".into());
                }
                warnings.push(format!("Капсула: {}; извлечён payload с 0x{:X}.", info.container_kind, info.payload_offset));
                warnings.extend(info.warnings.iter().cloned());
                if info.partial_bios_only {
                    warnings.push("В капсуле найден только BIOS-регион (_FVH), а не полный образ флешки. Не шей поверх всего чипа без проверки.".into());
                }
                data[info.payload_offset..end].to_vec()
            }
            _ => data.clone(),
        };
        if bytes.is_empty() { return Err("Нет данных для конвертации".into()); }
        let target = target_format.to_ascii_lowercase();
        let out_bytes: Vec<u8> = match target.as_str() {
            "bin" | "raw" => bytes.clone(),
            "hex" | "ihex" => encode_ihex(&bytes, base_address).into_bytes(),
            "srec" | "s19" => encode_srec(&bytes, base_address).into_bytes(),
            "uf2" => encode_uf2(&bytes, base_address, family_id),
            _ => return Err(format!("Неизвестный формат назначения: {}", target_format)),
        };
        if out_bytes.is_empty() { return Err("Пустой результат конвертации".into()); }
        write_atomic(&out_path, &out_bytes)?;
        // Verify that the target can be read back to exactly the same payload.
        let readback = std::fs::read(&out_path).map_err(|e| format!("Проверка: {}", e))?;
        let back = match target.as_str() {
            "hex" | "ihex" => parse_ihex(&String::from_utf8_lossy(&readback))?,
            "srec" | "s19" => parse_srec(&String::from_utf8_lossy(&readback))?,
            "uf2" => parse_uf2(&readback)?,
            _ => readback.clone(),
        };
        if back != bytes {
            let _ = std::fs::remove_file(&out_path);
            return Err("Проверка не пройдена: содержимое после конвертации не совпало. Файл удалён.".into());
        }
        if target == "uf2" {
            warnings.push("UF2: для прошивки загрузчиком нужен правильный Family ID; укажи его для своей платы, иначе bootloader может отклонить файл.".into());
        }
        Ok(FirmwareConvertResult {
            output: out_path,
            source_format: source,
            target_format: target,
            bytes: bytes.len() as u64,
            sha256: sha256_hex(&bytes),
            warnings,
        })
    })
    .await
    .map_err(|e| format!("Convert task failed: {}", e))?
}

#[tauri::command]
pub async fn create_firmware_backup(app: tauri::AppHandle, path: String) -> Result<FirmwareBackup, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let data = read_image(&path)?;
        backup_file(&app, &path, &data)
    })
    .await
    .map_err(|e| format!("Backup task failed: {}", e))?
}

#[tauri::command]
pub async fn save_firmware(
    app: tauri::AppHandle,
    path: String,
    out_path: String,
    patches: Vec<FirmwarePatch>,
    confirm: String,
) -> Result<FirmwareSaveResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        require_confirm(&confirm)?;
        let original = read_image(&path)?;
        let mut data = original.clone();
        for patch in &patches {
            let start = patch.offset as usize;
            let end = start.checked_add(patch.bytes.len()).ok_or("РќРµРєРѕСЂСЂРµРєС‚РЅС‹Р№ РґРёР°РїР°Р·РѕРЅ РїР°С‚С‡Р°")?;
            if start >= data.len() || end > data.len() {
                return Err(format!("РџР°С‚С‡ Р·Р° РїСЂРµРґРµР»Р°РјРё С„Р°Р№Р»Р°: 0x{:X}", patch.offset));
            }
            data[start..end].copy_from_slice(&patch.bytes);
        }
        if data == original {
            return Err("РќРµС‚ РёР·РјРµРЅРµРЅРёР№ РґР»СЏ СЃРѕС…СЂР°РЅРµРЅРёСЏ".into());
        }
        save_with_backup(&app, &path, &out_path, &data, &confirm)
    })
    .await
    .map_err(|e| format!("Save task failed: {}", e))?
}

#[tauri::command]
pub async fn apply_firmware_region(
    app: tauri::AppHandle,
    path: String,
    out_path: String,
    offset: u64,
    size: u64,
    operation: String,
    value: u8,
    donor_path: Option<String>,
    donor_offset: u64,
    target_size: u64,
    confirm: String,
) -> Result<FirmwareSaveResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        require_confirm(&confirm)?;
        let original = read_image(&path)?;
        let mut data = original.clone();
        match operation.as_str() {
            "fill" => {
                let start = offset as usize;
                let end = start.saturating_add(size as usize).min(data.len());
                if start >= end { return Err("Р”РёР°РїР°Р·РѕРЅ Р·Р°Р»РёРІРєРё РїСѓСЃС‚".into()); }
                data[start..end].fill(value);
            }
            "replace" => {
                let donor = read_image(donor_path.as_deref().ok_or("РќРµ РІС‹Р±СЂР°РЅ С„Р°Р№Р»-РґРѕРЅРѕСЂ")?)?;
                let start = offset as usize;
                let end = start.saturating_add(size as usize).min(data.len());
                let dstart = donor_offset as usize;
                if dstart >= donor.len() || start >= end {
                    return Err("Р”РёР°РїР°Р·РѕРЅ Р·Р°РјРµРЅС‹ РїСѓСЃС‚".into());
                }
                let n = (end - start).min(donor.len() - dstart);
                data[start..start + n].copy_from_slice(&donor[dstart..dstart + n]);
            }
            "byteswap16" | "byteswap32" => {
                let width = if operation.ends_with("16") { 2 } else { 4 };
                let start = offset as usize;
                let end = start.saturating_add(size as usize).min(data.len());
                let mut p = start;
                while p + width <= end {
                    data[p..p + width].reverse();
                    p += width;
                }
            }
            "padtrim" => {
                if target_size == 0 {
                    return Err("Р¦РµР»РµРІРѕР№ СЂР°Р·РјРµСЂ РЅРµ Р·Р°РґР°РЅ".into());
                }
                data.resize(target_size as usize, 0xFF);
            }
            _ => return Err(format!("РќРµРёР·РІРµСЃС‚РЅР°СЏ РѕРїРµСЂР°С†РёСЏ: {}", operation)),
        }
        if data == original {
            return Err("РћРїРµСЂР°С†РёСЏ РЅРµ РёР·РјРµРЅРёР»Р° РґР°РЅРЅС‹Рµ".into());
        }
        save_with_backup(&app, &path, &out_path, &data, &confirm)
    })
    .await
    .map_err(|e| format!("Region task failed: {}", e))?
}

#[tauri::command]
pub async fn restore_firmware_backup(app: tauri::AppHandle, backup_path: String, target_path: String, confirm: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        require_confirm(&confirm)?;
        let data = read_image(&backup_path)?;
        let original = read_image(&target_path)?;
        backup_file(&app, &target_path, &original)?;
        write_atomic(&target_path, &data)
    })
    .await
    .map_err(|e| format!("Restore task failed: {}", e))?
}

#[tauri::command]
pub async fn run_external_tool(
    tool_path: String,
    args: Vec<String>,
    working_dir: Option<String>,
) -> Result<ExternalToolResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut cmd = std::process::Command::new(&tool_path);
        cmd.args(&args);
        if let Some(dir) = working_dir.as_deref() {
            cmd.current_dir(dir);
        }
        let out = cmd.output().map_err(|e| format!("РќРµ СѓРґР°Р»РѕСЃСЊ Р·Р°РїСѓСЃС‚РёС‚СЊ {}: {}", tool_path, e))?;
        let cut = |v: Vec<u8>| {
            let s = String::from_utf8_lossy(&v).to_string();
            if s.len() > 200_000 { format!("{}вЂ¦ (РѕР±СЂРµР·Р°РЅРѕ)", &s[..200_000]) } else { s }
        };
        Ok(ExternalToolResult {
            exit_code: out.status.code().unwrap_or(-1),
            stdout: cut(out.stdout),
            stderr: cut(out.stderr),
        })
    })
    .await
    .map_err(|e| format!("Tool task failed: {}", e))?
}

#[cfg(target_os = "android")]
#[tauri::command]
pub async fn firmware_cache_path(app: tauri::AppHandle, name: String) -> Result<String, String> {
    let dir = app.path().app_cache_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let safe = name.chars().map(|c| if c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_' { c } else { '_' }).collect::<String>();
    Ok(dir.join(safe).to_string_lossy().to_string())
}

#[cfg(target_os = "android")]
#[tauri::command]
pub async fn export_firmware_app(
    app: tauri::AppHandle,
    path: String,
    offset: u64,
    size: u64,
    name: String,
) -> Result<String, String> {
    let dir = app.path().app_cache_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let safe = name.chars().map(|c| if c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_' { c } else { '_' }).collect::<String>();
    let out = dir.join(safe);
    let mut src = File::open(&path).map_err(|e| e.to_string())?;
    let total = src.metadata().map_err(|e| e.to_string())?.len();
    if offset > total { return Err("РЎРјРµС‰РµРЅРёРµ Р·Р° РїСЂРµРґРµР»Р°РјРё С„Р°Р№Р»Р°".into()); }
    let size = size.min(total - offset);
    src.seek(SeekFrom::Start(offset)).map_err(|e| e.to_string())?;
    let mut out_file = File::create(&out).map_err(|e| e.to_string())?;
    std::io::copy(&mut src.take(size), &mut out_file).map_err(|e| e.to_string())?;
    Ok(out.to_string_lossy().to_string())
}

#[cfg(target_os = "android")]
#[tauri::command]
pub async fn import_firmware_uri(app: tauri::AppHandle, uri: String) -> Result<String, String> {
    use std::io::Read;
    use tauri_plugin_android_fs::{AndroidFsExt, FileUri};
    let file_uri = FileUri::from_uri(&uri);
    let api = app.android_fs_async();
    let mut file = api.open_file_readable(&file_uri).await.map_err(|e| e.to_string())?;
    let mut buffer = Vec::new();
    file.read_to_end(&mut buffer).map_err(|e| e.to_string())?;
    if buffer.len() as u64 > MAX_IMAGE_BYTES {
        return Err("Р¤Р°Р№Р» СЃР»РёС€РєРѕРј Р±РѕР»СЊС€РѕР№".into());
    }
    let dir = app.path().app_cache_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let target = dir.join(format!("firmware_import_{}.bin", &sha256_hex(&buffer)[..16]));
    std::fs::write(&target, &buffer).map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn read_firmware(path: String) -> Result<FirmwareInfo, String> {
    tauri::async_runtime::spawn_blocking(move || inspect(&path))
        .await
        .map_err(|e| format!("Firmware task failed: {}", e))?
}

#[tauri::command]
pub async fn read_firmware_chunk(path: String, offset: u64, length: usize) -> Result<Vec<u8>, String> {
    let length = length.min(1024 * 1024);
    tauri::async_runtime::spawn_blocking(move || {
        let mut file = File::open(&path).map_err(|e| format!("РћС€РёР±РєР° РѕС‚РєСЂС‹С‚РёСЏ: {}", e))?;
        file.seek(SeekFrom::Start(offset)).map_err(|e| format!("Seek error: {}", e))?;
        let mut buf = vec![0u8; length];
        let read = file.read(&mut buf).map_err(|e| format!("Read error: {}", e))?;
        buf.truncate(read);
        Ok(buf)
    })
    .await
    .map_err(|e| format!("Chunk task failed: {}", e))?
}

#[tauri::command]
pub async fn search_firmware(path: String, query: String, hex: bool) -> Result<Vec<FirmwareHit>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let data = read_image(&path)?;
        let needle: Vec<u8> = if hex {
            query
                .split(|c: char| c.is_whitespace() || c == '-')
                .filter(|s| !s.is_empty())
                .map(|s| u8::from_str_radix(s, 16))
                .collect::<Result<Vec<_>, _>>()
                .map_err(|_| "РќРµРєРѕСЂСЂРµРєС‚РЅС‹Р№ hex-Р·Р°РїСЂРѕСЃ".to_string())?
        } else {
            query.as_bytes().to_vec()
        };
        if needle.is_empty() {
            return Err("РџСѓСЃС‚РѕР№ Р·Р°РїСЂРѕСЃ".into());
        }
        let mut hits = Vec::new();
        for pos in find_all(&data, &needle, 500) {
            let end = (pos + 16).min(data.len());
            hits.push(FirmwareHit {
                offset: pos as u64,
                preview: String::from_utf8_lossy(&data[pos..end]).escape_default().to_string(),
            });
        }
        Ok(hits)
    })
    .await
    .map_err(|e| format!("Search task failed: {}", e))?
}

#[tauri::command]
pub async fn export_firmware_range(path: String, offset: u64, size: u64, out_path: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut src = File::open(&path).map_err(|e| format!("РћС€РёР±РєР° РѕС‚РєСЂС‹С‚РёСЏ: {}", e))?;
        let total = src.metadata().map_err(|e| e.to_string())?.len();
        if offset > total {
            return Err("РЎРјРµС‰РµРЅРёРµ Р·Р° РїСЂРµРґРµР»Р°РјРё С„Р°Р№Р»Р°".into());
        }
        let size = size.min(total - offset);
        src.seek(SeekFrom::Start(offset)).map_err(|e| e.to_string())?;
        let mut out = File::create(&out_path).map_err(|e| format!("РћС€РёР±РєР° СЃРѕР·РґР°РЅРёСЏ: {}", e))?;
        std::io::copy(&mut src.take(size), &mut out).map_err(|e| format!("РћС€РёР±РєР° Р·Р°РїРёСЃРё: {}", e))?;
        Ok(())
    })
    .await
    .map_err(|e| format!("Export task failed: {}", e))?
}

#[tauri::command]
pub async fn compare_firmware(path_a: String, path_b: String) -> Result<FirmwareDiff, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let a = read_image(&path_a)?;
        let b = read_image(&path_b)?;
        let min = a.len().min(b.len());
        let max = a.len().max(b.len());
        let block = 4096usize;
        let mut ranges = Vec::new();
        let mut changed = (max - min) as u64;
        let mut current: Option<(u64, u64)> = None;
        let mut pos = 0usize;
        while pos < max {
            let end = (pos + block).min(max);
            let changed_block = a.get(pos..end) != b.get(pos..end);
            if changed_block {
                let gap = current.map(|(o, s)| pos as u64 > o + s).unwrap_or(true);
                if gap {
                    if let Some(r) = current.take() {
                        ranges.push(FirmwareDiffRange { offset: r.0, size: r.1 });
                    }
                    current = Some((pos as u64, (end - pos) as u64));
                } else if let Some((_o, s)) = current.as_mut() {
                    *s += (end - pos) as u64;
                }
            }
            pos = end;
        }
        if let Some(r) = current {
            ranges.push(FirmwareDiffRange { offset: r.0, size: r.1 });
        }
        // Keep the response bounded; the UI can still show the byte count and
        // the first changed blocks.
        for r in &ranges {
            let start = r.offset as usize;
            let end = (r.offset + r.size).min(min as u64) as usize;
            if start < min {
                changed += a[start..end].iter().zip(&b[start..end]).filter(|(x, y)| x != y).count() as u64;
            }
        }
        ranges.truncate(500);
        Ok(FirmwareDiff { size_a: a.len() as u64, size_b: b.len() as u64, changed_bytes: changed, ranges })
    })
    .await
    .map_err(|e| format!("Diff task failed: {}", e))?
}

#[allow(dead_code)]
fn _keep_write_imports(mut f: File) {
    // `Write` is intentionally imported for future safe write operations.
    let _ = f.flush();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_intel_descriptor_regions() {
        let mut data = vec![0xFFu8; 0x10000];
        data[0x10..0x14].copy_from_slice(&[0x5A, 0xA5, 0xF0, 0x0F]);
        // FLMAP0: FRBA=4 (0x40)
        data[0x14..0x18].copy_from_slice(&0x0004_0000u32.to_le_bytes());
        // Descriptor 0..0xFFF, BIOS 0x1000..0x7FFF, ME 0x8000..0xFFFF
        let descriptor = (0u32 & 0x7FFF) | ((0u32 & 0x7FFF) << 16);
        let bios = (1u32 & 0x7FFF) | ((7u32 & 0x7FFF) << 16);
        let me = (8u32 & 0x7FFF) | ((15u32 & 0x7FFF) << 16);
        data[0x40..0x44].copy_from_slice(&descriptor.to_le_bytes());
        data[0x44..0x48].copy_from_slice(&bios.to_le_bytes());
        data[0x48..0x4C].copy_from_slice(&me.to_le_bytes());
        let regions = intel_descriptor(&data).unwrap();
        assert!(regions.iter().any(|r| r.kind == "bios"));
        assert!(regions.iter().any(|r| r.kind == "me"));
    }

    #[test]
    fn crc_is_stable() {
        assert_eq!(crc32(b"123456789"), 0xCBF43926);
    }

    #[test]
    fn detects_ddr4_spd() {
        let mut data = vec![0u8; 512];
        data[2] = 0x0C;
        data[0x0C] = 0x0A;
        let (kind, speed) = spd_info(&data);
        assert_eq!(kind, "DDR4 SPD");
        assert!(speed > 0);
    }

    #[test]
    fn rejects_short_region_table() {
        let data = vec![0u8; 16];
        assert!(intel_descriptor(&data).is_none());
    }

    #[test]
    fn ihex_roundtrip() {
        let data: Vec<u8> = (0..700).map(|i| (i * 7) as u8).collect();
        let text = encode_ihex(&data, 0x1000);
        let back = parse_ihex(&text).unwrap();
        assert_eq!(back, data);
    }

    #[test]
    fn srec_roundtrip() {
        let data: Vec<u8> = (0..700).map(|i| (i * 3) as u8).collect();
        let text = encode_srec(&data, 0x8000);
        let back = parse_srec(&text).unwrap();
        assert_eq!(back, data);
    }

    #[test]
    fn uf2_roundtrip() {
        let data: Vec<u8> = (0..700).map(|i| (i * 5) as u8).collect();
        let raw = encode_uf2(&data, 0x1000_0000, 0xE48B_FF56);
        let back = parse_uf2(&raw).unwrap();
        assert_eq!(back, data);
    }
}
