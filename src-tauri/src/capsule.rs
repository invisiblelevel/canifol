use serde::Serialize;
use sha2::{Digest, Sha256};
use std::path::Path;

const MAX_CAPSULE_BYTES: u64 = 512 * 1024 * 1024;

// Standard UEFI Capsule GUID (little-endian raw bytes):
// {3B6686BD-0D76-4030-B70E-B5519E2FC5A0}
const EFI_CAPSULE_GUID: [u8; 16] = [
    0xBD, 0x86, 0x66, 0x3B, 0x76, 0x0D, 0x30, 0x40,
    0xB7, 0x0E, 0xB5, 0x51, 0x9E, 0x2F, 0xC5, 0xA0,
];

// Common AMI Aptio Capsule GUID (little-endian raw bytes):
// {4A67B082-0A4C-4182-B637-094D54025654}
const AMI_APTIO_CAPSULE_GUID: [u8; 16] = [
    0x4A, 0x67, 0xB0, 0x82, 0x0A, 0x4C, 0x41, 0x82,
    0xB6, 0x37, 0x09, 0x4D, 0x54, 0x02, 0x56, 0x54,
];

#[derive(Serialize, Clone, Debug)]
pub struct CapsuleInspectResult {
    pub detected: bool,
    pub container_kind: String,
    pub payload_offset: usize,
    pub payload_size: usize,
    pub has_ifd: bool,
    pub partial_bios_only: bool,
    pub flash_standard_match: bool,
    pub warnings: Vec<String>,
}

#[derive(Serialize, Clone, Debug)]
pub struct CapsuleExtractResult {
    pub output: String,
    pub container_kind: String,
    pub payload_offset: usize,
    pub bytes: u64,
    pub sha256: String,
    pub partial_bios_only: bool,
    pub warnings: Vec<String>,
}

fn u32_at(data: &[u8], off: usize) -> Option<u32> {
    let end = off.checked_add(4)?;
    data.get(off..end)
        .map(|b| u32::from_le_bytes([b[0], b[1], b[2], b[3]]))
}

fn sha256_hex(data: &[u8]) -> String {
    let digest = Sha256::digest(data);
    digest.iter().map(|b| format!("{:02x}", b)).collect()
}

fn is_standard_spi_size(size: usize) -> bool {
    const SIZES: &[usize] = &[
        512 * 1024,
        1024 * 1024,
        2 * 1024 * 1024,
        4 * 1024 * 1024,
        8 * 1024 * 1024,
        16 * 1024 * 1024,
        32 * 1024 * 1024,
        64 * 1024 * 1024,
    ];
    SIZES.contains(&size)
}

/// Finds the start of an Intel Flash Descriptor image (`5A A5 F0 0F` at `image_start + 0x10`).
fn find_shifted_ifd(data: &[u8]) -> Option<usize> {
    let needle = [0x5Au8, 0xA5, 0xF0, 0x0F];
    let limit = data.len().saturating_sub(4).min(16 * 1024 * 1024);
    let mut pos = 0usize;
    while pos <= limit {
        if let Some(rel) = data[pos..limit].windows(4).position(|w| w == needle) {
            let sig_pos = pos + rel;
            if sig_pos >= 0x10 {
                let candidate = sig_pos - 0x10;
                // Ignore if already at offset 0 (plain SPI image, not a capsule).
                if candidate > 0 {
                    return Some(candidate);
                }
            }
            pos = sig_pos + 1;
        } else {
            break;
        }
    }
    None
}

/// Tries to read total SPI image length from FLMAP1 / component density if valid.
fn descriptor_declared_size(data: &[u8], ifd_start: usize) -> Option<usize> {
    if data.len() < ifd_start + 0x20 {
        return None;
    }
    // FLMAP1 sits at +0x18 inside descriptor when present; component densities are
    // also often in FLCOMP (+0x20) or derived from region limits. Keep conservative
    // bounds so malformed headers never trim valid dumps.
    let flmap0 = u32_at(data, ifd_start + 0x14)?;
    let mut region_base = (((flmap0 >> 16) & 0xFF) as usize) * 16;
    if !(0x20..=0x200).contains(&region_base) {
        region_base = 0x40;
    }
    let mut max_end = 0usize;
    for i in 0..7 {
        let Some(val) = u32_at(data, ifd_start + region_base + i * 4) else {
            break;
        };
        let base = ((val & 0x7FFF) as usize) << 12;
        let limit = (((val >> 16) & 0x7FFF) as usize) << 12;
        if base < limit && limit > 0 {
            let end = limit + 0x1000;
            if end > max_end {
                max_end = end;
            }
        }
    }
    if max_end > 0 && max_end <= data.len().saturating_sub(ifd_start) {
        Some(max_end)
    } else {
        None
    }
}

/// Finds a UEFI Firmware Volume Header (`_FVH` at `vol_start + 0x28`).
fn find_fvh_volume(data: &[u8]) -> Option<usize> {
    let needle = b"_FVH";
    let limit = data.len().saturating_sub(4).min(32 * 1024 * 1024);
    let mut pos = 0usize;
    while pos <= limit {
        if let Some(rel) = data[pos..limit].windows(4).position(|w| w == needle) {
            let sig_pos = pos + rel;
            if sig_pos >= 0x28 {
                let vol_start = sig_pos - 0x28;
                if vol_start > 0 {
                    return Some(vol_start);
                }
            }
            pos = sig_pos + 1;
        } else {
            break;
        }
    }
    None
}

pub fn analyze_capsule_bytes(data: &[u8]) -> CapsuleInspectResult {
    let mut warnings = Vec::new();
    if data.len() < 32 {
        return CapsuleInspectResult {
            detected: false,
            container_kind: "None".into(),
            payload_offset: 0,
            payload_size: data.len(),
            has_ifd: false,
            partial_bios_only: false,
            flash_standard_match: is_standard_spi_size(data.len()),
            warnings,
        };
    }

    let has_efi_guid = data.len() >= 28 && data[0..16] == EFI_CAPSULE_GUID;
    let has_ami_guid = data.len() >= 28 && data[0..16] == AMI_APTIO_CAPSULE_GUID;

    if let Some(ifd_off) = find_shifted_ifd(data) {
        let declared = descriptor_declared_size(data, ifd_off);
        let payload_size = declared.unwrap_or(data.len() - ifd_off);
        let trailing = data.len().saturating_sub(ifd_off + payload_size);
        let kind = if has_ami_guid {
            "AMI Aptio Capsule (with IFD)"
        } else if has_efi_guid {
            "UEFI Capsule (with IFD)"
        } else {
            "Shifted Intel SPI Image"
        };

        if trailing > 0 {
            warnings.push(format!(
                "После конца образа по дескриптору обнаружен хвост {} байт (подпись/метаданные) — он будет отрезан.",
                trailing
            ));
        }

        let std_match = is_standard_spi_size(payload_size);
        if !std_match {
            warnings.push(format!(
                "Размер извлечённого образа {} байт не совпадает со стандартным объёмом SPI-флешки.",
                payload_size
            ));
        }

        return CapsuleInspectResult {
            detected: true,
            container_kind: kind.into(),
            payload_offset: ifd_off,
            payload_size,
            has_ifd: true,
            partial_bios_only: false,
            flash_standard_match: std_match,
            warnings,
        };
    }

    // Check explicit capsule header size if GUID matched.
    if has_efi_guid || has_ami_guid {
        let header_size = u32_at(data, 16).unwrap_or(0) as usize;
        if header_size >= 28 && header_size < data.len() {
            let payload_size = data.len() - header_size;
            let has_fvh = data[header_size..]
                .windows(4)
                .take(1024 * 1024)
                .any(|w| w == b"_FVH");
            let std_match = is_standard_spi_size(payload_size);
            if !std_match {
                warnings.push(
                    "Капсула может содержать только BIOS-регион, а не полный дамп флешки (IFD не найден). Не шей поверх всего чипа без проверки размера!".into(),
                );
            }
            return CapsuleInspectResult {
                detected: true,
                container_kind: if has_ami_guid {
                    "AMI Aptio Capsule"
                } else {
                    "UEFI Capsule"
                }
                .into(),
                payload_offset: header_size,
                payload_size,
                has_ifd: false,
                partial_bios_only: has_fvh || !std_match,
                flash_standard_match: std_match,
                warnings,
            };
        }
    }

    // Fallback: shifted UEFI volume header (_FVH) without IFD.
    if let Some(vol_off) = find_fvh_volume(data) {
        let payload_size = data.len() - vol_off;
        let std_match = is_standard_spi_size(payload_size);
        warnings.push(
            "IFD не найден: извлекается блок с UEFI-томом (_FVH). Перед прошивкой проверь, полный ли это образ или только BIOS-регион.".into(),
        );
        return CapsuleInspectResult {
            detected: true,
            container_kind: "UEFI Volume Container (_FVH)".into(),
            payload_offset: vol_off,
            payload_size,
            has_ifd: false,
            partial_bios_only: true,
            flash_standard_match: std_match,
            warnings,
        };
    }

    CapsuleInspectResult {
        detected: false,
        container_kind: "None".into(),
        payload_offset: 0,
        payload_size: data.len(),
        has_ifd: false,
        partial_bios_only: false,
        flash_standard_match: is_standard_spi_size(data.len()),
        warnings,
    }
}

fn write_atomic(path: &str, data: &[u8]) -> Result<(), String> {
    let target = Path::new(path);
    let parent = target.parent().unwrap_or_else(|| Path::new("."));
    if !parent.exists() {
        return Err(format!("Папка назначения не существует: {}", parent.display()));
    }
    let tmp = parent.join(format!(".canifol_capsule_{}.tmp", std::process::id()));
    std::fs::write(&tmp, data).map_err(|e| format!("Ошибка записи: {}", e))?;
    if target.exists() {
        std::fs::remove_file(target).map_err(|e| format!("Не удалось заменить файл: {}", e))?;
    }
    std::fs::rename(&tmp, target).map_err(|e| {
        let _ = std::fs::remove_file(&tmp);
        format!("Не удалось сохранить файл: {}", e)
    })?;
    Ok(())
}

#[tauri::command]
pub async fn inspect_bios_capsule(path: String) -> Result<CapsuleInspectResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let meta = std::fs::metadata(&path).map_err(|e| format!("Не удалось открыть файл: {}", e))?;
        if !meta.is_file() {
            return Err("Это не файл".into());
        }
        if meta.len() > MAX_CAPSULE_BYTES {
            return Err("Файл слишком большой".into());
        }
        let data = std::fs::read(&path).map_err(|e| format!("Ошибка чтения: {}", e))?;
        Ok(analyze_capsule_bytes(&data))
    })
    .await
    .map_err(|e| format!("Capsule inspect failed: {}", e))?
}

#[tauri::command]
pub async fn extract_bios_from_capsule(
    path: String,
    out_path: String,
    confirm: String,
) -> Result<CapsuleExtractResult, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if confirm.trim() != "CONFIRM" {
            return Err("Для извлечения образа введите CONFIRM".into());
        }
        if Path::new(&out_path) == Path::new(&path) {
            return Err("Укажите другой выходной файл (исходная капсула не перезаписывается)".into());
        }
        let meta = std::fs::metadata(&path).map_err(|e| format!("Не удалось открыть файл: {}", e))?;
        if !meta.is_file() {
            return Err("Это не файл".into());
        }
        if meta.len() > MAX_CAPSULE_BYTES {
            return Err("Файл слишком большой".into());
        }
        let data = std::fs::read(&path).map_err(|e| format!("Ошибка чтения: {}", e))?;
        let info = analyze_capsule_bytes(&data);
        if !info.detected {
            return Err("Заголовок капсулы или смещённый образ BIOS/IFD не обнаружены".into());
        }
        let end = info
            .payload_offset
            .checked_add(info.payload_size)
            .ok_or("Некорректный размер образа")?;
        if end > data.len() || info.payload_offset >= end {
            return Err("Некорректные границы извлекаемого образа".into());
        }
        let extracted = &data[info.payload_offset..end];
        write_atomic(&out_path, extracted)?;
        let readback = std::fs::read(&out_path).map_err(|e| format!("Проверка записи: {}", e))?;
        if readback != extracted {
            let _ = std::fs::remove_file(&out_path);
            return Err("Проверка записи не пройдена, файл удалён".into());
        }
        Ok(CapsuleExtractResult {
            output: out_path,
            container_kind: info.container_kind,
            payload_offset: info.payload_offset,
            bytes: extracted.len() as u64,
            sha256: sha256_hex(extracted),
            partial_bios_only: info.partial_bios_only,
            warnings: info.warnings,
        })
    })
    .await
    .map_err(|e| format!("Capsule extract failed: {}", e))?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_shifted_ifd_and_strips_header() {
        let image_size = 512 * 1024usize;
        let header_len = 0x200usize;
        let mut buf = vec![0xAAu8; header_len + image_size];
        // Shifted IFD signature at header_len + 0x10
        buf[header_len + 0x10..header_len + 0x14].copy_from_slice(&[0x5A, 0xA5, 0xF0, 0x0F]);
        buf[header_len + 0x200] = 0xDE;
        buf[header_len + 0x201] = 0xAD;

        let res = analyze_capsule_bytes(&buf);
        assert!(res.detected);
        assert!(res.has_ifd);
        assert_eq!(res.payload_offset, header_len);
        assert_eq!(res.payload_size, image_size);
        assert!(res.flash_standard_match);
    }

    #[test]
    fn detects_efi_capsule_with_fvh() {
        let mut buf = vec![0xFFu8; 64 * 1024];
        buf[0..16].copy_from_slice(&EFI_CAPSULE_GUID);
        buf[16..20].copy_from_slice(&0x100u32.to_le_bytes());
        // _FVH at vol_start + 0x28 -> vol_start = 0x200
        buf[0x200 + 0x28..0x200 + 0x2C].copy_from_slice(b"_FVH");

        let res = analyze_capsule_bytes(&buf);
        assert!(res.detected);
        assert_eq!(res.payload_offset, 0x100);
        assert!(res.partial_bios_only);
    }

    #[test]
    fn plain_dump_is_not_treated_as_capsule() {
        let buf = vec![0xFFu8; 1024];
        let res = analyze_capsule_bytes(&buf);
        assert!(!res.detected);
    }
}