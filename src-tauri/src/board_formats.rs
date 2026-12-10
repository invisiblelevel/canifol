//! Extra boardview parsers used by the desktop/Android viewer.
//!
//! These are deliberately small and defensive: a damaged file must produce a
//! useful partial board (or a clear error), never a panic. Coordinates are
//! normalised to millimetres before they reach the UI.

use crate::boardview::{
    BoardData, BoardPin, BoardPoint, BoardPolygon, BoardTrack, BoardVia,
};
use crate::gencad_parser::{GenCadComponent, GenCadLine, GenCadPad};
use quick_xml::events::Event;
use quick_xml::Reader;
use serde_json::Value;
use std::collections::{BTreeMap, HashMap};

const MIL: f64 = 0.0254;

fn num(s: &str) -> Option<f64> {
    let s = s.trim().trim_end_matches(',');
    let v = s.replace(',', ".").parse::<f64>().ok()?;
    v.is_finite().then_some(v)
}

fn to_mm(v: f64, scale: f64) -> f64 {
    v * scale
}

fn auto_scale(values: &[f64]) -> f64 {
    let max = values.iter().fold(0.0f64, |m, v| m.max(v.abs()));
    // TestLink/ASC files in the wild are either inches (small numbers) or mils.
    // Anything already in millimetres is usually in the tens/hundreds too, so
    // only use the inch branch when the whole board is tiny.
    if max > 0.0 && max < 40.0 {
        25.4
    } else if max > 0.0 && max < 50_000.0 {
        MIL
    } else {
        1.0
    }
}

fn line(x1: f64, y1: f64, x2: f64, y2: f64, layer: &str) -> GenCadLine {
    GenCadLine { x1, y1, x2, y2, layer: layer.to_string() }
}

fn outline_lines(points: &[(f64, f64)], layer: &str) -> Vec<GenCadLine> {
    let mut out = Vec::new();
    if points.len() < 2 {
        return out;
    }
    for w in points.windows(2) {
        if (w[0].0 - w[1].0).abs() > 1e-9 || (w[0].1 - w[1].1).abs() > 1e-9 {
            out.push(line(w[0].0, w[0].1, w[1].0, w[1].1, layer));
        }
    }
    if points.first() != points.last() {
        let a = points[0];
        let b = *points.last().unwrap();
        out.push(line(b.0, b.1, a.0, a.1, layer));
    }
    out
}

fn component_from_pins(
    ref_name: &str,
    pins: &[BoardPin],
    layer: &str,
    device: &str,
) -> Option<GenCadComponent> {
    let mut min_x = f64::INFINITY;
    let mut min_y = f64::INFINITY;
    let mut max_x = f64::NEG_INFINITY;
    let mut max_y = f64::NEG_INFINITY;
    for p in pins.iter().filter(|p| p.name.starts_with(&format!("{}.", ref_name))) {
        min_x = min_x.min(p.x);
        min_y = min_y.min(p.y);
        max_x = max_x.max(p.x);
        max_y = max_y.max(p.y);
    }
    if !min_x.is_finite() {
        return None;
    }
    let pad = 0.3;
    let min_w = 1.2;
    let (mut x1, mut y1, mut x2, mut y2) =
        (min_x - pad, min_y - pad, max_x + pad, max_y + pad);
    if x2 - x1 < min_w {
        let c = (x1 + x2) / 2.0;
        x1 = c - min_w / 2.0;
        x2 = c + min_w / 2.0;
    }
    if y2 - y1 < min_w {
        let c = (y1 + y2) / 2.0;
        y1 = c - min_w / 2.0;
        y2 = c + min_w / 2.0;
    }
    Some(GenCadComponent {
        ref_name: ref_name.to_string(),
        x: (x1 + x2) / 2.0,
        y: (y1 + y2) / 2.0,
        shape: device.to_string(),
        layer: layer.to_string(),
        bounds_x1: x1,
        bounds_y1: y1,
        bounds_x2: x2,
        bounds_y2: y2,
        rotation: 0.0,
        mirror: false,
        device: device.to_string(),
    })
}

fn pad_from_pin(pin: &BoardPin, shape: &str) -> GenCadPad {
    let r = 0.35;
    GenCadPad {
        shape: shape.to_string(),
        x1: pin.x - r,
        y1: pin.y - r,
        x2: pin.x + r,
        y2: pin.y + r,
        layer: if pin.side == "bottom" { "BOTTOM".into() } else { "TOP".into() },
    }
}

fn side_name(bottom: bool) -> String {
    if bottom { "bottom".into() } else { "top".into() }
}

fn layer_name(bottom: bool) -> String {
    if bottom { "BOTTOM".into() } else { "TOP".into() }
}

// ==========================================================================
// Test_Link family: ASC, BV, BVR ASCII, CST, GR, F2B and classic BRD
// ==========================================================================

const OUTLINE_MARKERS: &[&str] = &["format:", "outline:", "[format]", "[outline]"];
const PART_MARKERS: &[&str] = &[
    "parts:", "pins1:", "components:", "[components]", "[parts]",
];
const PIN_MARKERS: &[&str] = &["pins:", "pins2:", "[pins]"];
const NAIL_MARKERS: &[&str] = &["nails:", "testpoints:", "[nails]", "[testpoints]"];

fn starts_any(line: &str, markers: &[&str]) -> bool {
    let low = line.trim().to_ascii_lowercase();
    markers.iter().any(|m| low.starts_with(m))
}

fn block_end(lines: &[&str], start: usize) -> usize {
    let mut end = start + 1;
    while end < lines.len() {
        if starts_any(lines[end], OUTLINE_MARKERS)
            || starts_any(lines[end], PART_MARKERS)
            || starts_any(lines[end], PIN_MARKERS)
            || starts_any(lines[end], NAIL_MARKERS)
        {
            break;
        }
        end += 1;
    }
    end
}

pub fn looks_like_testlink(text: &str) -> bool {
    let head: String = text.chars().take(16_384).collect();
    let low = head.to_ascii_lowercase();
    let hits = [
        "format:", "parts:", "pins:", "pins1:", "pins2:", "components:",
        "nails:", "testpoints:", "var_data:", "[format]", "[components]",
    ]
    .iter()
    .filter(|m| low.contains(**m))
    .count();
    hits >= 2
}

pub fn parse_testlink(text: &str, format: &str) -> Result<BoardData, String> {
    let lines: Vec<&str> = text.lines().map(str::trim).filter(|l| !l.is_empty()).collect();
    if lines.is_empty() {
        return Err("пустой файл".into());
    }

    let mut outline: Vec<(f64, f64)> = Vec::new();
    let mut parts_raw: Vec<(String, u32, usize)> = Vec::new();
    let mut pins_raw: Vec<(f64, f64, i64, usize, String)> = Vec::new();
    let mut nails_raw: Vec<(f64, f64, bool, String, i64)> = Vec::new();

    let mut i = 0;
    while i < lines.len() {
        let line = lines[i];
        if starts_any(line, OUTLINE_MARKERS) {
            let end = block_end(&lines, i);
            for row in &lines[i + 1..end] {
                let t: Vec<&str> = row.split_whitespace().collect();
                if t.len() >= 2 {
                    if let (Some(x), Some(y)) = (num(t[0]), num(t[1])) {
                        outline.push((x, y));
                    }
                }
            }
            i = end;
            continue;
        }
        if starts_any(line, PART_MARKERS) {
            let end = block_end(&lines, i);
            for row in &lines[i + 1..end] {
                let t: Vec<&str> = row.split_whitespace().collect();
                if t.len() >= 3 {
                    if let (Some(kind), Some(count)) = (t[1].parse::<u32>().ok(), t[2].parse::<usize>().ok()) {
                        parts_raw.push((t[0].to_string(), kind, count));
                    }
                }
            }
            i = end;
            continue;
        }
        if starts_any(line, PIN_MARKERS) {
            let end = block_end(&lines, i);
            for row in &lines[i + 1..end] {
                let t: Vec<&str> = row.split_whitespace().collect();
                if t.len() < 4 {
                    continue;
                }
                let (Some(x), Some(y)) = (num(t[0]), num(t[1])) else { continue };
                let probe = t[2].parse::<i64>().unwrap_or(0);
                let part = t[3].parse::<usize>().unwrap_or(0);
                let net = t.get(4).unwrap_or(&"").to_string();
                pins_raw.push((x, y, probe, part, net));
            }
            i = end;
            continue;
        }
        if starts_any(line, NAIL_MARKERS) {
            let end = block_end(&lines, i);
            for row in &lines[i + 1..end] {
                let t: Vec<&str> = row.split_whitespace().collect();
                if t.len() < 5 {
                    continue;
                }
                let (Some(x), Some(y)) = (num(t[1]), num(t[2])) else { continue };
                let side = t[3].parse::<u32>().unwrap_or(1);
                nails_raw.push((x, y, side == 1, t[4].to_string(), t[0].trim_start_matches('$').parse::<i64>().unwrap_or(0)));
            }
            i = end;
            continue;
        }
        // Some .asc files use "Part U1 (T)" + pin rows.
        if line.starts_with("Part ") {
            let t: Vec<&str> = line.split_whitespace().collect();
            if t.len() >= 2 {
                let bottom = t.get(2).map(|s| !s.contains('T')).unwrap_or(false);
                let ref_name = t[1].to_string();
                parts_raw.push((ref_name.clone(), if bottom { 2 } else { 1 }, 0));
                let part_idx = parts_raw.len();
                let mut j = i + 1;
                while j < lines.len()
                    && !lines[j].starts_with("Part ")
                    && !starts_any(lines[j], OUTLINE_MARKERS)
                    && !starts_any(lines[j], PART_MARKERS)
                    && !starts_any(lines[j], PIN_MARKERS)
                    && !starts_any(lines[j], NAIL_MARKERS)
                {
                    let p: Vec<&str> = lines[j].split_whitespace().collect();
                    if p.len() >= 6 {
                        if let (Some(x), Some(y)) = (num(p[2]), num(p[3])) {
                            pins_raw.push((x, y, 0, part_idx, p[5].to_string()));
                        }
                    }
                    j += 1;
                }
                i = j;
                continue;
            }
        }
        i += 1;
    }

    if pins_raw.is_empty() && nails_raw.is_empty() {
        return Err("не найдено ни одного пина или тестовой точки".into());
    }

    let mut all_values: Vec<f64> = outline.iter().flat_map(|(x, y)| [*x, *y]).collect();
    for (x, y, ..) in &pins_raw {
        all_values.push(*x);
        all_values.push(*y);
    }
    for (x, y, ..) in &nails_raw {
        all_values.push(*x);
        all_values.push(*y);
    }
    let scale = auto_scale(&all_values);

    let mut board = BoardData::empty(format);
    board.lines = outline_lines(
        &outline.iter().map(|(x, y)| (to_mm(*x, scale), to_mm(*y, scale))).collect::<Vec<_>>(),
        "BOARD",
    );

    let mut pin_counters: HashMap<String, usize> = HashMap::new();
    for (name, _kind, _) in &parts_raw {
        pin_counters.entry(name.clone()).or_insert(0);
    }

    // Nails are the only place some Test_Link files carry the net for a pin.
    let mut nail_nets: HashMap<i64, String> = HashMap::new();
    for (_, _, _, net, probe) in &nails_raw {
        if *probe != 0 && !net.is_empty() {
            nail_nets.insert(*probe, net.clone());
        }
    }

    let mut by_part: BTreeMap<usize, Vec<BoardPin>> = BTreeMap::new();
    for (x, y, probe, part, net) in &pins_raw {
        let part_idx = part.saturating_sub(1);
        let ref_name = parts_raw
            .get(part_idx)
            .map(|(n, _, _)| n.clone())
            .unwrap_or_else(|| format!("P{}", part));
        let counter = pin_counters.entry(ref_name.clone()).or_insert(0);
        *counter += 1;
        let mut resolved_net = if net == "UNCONNECTED" || net == "N/C" || net == "0" { String::new() } else { net.clone() };
        if resolved_net.is_empty() {
            if let Some(n) = nail_nets.get(probe) {
                resolved_net = n.clone();
            }
        }
        let pin = BoardPin {
            name: format!("{}.{}", ref_name, *counter),
            x: to_mm(*x, scale),
            y: to_mm(*y, scale),
            net: resolved_net,
            side: side_name(parts_raw.get(part_idx).map(|(_, k, _)| *k == 2 || *k >= 8).unwrap_or(false)),
        };
        by_part.entry(part_idx).or_default().push(pin);
    }

    for (part_idx, pins) in &by_part {
        board.pins.extend(pins.iter().cloned());
        let (ref_name, kind, _) = parts_raw
            .get(*part_idx)
            .cloned()
            .unwrap_or_else(|| (format!("P{}", part_idx + 1), 1, 0));
        let bottom = kind == 2 || kind >= 8;
        if let Some(c) = component_from_pins(&ref_name, &board.pins, &layer_name(bottom), "") {
            board.components.push(c);
        }
        for p in pins {
            board.pads.push(pad_from_pin(p, "RECT"));
        }
    }

    for (x, y, bottom, net, _probe) in nails_raw {
        board.vias.push(BoardVia {
            x: to_mm(x, scale),
            y: to_mm(y, scale),
            radius: 0.35,
            drill: 0.2,
            layer_from: layer_name(bottom),
            layer_to: layer_name(!bottom),
            net,
        });
    }

    Ok(board)
}

// ==========================================================================
// OpenBoardView CAD / CPD
// ==========================================================================

pub fn looks_like_openboardview_cad(text: &str) -> bool {
    let head = &text[..text.len().min(8192)];
    (head.contains("COMP") && head.contains("C_PIN"))
        || head.contains("###Board Information")
        || head.contains("# CPD")
}

pub fn parse_openboardview_cad(text: &str) -> Result<BoardData, String> {
    let mut board = BoardData::empty("cad");
    let mut current_net = String::new();
    let mut parts: BTreeMap<String, GenCadComponent> = BTreeMap::new();
    let mut pin_counters: HashMap<String, usize> = HashMap::new();
    let mut unit_scale = MIL;

    for raw in text.lines() {
        let row = raw.trim();
        if row.is_empty() || row.starts_with('#') {
            continue;
        }
        let t: Vec<&str> = row.split_whitespace().collect();
        if t.first().copied() == Some("B_UNITS") && t.len() >= 2 {
            let u = t[1].to_ascii_lowercase();
            unit_scale = if u.starts_with("inch") {
                25.4
            } else if u.starts_with("mm") || u.starts_with("millimeter") {
                1.0
            } else {
                MIL
            };
            continue;
        }
        match t.first().copied().unwrap_or("") {
            "COMP" if t.len() >= 8 => {
                let name = t[1].to_string();
                let bottom = t[7] == "0" || t[7].eq_ignore_ascii_case("BOTTOM");
                parts.insert(
                    name.clone(),
                    GenCadComponent {
                        ref_name: name,
                        x: 0.0,
                        y: 0.0,
                        shape: String::new(),
                        layer: layer_name(bottom),
                        bounds_x1: 0.0,
                        bounds_y1: 0.0,
                        bounds_x2: 0.0,
                        bounds_y2: 0.0,
                        rotation: 0.0,
                        mirror: false,
                        device: String::new(),
                    },
                );
            }
            "C_PIN" if t.len() >= 6 => {
                let full = t[1];
                let (ref_name, pin_name) = full.split_once('-').unwrap_or((full, ""));
                let x = num(t[2]).map(|v| v * unit_scale);
                let y = num(t[3]).map(|v| v * unit_scale);
                let (Some(x), Some(y)) = (x, y) else { continue };
                let net = t.get(8).or_else(|| t.get(t.len() - 1)).unwrap_or(&"").trim_start_matches('/');
                let part = parts.entry(ref_name.to_string()).or_insert_with(|| GenCadComponent {
                    ref_name: ref_name.to_string(),
                    x,
                    y,
                    shape: String::new(),
                    layer: "TOP".into(),
                    bounds_x1: x,
                    bounds_y1: y,
                    bounds_x2: x,
                    bounds_y2: y,
                    rotation: 0.0,
                    mirror: false,
                    device: String::new(),
                });
                let bottom = part.layer.eq_ignore_ascii_case("BOTTOM");
                let counter = pin_counters.entry(ref_name.to_string()).or_insert(0);
                *counter += 1;
                let pin = BoardPin {
                    name: format!("{}.{}", ref_name, if pin_name.is_empty() { counter.to_string() } else { pin_name.to_string() }),
                    x,
                    y,
                    net: net.to_string(),
                    side: side_name(bottom),
                };
                board.pads.push(pad_from_pin(&pin, "RECT"));
                board.pins.push(pin);
            }
            "NET" if t.len() >= 2 => {
                current_net = t[1].trim_start_matches('/').to_string();
            }
            "N_VIA" if t.len() >= 5 => {
                let (Some(x), Some(y)) = (num(t[1]), num(t[2])) else { continue };
                let bottom = num(t[4]).unwrap_or(1.0) != 1.0;
                board.vias.push(BoardVia {
                    x: x * unit_scale,
                    y: y * unit_scale,
                    radius: 0.35,
                    drill: 0.2,
                    layer_from: layer_name(bottom),
                    layer_to: layer_name(!bottom),
                    net: current_net.clone(),
                });
            }
            "C_LINE" | "SEG" if t.len() >= 5 => {
                let nums: Vec<f64> = t.iter().filter_map(|v| num(v)).collect();
                if nums.len() >= 4 {
                    let net = t.iter().find(|v| v.starts_with('/')).unwrap_or(&"").trim_start_matches('/');
                    board.tracks.push(BoardTrack {
                        x1: nums[nums.len() - 4] * unit_scale,
                        y1: nums[nums.len() - 3] * unit_scale,
                        x2: nums[nums.len() - 2] * unit_scale,
                        y2: nums[nums.len() - 1] * unit_scale,
                        width: 0.2,
                        layer: "TOP".into(),
                        net: net.to_string(),
                    });
                }
            }
            _ => {}
        }
    }

    for (name, part) in parts {
        let comp = component_from_pins(&name, &board.pins, &part.layer, "");
        if let Some(c) = comp {
            board.components.push(GenCadComponent { device: part.device, ..c });
        }
    }
    if board.pins.is_empty() {
        return Err("CAD: не найдено пинов".into());
    }
    Ok(board)
}

// ==========================================================================
// BV2 pin list (CSV)
// ==========================================================================

fn csv_fields(line: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut cur = String::new();
    let mut quoted = false;
    let mut chars = line.chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            '"' if quoted && chars.peek() == Some(&'"') => {
                cur.push('"');
                chars.next();
            }
            '"' => quoted = !quoted,
            ',' if !quoted => {
                out.push(cur.trim().to_string());
                cur.clear();
            }
            _ => cur.push(c),
        }
    }
    out.push(cur.trim().to_string());
    out
}

pub fn looks_like_bv2(text: &str) -> bool {
    text.contains("#Layout#") || text.contains("#Pin#") || text.contains("#Nail#")
}

pub fn parse_bv2(text: &str) -> Result<BoardData, String> {
    let mut board = BoardData::empty("bv2");
    let mut section = "";
    let mut outline: Vec<(f64, f64)> = Vec::new();
    let mut parts: BTreeMap<String, GenCadComponent> = BTreeMap::new();
    let mut pin_counts: HashMap<String, usize> = HashMap::new();

    for raw in text.lines() {
        let row = raw.trim();
        if row.is_empty() {
            continue;
        }
        if row.starts_with('#') {
            section = row;
            continue;
        }
        let f = csv_fields(row);
        match section {
            "#Layout#" => {
                if let (Some(x), Some(y)) = (num(&f[0]), f.get(1).and_then(|v| num(v))) {
                    outline.push((x * 25.4, y * 25.4));
                }
            }
            "#Pin#" if f.len() >= 8 => {
                let name = f[0].clone();
                let bottom = f[1].to_ascii_uppercase().contains('B');
                let pin_no = if f[3].is_empty() { f[2].clone() } else { f[3].clone() };
                let x = num(&f[4]).unwrap_or(0.0) * 25.4;
                let y = num(&f[5]).unwrap_or(0.0) * 25.4;
                let net = f[7].trim_start_matches('/').to_string();
                let pin = BoardPin { name: format!("{}.{}", name, pin_no), x, y, net, side: side_name(bottom) };
                board.pads.push(pad_from_pin(&pin, "RECT"));
                board.pins.push(pin);
                pin_counts.entry(name.clone()).or_insert(0);
                let c = parts.entry(name.clone()).or_insert_with(|| GenCadComponent {
                    ref_name: name.clone(),
                    x,
                    y,
                    shape: String::new(),
                    layer: layer_name(bottom),
                    bounds_x1: x,
                    bounds_y1: y,
                    bounds_x2: x,
                    bounds_y2: y,
                    rotation: 0.0,
                    mirror: false,
                    device: String::new(),
                });
                c.bounds_x1 = c.bounds_x1.min(x);
                c.bounds_y1 = c.bounds_y1.min(y);
                c.bounds_x2 = c.bounds_x2.max(x);
                c.bounds_y2 = c.bounds_y2.max(y);
            }
            "#Nail#" if f.len() >= 8 => {
                let x = num(&f[1]).unwrap_or(0.0) * 25.4;
                let y = num(&f[2]).unwrap_or(0.0) * 25.4;
                let bottom = f[5].to_ascii_uppercase().contains('B');
                board.vias.push(BoardVia {
                    x,
                    y,
                    radius: 0.35,
                    drill: 0.2,
                    layer_from: layer_name(bottom),
                    layer_to: layer_name(!bottom),
                    net: f[7].to_string(),
                });
            }
            _ => {}
        }
    }

    board.lines = outline_lines(&outline, "BOARD");
    board.components = parts.into_values().collect();
    if board.pins.is_empty() && board.vias.is_empty() {
        return Err("BV2: нет пинов".into());
    }
    Ok(board)
}

// ==========================================================================
// KiCad .kicad_pcb
// ==========================================================================

#[derive(Debug, Clone)]
enum SExpr {
    Atom(String),
    List(Vec<SExpr>),
}

fn parse_sexpr(text: &str) -> Result<Vec<SExpr>, String> {
    let mut tokens: Vec<String> = Vec::new();
    let mut cur = String::new();
    let mut chars = text.chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            '"' => {
                while let Some(ch) = chars.next() {
                    if ch == '\\' {
                        if let Some(next) = chars.next() { cur.push(next); }
                    } else if ch == '"' {
                        break;
                    } else {
                        cur.push(ch);
                    }
                }
                tokens.push(format!("\u{1}{}", cur));
                cur.clear();
            }
            '(' | ')' => {
                if !cur.trim().is_empty() {
                    tokens.push(cur.trim().to_string());
                    cur.clear();
                }
                tokens.push(c.to_string());
            }
            c if c.is_whitespace() => {
                if !cur.trim().is_empty() {
                    tokens.push(cur.trim().to_string());
                    cur.clear();
                }
            }
            ';' => {
                while let Some(&ch) = chars.peek() {
                    chars.next();
                    if ch == '\n' { break; }
                }
            }
            _ => cur.push(c),
        }
    }
    if !cur.trim().is_empty() {
        tokens.push(cur.trim().to_string());
    }

    fn item(tokens: &[String], pos: &mut usize) -> Option<SExpr> {
        if *pos >= tokens.len() {
            return None;
        }
        if tokens[*pos] == "(" {
            *pos += 1;
            let mut list = Vec::new();
            while *pos < tokens.len() && tokens[*pos] != ")" {
                list.push(item(tokens, pos)?);
            }
            *pos += 1;
            Some(SExpr::List(list))
        } else if tokens[*pos] == ")" {
            *pos += 1;
            None
        } else {
            let atom = tokens[*pos].trim_start_matches('\u{1}').to_string();
            *pos += 1;
            Some(SExpr::Atom(atom))
        }
    }

    let mut pos = 0;
    let mut out = Vec::new();
    while pos < tokens.len() {
        if let Some(node) = item(&tokens, &mut pos) {
            out.push(node);
        }
    }
    Ok(out)
}

fn sexpr_head(node: &SExpr) -> Option<&str> {
    match node {
        SExpr::List(v) => v.first().and_then(|n| match n { SExpr::Atom(a) => Some(a.as_str()), _ => None }),
        _ => None,
    }
}

fn sexpr_atom(node: &SExpr) -> Option<&str> {
    match node { SExpr::Atom(a) => Some(a), _ => None }
}

fn sexpr_children<'a>(node: &'a SExpr, head: &str) -> impl Iterator<Item = &'a SExpr> {
    let mut result = Vec::new();
    if let SExpr::List(v) = node {
        for child in v.iter().skip(1) {
            if sexpr_head(child) == Some(head) {
                result.push(child);
            }
        }
    }
    result.into_iter()
}

fn sexpr_nums(node: &SExpr) -> Vec<f64> {
    match node {
        SExpr::List(v) => v.iter().filter_map(|n| sexpr_atom(n).and_then(num)).collect(),
        _ => Vec::new(),
    }
}

fn sexpr_str(node: &SExpr) -> String {
    match node {
        SExpr::Atom(a) => a.clone(),
        SExpr::List(v) => v.iter().skip(1).find_map(|n| sexpr_atom(n)).unwrap_or("").to_string(),
    }
}

pub fn looks_like_kicad(text: &str) -> bool {
    let head = &text[..text.len().min(4096)];
    head.contains("(kicad_pcb") || (head.contains("(footprint") && head.contains("(segment") && head.contains("(layer"))
}

pub fn parse_kicad(text: &str) -> Result<BoardData, String> {
    let nodes = parse_sexpr(text)?;
    let root = nodes.iter().find(|n| sexpr_head(n) == Some("kicad_pcb")).ok_or("KiCad: нет kicad_pcb")?;
    let mut board = BoardData::empty("kicad");

    let mut net_names: HashMap<String, String> = HashMap::new();
    for n in sexpr_children(root, "net") {
        if let SExpr::List(v) = n {
            if v.len() >= 3 {
                if let (Some(id), Some(name)) = (sexpr_atom(&v[1]), sexpr_atom(&v[2])) {
                    net_names.insert(id.to_string(), name.to_string());
                }
            }
        }
    }

    let mut comps: BTreeMap<String, GenCadComponent> = BTreeMap::new();
    let mut pin_counts: HashMap<String, usize> = HashMap::new();

    for fp in sexpr_children(root, "footprint").chain(sexpr_children(root, "module")) {
        let name = sexpr_str(fp);
        let mut fx = 0.0;
        let mut fy = 0.0;
        let mut frot = 0.0;
        let mut layer = "TOP".to_string();
        for ch in sexpr_children(fp, "at") {
            let n = sexpr_nums(ch);
            if n.len() >= 2 { fx = n[0]; fy = n[1]; }
            if n.len() >= 3 { frot = n[2]; }
        }
        for ch in sexpr_children(fp, "layer") {
            layer = if sexpr_str(ch).contains("B.") { "BOTTOM".into() } else { "TOP".into() };
        }
        let bottom = layer == "BOTTOM";
        let comp = comps.entry(name.clone()).or_insert_with(|| GenCadComponent {
            ref_name: name.clone(),
            x: fx,
            y: fy,
            shape: String::new(),
            layer: layer.clone(),
            bounds_x1: fx,
            bounds_y1: fy,
            bounds_x2: fx,
            bounds_y2: fy,
            rotation: frot,
            mirror: bottom,
            device: String::new(),
        });
        comp.x = fx; comp.y = fy; comp.rotation = frot;

        for pad in sexpr_children(fp, "pad") {
            let mut px = 0.0;
            let mut py = 0.0;
            let mut pw = 0.0;
            let mut ph = 0.0;
            let mut pin_net = String::new();
            let mut pad_layer = layer.clone();
            for ch in sexpr_children(pad, "at") {
                let n = sexpr_nums(ch);
                if n.len() >= 2 { px = n[0]; py = n[1]; }
            }
            for ch in sexpr_children(pad, "size") {
                let n = sexpr_nums(ch);
                if n.len() >= 2 { pw = n[0]; ph = n[1]; }
            }
            for ch in sexpr_children(pad, "layer").chain(sexpr_children(pad, "layers")) {
                let s = sexpr_str(ch);
                if s.contains("B.") { pad_layer = "BOTTOM".into(); }
            }
            for ch in sexpr_children(pad, "net") {
                if let SExpr::List(v) = ch {
                    if let Some(n) = v.iter().skip(1).find_map(|n| sexpr_atom(n)) {
                        pin_net = net_names.get(n).cloned().unwrap_or_else(|| n.to_string());
                    }
                }
            }
            // The pad offset is in footprint space; rotate it with the part.
            let rad = frot.to_radians();
            let ax = fx + px * rad.cos() - py * rad.sin();
            let ay = fy + px * rad.sin() + py * rad.cos();
            let dot = sexpr_children(pad, "drill").next().map(sexpr_nums).unwrap_or_default();
            let is_th = !dot.is_empty();
            let side = if is_th { "both".to_string() } else { side_name(bottom) };
            let pad_name = match pad {
                SExpr::List(v) => v.get(1).and_then(sexpr_atom).unwrap_or("1").to_string(),
                _ => "1".into(),
            };
            let pin = BoardPin { name: format!("{}.{}", name, pad_name), x: ax, y: ay, net: pin_net, side };
            board.pins.push(pin.clone());
            pin_counts.entry(name.clone()).or_insert(0);
            if pw > 0.0 && ph > 0.0 {
                let (w, h) = (pw / 2.0, ph / 2.0);
                board.pads.push(GenCadPad {
                    shape: format!("{}", match pad { SExpr::List(v) => v.get(2).and_then(sexpr_atom).unwrap_or(""), _ => "" }).to_uppercase(),
                    x1: ax - w, y1: ay - h, x2: ax + w, y2: ay + h,
                    layer: if pad_layer == "BOTTOM" { "BOTTOM".into() } else if is_th { "BOTH".into() } else { "TOP".into() },
                });
            }
            let c = comps.get_mut(&name).unwrap();
            c.bounds_x1 = c.bounds_x1.min(ax); c.bounds_y1 = c.bounds_y1.min(ay);
            c.bounds_x2 = c.bounds_x2.max(ax); c.bounds_y2 = c.bounds_y2.max(ay);
        }
    }

    for seg in sexpr_children(root, "segment") {
        let start = sexpr_children(seg, "start").next().map(sexpr_nums).unwrap_or_default();
        let end = sexpr_children(seg, "end").next().map(sexpr_nums).unwrap_or_default();
        let (Some(x1), Some(y1), Some(x2), Some(y2)) = (start.first().copied(), start.get(1).copied(), end.first().copied(), end.get(1).copied()) else { continue };
        let width = sexpr_children(seg, "width").next().map(sexpr_nums).and_then(|v| v.first().copied()).unwrap_or(0.2);
        let mut track_layer = "TOP".to_string();
        for ch in sexpr_children(seg, "layer") {
            let s = sexpr_str(ch);
            track_layer = if s.contains("B.") { "BOTTOM".into() } else if s.contains("F.") { "TOP".into() } else { s };
        }
        let mut net = String::new();
        for ch in sexpr_children(seg, "net") {
            if let SExpr::List(v) = ch {
                if let Some(id) = v.get(1).and_then(sexpr_atom) { net = net_names.get(id).cloned().unwrap_or_else(|| id.to_string()); }
            }
        }
        board.tracks.push(BoardTrack { x1, y1, x2, y2, width, layer: track_layer.clone(), net });
        board.lines.push(line(x1, y1, x2, y2, &track_layer));
    }

    for via in sexpr_children(root, "via") {
        let at = sexpr_children(via, "at").next().map(sexpr_nums).unwrap_or_default();
        let Some(x) = at.first().copied() else { continue };
        let Some(y) = at.get(1).copied() else { continue };
        let size = sexpr_children(via, "size").next().map(sexpr_nums).and_then(|v| v.first().copied()).unwrap_or(0.6);
        let drill = sexpr_children(via, "drill").next().map(sexpr_nums).and_then(|v| v.first().copied()).unwrap_or(0.3);
        let mut net = String::new();
        for ch in sexpr_children(via, "net") {
            if let SExpr::List(v) = ch {
                if let Some(id) = v.get(1).and_then(sexpr_atom) { net = net_names.get(id).cloned().unwrap_or_else(|| id.to_string()); }
            }
        }
        board.vias.push(BoardVia { x, y, radius: size / 2.0, drill, layer_from: "TOP".into(), layer_to: "BOTTOM".into(), net });
    }

    for gl in sexpr_children(root, "gr_line") {
        let start = sexpr_children(gl, "start").next().map(sexpr_nums).unwrap_or_default();
        let end = sexpr_children(gl, "end").next().map(sexpr_nums).unwrap_or_default();
        if let (Some(x1), Some(y1), Some(x2), Some(y2)) = (start.first(), start.get(1), end.first(), end.get(1)) {
            board.lines.push(line(*x1, *y1, *x2, *y2, "BOARD"));
        }
    }
    for zone in sexpr_children(root, "zone") {
        let mut layer = "TOP".to_string();
        for ch in sexpr_children(zone, "layer") { layer = sexpr_str(ch); }
        for poly in sexpr_children(zone, "polygon") {
            for pts in sexpr_children(poly, "pts") {
                let mut points = Vec::new();
                for xy in sexpr_children(pts, "xy") {
                    let n = sexpr_nums(xy);
                    if n.len() >= 2 { points.push(BoardPoint { x: n[0], y: n[1] }); }
                }
                if points.len() >= 3 {
                    board.polygons.push(BoardPolygon { points, layer: layer.clone(), net: String::new(), filled: true });
                }
            }
        }
    }

    board.components = comps.into_values().collect();
    if board.pins.is_empty() && board.tracks.is_empty() {
        return Err("KiCad: не найдено элементов".into());
    }
    Ok(board)
}

// ==========================================================================
// EAGLE XML .brd
// ==========================================================================

#[derive(Default, Clone)]
struct EaglePad {
    name: String,
    x: f64,
    y: f64,
    w: f64,
    h: f64,
    smd: bool,
}

pub fn looks_like_eagle(text: &str) -> bool {
    let head = &text[..text.len().min(4096)];
    head.contains("<eagle") && (head.contains("<board") || head.contains("<drawing"))
}

pub fn parse_eagle(text: &str) -> Result<BoardData, String> {
    let mut reader = Reader::from_str(text);
    reader.trim_text(true);
    let mut board = BoardData::empty("eagle");
    let mut packages: HashMap<String, Vec<EaglePad>> = HashMap::new();
    let mut pkg_name = String::new();
    let mut pkg_pads: Vec<EaglePad> = Vec::new();
    let mut in_package = false;
    let mut elements: Vec<(String, String, f64, f64, f64, bool)> = Vec::new();
    let mut net_by_pad: HashMap<(String, String), String> = HashMap::new();
    let mut signal = String::new();
    let mut buf = Vec::new();

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(e)) | Ok(Event::Empty(e)) => {
                match e.name().as_ref() {
                    b"package" => {
                        in_package = true;
                        pkg_pads.clear();
                        pkg_name.clear();
                        for a in e.attributes().flatten() {
                            if a.key.as_ref() == b"name" {
                                pkg_name = String::from_utf8_lossy(&a.value).to_string();
                            }
                        }
                    }
                    b"smd" | b"pad" if in_package => {
                        let mut p = EaglePad { smd: e.name().as_ref() == b"smd", ..Default::default() };
                        for a in e.attributes().flatten() {
                            let val = a.unescape_value().unwrap_or_default().to_string();
                            match a.key.as_ref() {
                                b"name" => p.name = val,
                                b"x" => p.x = val.parse().unwrap_or(0.0),
                                b"y" => p.y = val.parse().unwrap_or(0.0),
                                b"dx" | b"diameter" => p.w = val.parse().unwrap_or(0.8),
                                b"dy" => p.h = val.parse().unwrap_or(p.w),
                                _ => {}
                            }
                        }
                        if p.h == 0.0 { p.h = p.w; }
                        if p.w == 0.0 { p.w = 0.8; p.h = 0.8; }
                        pkg_pads.push(p);
                    }
                    b"element" => {
                        let mut name = String::new();
                        let mut package = String::new();
                        let mut x = 0.0;
                        let mut y = 0.0;
                        let mut rot = 0.0;
                        let mut mirror = false;
                        for a in e.attributes().flatten() {
                            let val = a.unescape_value().unwrap_or_default().to_string();
                            match a.key.as_ref() {
                                b"name" => name = val,
                                b"package" => package = val,
                                b"x" => x = val.parse().unwrap_or(0.0),
                                b"y" => y = val.parse().unwrap_or(0.0),
                                b"rot" => {
                                    let s = val.trim().to_string();
                                    mirror = s.starts_with('M') || s.starts_with('m');
                                    let r = s.trim_start_matches(|c: char| matches!(c, 'M' | 'm' | 'R' | 'r'));
                                    rot = r.parse().unwrap_or(0.0);
                                }
                                _ => {}
                            }
                        }
                        if !name.is_empty() {
                            elements.push((name, package, x, y, rot, mirror));
                        }
                    }
                    b"signal" => {
                        signal.clear();
                        for a in e.attributes().flatten() {
                            if a.key.as_ref() == b"name" {
                                signal = String::from_utf8_lossy(&a.value).to_string();
                            }
                        }
                    }
                    b"contactref" => {
                        let mut el = String::new();
                        let mut pad = String::new();
                        for a in e.attributes().flatten() {
                            let val = a.unescape_value().unwrap_or_default().to_string();
                            match a.key.as_ref() {
                                b"element" => el = val,
                                b"pad" => pad = val,
                                _ => {}
                            }
                        }
                        if !el.is_empty() && !pad.is_empty() && !signal.is_empty() {
                            net_by_pad.insert((el, pad), signal.clone());
                        }
                    }
                    b"wire" => {
                        let mut x1 = 0.0; let mut y1 = 0.0; let mut x2 = 0.0; let mut y2 = 0.0; let mut layer = 0;
                        for a in e.attributes().flatten() {
                            let val = a.unescape_value().unwrap_or_default().to_string();
                            match a.key.as_ref() {
                                b"x1" => x1 = val.parse().unwrap_or(0.0),
                                b"y1" => y1 = val.parse().unwrap_or(0.0),
                                b"x2" => x2 = val.parse().unwrap_or(0.0),
                                b"y2" => y2 = val.parse().unwrap_or(0.0),
                                b"layer" => layer = val.parse().unwrap_or(0),
                                _ => {}
                            }
                        }
                        if layer == 20 {
                            board.lines.push(line(x1, y1, x2, y2, "BOARD"));
                        } else if layer == 1 || layer == 16 {
                            let l = if layer == 1 { "TOP" } else { "BOTTOM" };
                            board.tracks.push(BoardTrack { x1, y1, x2, y2, width: 0.25, layer: l.into(), net: signal.clone() });
                        }
                    }
                    _ => {}
                }
            }
            Ok(Event::End(e)) => {
                if e.name().as_ref() == b"package" {
                    in_package = false;
                    if !pkg_name.is_empty() {
                        packages.insert(pkg_name.clone(), pkg_pads.clone());
                    }
                } else if e.name().as_ref() == b"signal" {
                    signal.clear();
                }
            }
            Ok(Event::Eof) => break,
            Err(e) => return Err(format!("Eagle XML: {}", e)),
            _ => {}
        }
        buf.clear();
    }

    for (name, package, ex, ey, rot, mirror) in elements {
        let rad = rot.to_radians();
        let bottom = mirror;
        let mut pins_for_comp = Vec::new();
        if let Some(list) = packages.get(&package) {
            for p in list {
                let lx = if mirror { -p.x } else { p.x };
                let ax = ex + lx * rad.cos() - p.y * rad.sin();
                let ay = ey + lx * rad.sin() + p.y * rad.cos();
                let net = net_by_pad.get(&(name.clone(), p.name.clone())).cloned().unwrap_or_default();
                let pin = BoardPin {
                    name: format!("{}.{}", name, p.name),
                    x: ax, y: ay, net,
                    side: if p.smd { side_name(bottom) } else { "both".to_string() },
                };
                board.pins.push(pin.clone());
                pins_for_comp.push(pin);
                let (w, h) = if p.smd { (p.w / 2.0, p.h / 2.0) } else { (p.w / 2.0, p.w / 2.0) };
                board.pads.push(GenCadPad {
                    shape: if p.smd { "RECT" } else { "CIRCLE" }.into(),
                    x1: ax - w, y1: ay - h, x2: ax + w, y2: ay + h,
                    layer: if p.smd && bottom { "BOTTOM" } else { "TOP" }.into(),
                });
            }
        }
        if let Some(c) = component_from_pins(&name, &board.pins, &layer_name(bottom), "") {
            board.components.push(GenCadComponent { rotation: rot, ..c });
        }
    }

    if board.pins.is_empty() {
        return Err("EAGLE: не найдено элементов".into());
    }
    Ok(board)
}

// ==========================================================================
// EasyEDA Standard JSON
// ==========================================================================

pub fn looks_like_easyeda(text: &str) -> bool {
    let head = &text[..text.len().min(8192)];
    (head.contains("\"docType\":\"3\"") || head.contains("\"docType\": \"3\"")) && head.contains("\"shape\"")
}

pub fn parse_easyeda(text: &str) -> Result<BoardData, String> {
    let root: Value = serde_json::from_str(text).map_err(|e| format!("EasyEDA JSON: {}", e))?;
    let shapes = root.get("shape").and_then(|v| v.as_array()).ok_or("EasyEDA: нет shape")?;
    let mut board = BoardData::empty("easyeda");
    const SCALE: f64 = 0.254;

    for item in shapes {
        let Some(s) = item.as_str() else { continue };
        if s.starts_with("LIB~") {
            let parts: Vec<&str> = s.split("#@$").collect();
            let head: Vec<&str> = parts[0].split('~').collect();
            let ex = head.get(1).and_then(|v| num(v)).unwrap_or(0.0) * SCALE;
            let ey = head.get(2).and_then(|v| num(v)).unwrap_or(0.0) * SCALE;
            let mut ref_name = String::new();
            let mut pads: Vec<(String, f64, f64, f64, f64, i32, String)> = Vec::new();
            for sub in &parts[1..] {
                let t: Vec<&str> = sub.split('~').collect();
                if t.first() == Some(&"TEXT") && t.len() >= 6 && t[1] == "P" {
                    ref_name = t.last().unwrap_or(&"").to_string();
                } else if t.first() == Some(&"PAD") && t.len() >= 10 {
                    let px = num(t[2]).unwrap_or(0.0) * SCALE;
                    let py = num(t[3]).unwrap_or(0.0) * SCALE;
                    let pw = num(t[4]).unwrap_or(0.0) * SCALE;
                    let ph = num(t[5]).unwrap_or(0.0) * SCALE;
                    let layer = t[6].parse::<i32>().unwrap_or(1);
                    pads.push((t[8].to_string(), px, py, pw, ph, layer, t[7].to_string()));
                }
            }
            if ref_name.is_empty() { ref_name = format!("U{}", board.components.len() + 1); }
            let bottom = pads.iter().any(|(_, _, _, _, _, l, _)| *l == 2);
            for (num, px, py, pw, ph, layer, net) in pads {
                let ax = ex + px;
                let ay = ey + py;
                let pin = BoardPin { name: format!("{}.{}", ref_name, num), x: ax, y: ay, net, side: if layer == 2 { "bottom".into() } else { "top".into() } };
                board.pins.push(pin.clone());
                board.pads.push(GenCadPad {
                    shape: "RECT".into(),
                    x1: ax - pw / 2.0, y1: ay - ph / 2.0, x2: ax + pw / 2.0, y2: ay + ph / 2.0,
                    layer: if layer == 2 { "BOTTOM" } else { "TOP" }.into(),
                });
            }
            if let Some(c) = component_from_pins(&ref_name, &board.pins, &layer_name(bottom), "") {
                board.components.push(c);
            }
        } else if s.starts_with("TRACK~") {
            let t: Vec<&str> = s.split('~').collect();
            if t.len() >= 5 {
                let width = num(t[1]).unwrap_or(0.0) * SCALE;
                let layer_num = t[2].parse::<i32>().unwrap_or(1);
                let net = t[3].to_string();
                let points: Vec<f64> = t[4].split_whitespace().filter_map(num).collect();
                let mut prev_point: Option<(f64, f64)> = None;
                for w in points.chunks(2) {
                    if w.len() < 2 { continue; }
                    let (x, y) = (w[0] * SCALE, w[1] * SCALE);
                    if layer_num == 10 {
                        if let Some((px, py)) = prev_point {
                            board.lines.push(line(px, py, x, y, "BOARD"));
                        }
                    } else if layer_num == 1 || layer_num == 2 {
                        if let Some((px, py)) = prev_point {
                            board.tracks.push(BoardTrack {
                                x1: px, y1: py, x2: x, y2: y,
                                width, layer: if layer_num == 2 { "BOTTOM".into() } else { "TOP".into() },
                                net: net.clone(),
                            });
                        }
                    }
                    prev_point = Some((x, y));
                }
            }
        }
    }
    if board.pins.is_empty() {
        return Err("EasyEDA: не найдено компонентов".into());
    }
    Ok(board)
}

// ==========================================================================
// IPC-D-356 / 356A netlist
// ==========================================================================

pub fn looks_like_ipc356(text: &str) -> bool {
    text.lines().take(60).any(|l| l.trim_start().starts_with("P  UNITS") || l.starts_with("317 ") || l.starts_with("327 "))
}

pub fn parse_ipc356(text: &str) -> Result<BoardData, String> {
    let mut board = BoardData::empty("ipc356");
    let mut scale = 0.00254; // CUST 0: 0.0001 inch in mm
    let mut aliases: HashMap<String, String> = HashMap::new();
    let mut comps: BTreeMap<String, GenCadComponent> = BTreeMap::new();

    for raw in text.lines() {
        if raw.starts_with("P  NNAME") {
            if let Some((a, b)) = raw[3..].trim().split_once(char::is_whitespace) {
                aliases.insert(a.trim().to_string(), b.trim().to_string());
            }
            continue;
        }
        if raw.starts_with("P  UNITS") {
            let u = raw.to_uppercase();
            scale = if u.contains("CUST 1") || u.contains("SI") || u.contains("MM") { 0.001 } else { 0.00254 };
            continue;
        }
        if raw.len() < 58 {
            continue;
        }
        let op = &raw[0..raw.len().min(3)];
        if !matches!(op, "317" | "327" | "017" | "027") {
            continue;
        }
        let raw_net = raw.get(3..17).unwrap_or("").trim().replace('?', " ");
        let net = if raw_net == "N/C" { String::new() } else { aliases.get(&raw_net).cloned().unwrap_or(raw_net) };
        let ref_name = raw.get(20..26).unwrap_or("").trim().to_string();
        if ref_name.is_empty() { continue; }
        let pin_name = raw.get(27..31).unwrap_or("").trim().to_string();
        let access = raw.get(38..41).unwrap_or("").trim();
        let x = raw.get(41..49).unwrap_or("").trim().trim_start_matches('X').parse::<f64>().unwrap_or(0.0) * scale;
        let y = raw.get(49..57).unwrap_or("").trim().trim_start_matches('Y').parse::<f64>().unwrap_or(0.0) * scale;
        let pw = raw.get(57..62).unwrap_or("").trim().trim_start_matches('X').parse::<f64>().unwrap_or(0.0) * scale;
        let ph = raw.get(62..67).unwrap_or("").trim().trim_start_matches('Y').parse::<f64>().unwrap_or(0.0) * scale;

        if ref_name.eq_ignore_ascii_case("VIA") {
            board.vias.push(BoardVia { x, y, radius: (pw / 2.0).max(0.2), drill: 0.2, layer_from: "TOP".into(), layer_to: "BOTTOM".into(), net });
            continue;
        }
        let side = if access == "A01" { "top" } else if access == "A00" { "both" } else { "bottom" };
        let pin = BoardPin { name: format!("{}.{}", ref_name, if pin_name.is_empty() { "1" } else { &pin_name }), x, y, net, side: side.to_string() };
        board.pins.push(pin.clone());
        board.pads.push(GenCadPad {
            shape: if ph == 0.0 { "CIRCLE" } else { "RECT" }.into(),
            x1: x - pw / 2.0, y1: y - (if ph == 0.0 { pw } else { ph }) / 2.0,
            x2: x + pw / 2.0, y2: y + (if ph == 0.0 { pw } else { ph }) / 2.0,
            layer: if side == "bottom" { "BOTTOM" } else { "TOP" }.into(),
        });
        let c = comps.entry(ref_name.clone()).or_insert_with(|| GenCadComponent {
            ref_name: ref_name.clone(), x, y, shape: String::new(),
            layer: if side == "bottom" { "BOTTOM" } else { "TOP" }.into(),
            bounds_x1: x, bounds_y1: y, bounds_x2: x, bounds_y2: y,
            rotation: 0.0, mirror: false, device: String::new(),
        });
        c.bounds_x1 = c.bounds_x1.min(x); c.bounds_y1 = c.bounds_y1.min(y);
        c.bounds_x2 = c.bounds_x2.max(x); c.bounds_y2 = c.bounds_y2.max(y);
    }
    board.components = comps.into_values().collect();
    if board.pins.is_empty() && board.vias.is_empty() {
        return Err("IPC-356: нет тестовых точек".into());
    }
    Ok(board)
}

#[cfg(test)]
mod tests {
    use super::*;

    const TESTLINK: &str = "\
var_data: 4 1 2 1
Format:
0 0
1000 0
1000 800
0 800
Parts:
U1 1 4
Pins:
10 20 1 1 GND
30 20 2 1 VCC
Nails:
1 10 20 1 GND
";

    #[test]
    fn testlink_pins_and_via() {
        let b = parse_testlink(TESTLINK, "brd").unwrap();
        assert_eq!(b.pins.len(), 2);
        assert_eq!(b.vias.len(), 1);
        assert_eq!(b.components.len(), 1);
        assert_eq!(b.lines.len(), 4);
        assert!((b.pins[0].x - 0.254).abs() < 1e-6);
    }

    #[test]
    fn testlink_nail_net_is_used_for_pin() {
        let text = "\
Format:\n0 0\n100 0\n100 100\n0 100\n\
Parts:\nU1 1 2\n\
Pins:\n10 20 7 1 \n30 20 8 1 \n\
Nails:\n7 10 20 1 GND\n8 30 20 1 VCC\n";
        let b = parse_testlink(text, "brd").unwrap();
        assert_eq!(b.pins.len(), 2);
        assert!(b.pins.iter().any(|p| p.net == "GND"));
        assert!(b.pins.iter().any(|p| p.net == "VCC"));
    }

    #[test]
    fn openboardview_cad_pins() {
        let text = "COMP U1 0 0 0 0 0 1\nC_PIN U1-1 1000 2000 0 1 0 0 /GND\nCOMP R2 0 0 0 0 0 0\nC_PIN R2-1 3000 2000 0 0 0 0 /VCC\n";
        let b = parse_openboardview_cad(text).unwrap();
        assert_eq!(b.pins.len(), 2);
        assert_eq!(b.components.len(), 2);
        assert!(b.pins.iter().any(|p| p.net == "GND"));
    }

    #[test]
    fn kicad_board() {
        let text = r#"(kicad_pcb (version 20240101) (net 0 "") (net 1 "GND")
            (footprint "R1" (layer "F.Cu") (at 10 20)
              (pad "1" smd roundrect (at 0 0) (size 2 1) (layers "F.Cu") (net 1 "GND")))
            (segment (start 10 20) (end 30 20) (width 0.25) (layer "F.Cu") (net 1))
            (via (at 30 20) (size 0.6) (drill 0.3) (layers "F.Cu" "B.Cu") (net 1)))"#;
        let b = parse_kicad(text).unwrap();
        assert_eq!(b.pins.len(), 1);
        assert_eq!(b.tracks.len(), 1);
        assert_eq!(b.vias.len(), 1);
        assert!((b.tracks[0].width - 0.25).abs() < 1e-9);
    }

    #[test]
    fn eagle_board() {
        let text = r#"<eagle><drawing><board><plain>
            <wire x1="0" y1="0" x2="20" y2="0" layer="20"/>
            <wire x1="20" y1="0" x2="20" y2="20" layer="20"/>
            </plain><libraries><library name="L"><packages><package name="P">
            <smd name="1" x="0" y="0" dx="1" dy="0.6" layer="1"/>
            <smd name="2" x="2" y="0" dx="1" dy="0.6" layer="1"/>
            </package></packages></library></libraries>
            <elements><element name="R1" library="L" package="P" x="5" y="5"/></elements>
            <signals><signal name="GND"><contactref element="R1" pad="1"/></signal></signals>
            </board></drawing></eagle>"#;
        let b = parse_eagle(text).unwrap();
        assert_eq!(b.pins.len(), 2);
        assert_eq!(b.components.len(), 1);
        assert_eq!(b.lines.len(), 2);
        assert!(b.pins.iter().any(|p| p.net == "GND"));
    }

    #[test]
    fn easyeda_standard() {
        let text = r#"{"docType":"3","shape":[
          "LIB~100~100~0~0~0~1~0~GND#@$TEXT~P~0~0~0~0~0~R1#@$PAD~RECT~0~0~2~1~1~GND~1~0~0~0~0",
          "TRACK~0.25~1~GND~100 100 120 100 120 120"
        ]}"#;
        let b = parse_easyeda(text).unwrap();
        assert_eq!(b.pins.len(), 1);
        assert_eq!(b.components.len(), 1);
        assert_eq!(b.tracks.len(), 2);
    }

    #[test]
    fn ipc356_points() {
        let mut line = String::from("317");
        line.push_str(&format!("{:<14}", "GND"));
        line.push_str(&format!("{:<7}", ""));
        line.push_str(&format!("{:<6}", "R1"));
        line.push_str(&format!("{:<4}", "1"));
        line.push_str(&format!("{:<8}", "A01"));
        line.push_str(&format!("{:<8}", "+001000"));
        line.push_str(&format!("{:<8}", "+002000"));
        line.push_str(&format!("{:<5}", "40"));
        line.push_str(&format!("{:<5}", "20"));
        line.push_str("R0");
        let text = format!("P  UNITS CUST 0\nP  NNAME GND GND\n{}", line);
        let b = parse_ipc356(&text).unwrap();
        assert_eq!(b.pins.len(), 1);
        assert_eq!(b.pins[0].name, "R1.1");
    }
}
