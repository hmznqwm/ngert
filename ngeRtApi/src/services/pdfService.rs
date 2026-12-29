use flate2::write::ZlibEncoder;
use flate2::Compression;
use std::collections::HashMap;
use std::fmt::Write as _;
use std::io::Write as _;

use crate::models::profileModel::RtProfileRow;
use crate::models::templateModel::{TemplateField, TemplateLayout};
use crate::services::imageService::decodePngRgbaForPdf;
use crate::services::templateService::interpolatePlaceholders;

const PAGE_WIDTH: f32 = 595.28;
const PAGE_HEIGHT: f32 = 841.89;
const MARGIN_LEFT: f32 = 56.0;
const MARGIN_RIGHT: f32 = 56.0;

struct PdfImageAsset {
    name: String,
    width: u32,
    height: u32,
    rgbCompressed: Vec<u8>,
    alphaCompressed: Vec<u8>,
}

fn compressZlib(data: &[u8]) -> Vec<u8> {
    let mut encoder = ZlibEncoder::new(Vec::new(), Compression::best());
    if encoder.write_all(data).is_ok() {
        if let Ok(done) = encoder.finish() {
            return done;
        }
    }
    data.to_vec()
}

fn preparePdfImage(name: &str, dataUrl: &str) -> Option<PdfImageAsset> {
    let (width, height, rgb, alpha) = decodePngRgbaForPdf(dataUrl)?;
    Some(PdfImageAsset {
        name: name.to_string(),
        width,
        height,
        rgbCompressed: compressZlib(&rgb),
        alphaCompressed: compressZlib(&alpha),
    })
}

fn escapePdfText(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        match ch {
            '\\' => out.push_str("\\\\"),
            '(' => out.push_str("\\("),
            ')' => out.push_str("\\)"),
            c if c.is_ascii() && !c.is_control() => out.push(c),
            '–' | '—' => out.push('-'),
            '’' | '‘' => out.push('\''),
            '“' | '”' => out.push('"'),
            _ => out.push(' '),
        }
    }
    out
}

fn wrapText(text: &str, maxChars: usize) -> Vec<String> {
    let mut lines = Vec::new();
    for paragraph in text.lines() {
        let trimmed = paragraph.trim();
        if trimmed.is_empty() {
            lines.push(String::new());
            continue;
        }
        let mut current = String::new();
        for word in trimmed.split_whitespace() {
            if current.is_empty() {
                current.push_str(word);
            } else if current.len() + 1 + word.len() <= maxChars {
                current.push(' ');
                current.push_str(word);
            } else {
                lines.push(current);
                current = word.to_string();
            }
        }
        if !current.is_empty() {
            lines.push(current);
        }
    }
    if lines.is_empty() {
        lines.push(String::new());
    }
    lines
}

fn drawCenteredText(stream: &mut String, font: &str, size: f32, y: f32, text: &str) {
    let approxWidth = (text.len() as f32) * size * 0.51;
    let x = ((PAGE_WIDTH - approxWidth) / 2.0).max(MARGIN_LEFT);
    let _ = writeln!(
        stream,
        "BT /{} {:.1} Tf {:.2} {:.2} Td ({}) Tj ET",
        font,
        size,
        x,
        y,
        escapePdfText(text)
    );
}

fn drawText(stream: &mut String, font: &str, size: f32, x: f32, y: f32, text: &str) {
    let _ = writeln!(
        stream,
        "BT /{} {:.1} Tf {:.2} {:.2} Td ({}) Tj ET",
        font,
        size,
        x,
        y,
        escapePdfText(text)
    );
}

fn drawImage(stream: &mut String, name: &str, x: f32, y: f32, width: f32, height: f32) {
    let _ = writeln!(
        stream,
        "q {:.2} 0 0 {:.2} {:.2} {:.2} cm /{} Do Q",
        width, height, x, y, name
    );
}

fn fitBox(imgW: u32, imgH: u32, maxW: f32, maxH: f32) -> (f32, f32) {
    let w = imgW.max(1) as f32;
    let h = imgH.max(1) as f32;
    let scale = (maxW / w).min(maxH / h);
    (w * scale, h * scale)
}

fn getVal<'a>(values: &'a HashMap<String, String>, key: &str) -> &'a str {
    values.get(key).map(|s| s.trim()).unwrap_or("")
}

pub fn formatTimeWithWib(input: &str) -> String {
    let trimmed = input.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let lower = trimmed.to_ascii_lowercase();
    if lower.contains("wib") || lower.contains("selesai") {
        trimmed.to_string()
    } else {
        format!("{} WIB", trimmed)
    }
}

pub fn renderLetterPdf(
    templateCode: &str,
    layout: &TemplateLayout,
    fields: &[TemplateField],
    values: &HashMap<String, String>,
    profile: &RtProfileRow,
    letterNumber: &str,
    issuedDateLabel: &str,
) -> Vec<u8> {
    let mut stream = String::new();
    let mut images: Vec<PdfImageAsset> = Vec::new();

    if let Some(logo) = preparePdfImage("ImLogo", &profile.logoBase64) {
        let (lw, lh) = fitBox(logo.width, logo.height, 52.0, 52.0);
        drawImage(&mut stream, &logo.name, MARGIN_LEFT, PAGE_HEIGHT - 104.0, lw, lh);
        images.push(logo);
    }

    let mut context = values.clone();
    context.insert("rtNumber".to_string(), profile.rtNumber.clone());
    context.insert("rwNumber".to_string(), profile.rwNumber.clone());
    context.insert("villageName".to_string(), profile.villageName.clone());
    context.insert("districtName".to_string(), profile.districtName.clone());
    context.insert("cityName".to_string(), profile.cityName.clone());
    context.insert("chairpersonName".to_string(), profile.chairpersonName.clone());

    let mut y = PAGE_HEIGHT - 58.0;

    // Kop Surat Standar Nasional RT/RW
    let line1 = format!(
        "RUKUN TETANGGA {} / RUKUN WARGA {}",
        profile.rtNumber.to_uppercase(),
        profile.rwNumber.to_uppercase()
    );
    let line2 = format!(
        "KELURAHAN / DESA {} - KECAMATAN {}",
        profile.villageName.to_uppercase(),
        profile.districtName.to_uppercase()
    );
    let line3 = profile.cityName.to_uppercase();

    drawCenteredText(&mut stream, "F2", 12.5, y, &line1);
    y -= 16.0;
    drawCenteredText(&mut stream, "F2", 11.0, y, &line2);
    y -= 15.0;
    drawCenteredText(&mut stream, "F2", 11.0, y, &line3);
    y -= 14.0;

    if !profile.secretariatAddress.trim().is_empty() {
        let secLine = format!("Sekretariat: {}", profile.secretariatAddress.trim());
        drawCenteredText(&mut stream, "F1", 9.0, y, &secLine);
        y -= 12.0;
    }

    // Garis pemisah ganda kop surat
    let rightX = PAGE_WIDTH - MARGIN_RIGHT;
    let _ = writeln!(stream, "1.5 w {:.2} {:.2} m {:.2} {:.2} l S", MARGIN_LEFT, y, rightX, y);
    y -= 3.0;
    let _ = writeln!(stream, "0.6 w {:.2} {:.2} m {:.2} {:.2} l S", MARGIN_LEFT, y, rightX, y);
    y -= 24.0;

    let letterDate = {
        let inputDate = getVal(values, "letterDate");
        if inputDate.is_empty() {
            issuedDateLabel
        } else {
            inputDate
        }
    };
    let cityDateLine = format!("{}, {}", profile.cityName, letterDate);

    if templateCode == "undanganRt" {
        y = renderUndanganBody(&mut stream, layout, values, letterNumber, &cityDateLine, y);
    } else if templateCode == "suratEdaran" {
        y = renderEdaranBody(&mut stream, layout, fields, &context, letterNumber, &cityDateLine, y);
    } else {
        y = renderStandardLetterBody(&mut stream, layout, fields, &context, letterNumber, y);
    }

    // Blok Tanda Tangan & Stempel (Kaki Surat)
    y = y.min(245.0).max(155.0);
    let sigX = PAGE_WIDTH - MARGIN_RIGHT - 175.0;
    drawText(&mut stream, "F1", 10.5, sigX, y, &cityDateLine);
    y -= 16.0;
    let rtRole = format!("Ketua RT {} / RW {}", profile.rtNumber, profile.rwNumber);
    drawText(&mut stream, "F2", 10.5, sigX, y, &rtRole);

    let showRw = !profile.rwChairpersonName.trim().is_empty()
        && templateCode != "undanganRt"
        && templateCode != "suratEdaran";
    if showRw {
        drawText(&mut stream, "F1", 10.5, MARGIN_LEFT, y + 16.0, "Mengetahui,");
        drawText(
            &mut stream,
            "F2",
            10.5,
            MARGIN_LEFT,
            y,
            &format!("Ketua RW {}", profile.rwNumber),
        );
        drawText(
            &mut stream,
            "F2",
            10.5,
            MARGIN_LEFT,
            y - 68.0,
            profile.rwChairpersonName.trim(),
        );
    }

    // Sisipkan Stempel & Tanda Tangan jika tersedia
    if let Some(stamp) = preparePdfImage("ImStamp", &profile.stampBase64) {
        let (sw, sh) = fitBox(stamp.width, stamp.height, 64.0, 64.0);
        drawImage(&mut stream, &stamp.name, sigX - 24.0, y - 58.0, sw, sh);
        images.push(stamp);
    }
    if let Some(sig) = preparePdfImage("ImSig", &profile.signatureBase64) {
        let (sw, sh) = fitBox(sig.width, sig.height, 105.0, 48.0);
        drawImage(&mut stream, &sig.name, sigX + 10.0, y - 54.0, sw, sh);
        images.push(sig);
    }

    drawText(&mut stream, "F2", 10.5, sigX, y - 68.0, &profile.chairpersonName);

    buildPdfDocument(&stream, &images)
}

fn renderUndanganBody(
    stream: &mut String,
    layout: &TemplateLayout,
    values: &HashMap<String, String>,
    letterNumber: &str,
    cityDateLine: &str,
    mut y: f32,
) -> f32 {
    let leftLabelX = MARGIN_LEFT;
    let leftColonX = MARGIN_LEFT + 48.0;
    let leftValX = MARGIN_LEFT + 56.0;
    let rightColX = PAGE_WIDTH - MARGIN_RIGHT - 175.0;

    drawText(stream, "F1", 10.5, leftLabelX, y, "Nomor");
    drawText(stream, "F1", 10.5, leftColonX, y, ":");
    drawText(stream, "F1", 10.5, leftValX, y, letterNumber);
    drawText(stream, "F1", 10.5, rightColX, y, cityDateLine);
    y -= 16.0;

    drawText(stream, "F1", 10.5, leftLabelX, y, "Perihal");
    drawText(stream, "F1", 10.5, leftColonX, y, ":");
    drawText(stream, "F1", 10.5, leftValX, y, "Undangan");
    drawText(stream, "F1", 10.5, rightColX, y, "Kepada");
    y -= 16.0;

    drawText(stream, "F1", 10.5, rightColX, y, "Yth. Bpk/Ibu/Sdr");
    y -= 16.0;
    drawText(stream, "F1", 10.5, rightColX, y, ".....................................");
    y -= 16.0;
    drawText(stream, "F1", 10.5, rightColX, y, "Di TEMPAT");
    y -= 28.0;

    drawCenteredText(stream, "F2", 11.0, y, "Assalamualaikum Wr. Wb.");
    y -= 24.0;

    for (idx, line) in wrapText(&layout.introText, 76).iter().enumerate() {
        let x = if idx == 0 { MARGIN_LEFT + 20.0 } else { MARGIN_LEFT };
        drawText(stream, "F1", 10.5, x, y, line);
        y -= 16.0;
    }
    y -= 8.0;

    let hariTgl = format!("{} / {}", getVal(values, "eventDay"), getVal(values, "eventDate"));
    let jamRange = format!(
        "{} s/d {}",
        formatTimeWithWib(getVal(values, "startTime")),
        formatTimeWithWib(getVal(values, "endTime"))
    );
    let rows = [
        ("Hari / Tgl", hariTgl),
        ("Jam", jamRange),
        ("Tempat", getVal(values, "location").to_string()),
        ("Acara", getVal(values, "agenda").to_string()),
    ];

    for (label, val) in rows {
        drawText(stream, "F1", 10.5, MARGIN_LEFT, y, label);
        drawText(stream, "F1", 10.5, MARGIN_LEFT + 76.0, y, ":");
        for (idx, wLine) in wrapText(&val, 56).iter().enumerate() {
            if idx > 0 {
                y -= 15.0;
            }
            drawText(stream, "F1", 10.5, MARGIN_LEFT + 88.0, y, wLine);
        }
        y -= 17.0;
    }

    y -= 10.0;
    for (idx, line) in wrapText(&layout.closingText, 76).iter().enumerate() {
        let x = if idx == 0 { MARGIN_LEFT + 20.0 } else { MARGIN_LEFT };
        drawText(stream, "F1", 10.5, x, y, line);
        y -= 16.0;
    }
    y -= 16.0;
    drawCenteredText(stream, "F2", 11.0, y, "Wassalamualaikum Wr. Wb.");
    y - 24.0
}

fn renderEdaranBody(
    stream: &mut String,
    layout: &TemplateLayout,
    _fields: &[TemplateField],
    context: &HashMap<String, String>,
    letterNumber: &str,
    cityDateLine: &str,
    mut y: f32,
) -> f32 {
    drawText(stream, "F1", 10.5, MARGIN_LEFT, y, &format!("Nomor   : {}", letterNumber));
    drawText(stream, "F1", 10.5, PAGE_WIDTH - MARGIN_RIGHT - 175.0, y, cityDateLine);
    y -= 16.0;
    drawText(
        stream,
        "F1",
        10.5,
        MARGIN_LEFT,
        y,
        &format!("Perihal : {}", getVal(context, "subject")),
    );
    y -= 28.0;

    drawCenteredText(stream, "F2", 12.5, y, &layout.documentTitle);
    y -= 24.0;

    let intro = interpolatePlaceholders(&layout.introText, context);
    for line in wrapText(&intro, 78) {
        drawText(stream, "F1", 10.5, MARGIN_LEFT, y, &line);
        y -= 16.0;
    }
    y -= 8.0;

    let body = getVal(context, "announcementBody");
    for line in wrapText(body, 78) {
        drawText(stream, "F1", 10.5, MARGIN_LEFT, y, &line);
        y -= 16.0;
    }

    let schedule = getVal(context, "effectiveDate");
    if !schedule.is_empty() {
        y -= 8.0;
        drawText(stream, "F2", 10.5, MARGIN_LEFT, y, &format!("Pelaksanaan: {}", schedule));
        y -= 18.0;
    }

    y -= 10.0;
    let closing = interpolatePlaceholders(&layout.closingText, context);
    for line in wrapText(&closing, 78) {
        drawText(stream, "F1", 10.5, MARGIN_LEFT, y, &line);
        y -= 16.0;
    }
    y - 20.0
}

fn renderStandardLetterBody(
    stream: &mut String,
    layout: &TemplateLayout,
    fields: &[TemplateField],
    context: &HashMap<String, String>,
    letterNumber: &str,
    mut y: f32,
) -> f32 {
    drawCenteredText(stream, "F2", 13.0, y, &layout.documentTitle);
    y -= 16.0;
    drawCenteredText(stream, "F1", 10.5, y, &format!("Nomor: {}", letterNumber));
    y -= 26.0;

    let intro = interpolatePlaceholders(&layout.introText, context);
    for line in wrapText(&intro, 78) {
        drawText(stream, "F1", 10.5, MARGIN_LEFT, y, &line);
        y -= 16.0;
    }
    y -= 8.0;

    let labelX = MARGIN_LEFT + 10.0;
    let colonX = MARGIN_LEFT + 166.0;
    let valueX = MARGIN_LEFT + 178.0;

    for field in fields {
        if field.key == "letterDate" {
            continue;
        }
        let val = getVal(context, &field.key);
        let displayVal = if val.is_empty() { "-" } else { val };
        let wrapped = wrapText(displayVal, 48);

        drawText(stream, "F1", 10.5, labelX, y, &field.label);
        drawText(stream, "F1", 10.5, colonX, y, ":");
        for (idx, vLine) in wrapped.iter().enumerate() {
            if idx > 0 {
                y -= 15.0;
            }
            drawText(stream, "F2", 10.5, valueX, y, vLine);
        }
        y -= 18.0;
    }

    y -= 8.0;
    let closing = interpolatePlaceholders(&layout.closingText, context);
    for line in wrapText(&closing, 78) {
        drawText(stream, "F1", 10.5, MARGIN_LEFT, y, &line);
        y -= 16.0;
    }
    y - 18.0
}

fn buildPdfDocument(contentStream: &str, images: &[PdfImageAsset]) -> Vec<u8> {
    let mut pdf = Vec::new();
    pdf.extend_from_slice(b"%PDF-1.4\n");

    let mut offsets: Vec<usize> = Vec::new();

    // Object 1: Catalog
    offsets.push(pdf.len());
    pdf.extend_from_slice(b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

    // Object 2: Pages
    offsets.push(pdf.len());
    pdf.extend_from_slice(b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");

    // Pre-assign object IDs for image XObjects (each image uses 2 objects: Image + SMask)
    let mut xobjectEntries = String::new();
    let firstImageObjId = 7;
    for (idx, img) in images.iter().enumerate() {
        let imgObjId = firstImageObjId + idx * 2;
        let _ = write!(xobjectEntries, "/{} {} 0 R ", img.name, imgObjId);
    }
    let xobjectDict = if xobjectEntries.is_empty() {
        String::new()
    } else {
        format!("/XObject << {}>> ", xobjectEntries)
    };

    // Object 3: Page
    offsets.push(pdf.len());
    let pageObj = format!(
        "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {:.2} {:.2}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> {}>> /Contents 6 0 R >>\nendobj\n",
        PAGE_WIDTH, PAGE_HEIGHT, xobjectDict
    );
    pdf.extend_from_slice(pageObj.as_bytes());

    // Object 4 & 5: Fonts
    offsets.push(pdf.len());
    pdf.extend_from_slice(b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n");
    offsets.push(pdf.len());
    pdf.extend_from_slice(b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n");

    // Object 6: Compressed Content Stream
    let compressedContent = compressZlib(contentStream.as_bytes());
    offsets.push(pdf.len());
    let streamHeader = format!(
        "6 0 obj\n<< /Length {} /Filter /FlateDecode >>\nstream\n",
        compressedContent.len()
    );
    pdf.extend_from_slice(streamHeader.as_bytes());
    pdf.extend_from_slice(&compressedContent);
    pdf.extend_from_slice(b"\nendstream\nendobj\n");

    // Image XObjects + SMasks
    for (idx, img) in images.iter().enumerate() {
        let imgObjId = firstImageObjId + idx * 2;
        let smaskObjId = imgObjId + 1;

        offsets.push(pdf.len());
        let imgHeader = format!(
            "{} 0 obj\n<< /Type /XObject /Subtype /Image /Width {} /Height {} /ColorSpace /DeviceRGB /BitsPerComponent 8 /SMask {} 0 R /Filter /FlateDecode /Length {} >>\nstream\n",
            imgObjId,
            img.width,
            img.height,
            smaskObjId,
            img.rgbCompressed.len()
        );
        pdf.extend_from_slice(imgHeader.as_bytes());
        pdf.extend_from_slice(&img.rgbCompressed);
        pdf.extend_from_slice(b"\nendstream\nendobj\n");

        offsets.push(pdf.len());
        let smaskHeader = format!(
            "{} 0 obj\n<< /Type /XObject /Subtype /Image /Width {} /Height {} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length {} >>\nstream\n",
            smaskObjId,
            img.width,
            img.height,
            img.alphaCompressed.len()
        );
        pdf.extend_from_slice(smaskHeader.as_bytes());
        pdf.extend_from_slice(&img.alphaCompressed);
        pdf.extend_from_slice(b"\nendstream\nendobj\n");
    }

    let xrefOffset = pdf.len();
    let totalObjects = offsets.len() + 1;
    pdf.extend_from_slice(format!("xref\n0 {}\n", totalObjects).as_bytes());
    pdf.extend_from_slice(b"0000000000 65535 f \n");
    for offset in offsets {
        pdf.extend_from_slice(format!("{:010} 00000 n \n", offset).as_bytes());
    }

    pdf.extend_from_slice(
        format!(
            "trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{}\n%%EOF\n",
            totalObjects, xrefOffset
        )
        .as_bytes(),
    );

    pdf
}

#[cfg(test)]
mod tests {
    use super::*;
    use base64::{engine::general_purpose::STANDARD, Engine as _};
    use image::{DynamicImage, ImageFormat, Rgba, RgbaImage};
    use std::io::Cursor;

    fn sampleProfileWithImages() -> RtProfileRow {
        let mut img = RgbaImage::from_pixel(16, 16, Rgba([20, 120, 40, 255]));
        img.put_pixel(0, 0, Rgba([0, 0, 0, 0]));
        let mut buf = Vec::new();
        DynamicImage::ImageRgba8(img)
            .write_to(&mut Cursor::new(&mut buf), ImageFormat::Png)
            .unwrap();
        let dataUrl = format!("data:image/png;base64,{}", STANDARD.encode(buf));

        RtProfileRow {
            id: 1,
            rtNumber: "005".to_string(),
            rwNumber: "004".to_string(),
            villageName: "Dinoyo".to_string(),
            districtName: "Lowokwaru".to_string(),
            cityName: "Kota Malang".to_string(),
            secretariatAddress: "Jl. MT Haryono No. 10".to_string(),
            chairpersonName: "Suryanto".to_string(),
            rwChairpersonName: "H. Wahyu".to_string(),
            letterSeriesCode: "RT005-RW004".to_string(),
            logoBase64: dataUrl.clone(),
            signatureBase64: dataUrl.clone(),
            stampBase64: dataUrl,
            updatedAt: "".to_string(),
        }
    }

    #[test]
    fn generatesCompressedPdfWithEmbeddedImages() {
        let layout = TemplateLayout {
            headerTitle: "".to_string(),
            headerSubtitle: "".to_string(),
            headerAddress: "".to_string(),
            documentTitle: "SURAT PENGANTAR".to_string(),
            introText: "Yang bertanda tangan di bawah ini Ketua RT {{rtNumber}} / RW {{rwNumber}}:".to_string(),
            closingText: "Demikian surat ini dibuat.".to_string(),
            signatureTitle: "".to_string(),
            cityLabel: "".to_string(),
        };
        let fields = vec![TemplateField {
            key: "fullName".to_string(),
            label: "Nama lengkap".to_string(),
            fieldType: "text".to_string(),
            placeholder: "".to_string(),
            required: true,
            options: None,
        }];
        let mut values = HashMap::new();
        values.insert("fullName".to_string(), "Budi Santoso".to_string());
        values.insert("letterDate".to_string(), "4 Desember 2026".to_string());

        let profile = sampleProfileWithImages();
        let bytes = renderLetterPdf(
            "suratPengantar",
            &layout,
            &fields,
            &values,
            &profile,
            "001/RT005-RW004/XII/2026",
            "4 Desember 2026",
        );
        let text = String::from_utf8_lossy(&bytes);
        assert!(text.starts_with("%PDF-1.4\n"));
        assert!(text.contains("/Filter /FlateDecode"));
        assert!(text.contains("/SMask"));
        assert!(text.contains("/ImLogo"));
        assert!(text.ends_with("%%EOF\n"));
    }

    #[test]
    fn appendsWibOnlyWhenMissingAndNotSelesai() {
        assert_eq!(formatTimeWithWib("19.00"), "19.00 WIB");
        assert_eq!(formatTimeWithWib("19.00 WIB"), "19.00 WIB");
        assert_eq!(formatTimeWithWib("19:30 wib"), "19:30 wib");
        assert_eq!(formatTimeWithWib("Selesai"), "Selesai");
    }
}
