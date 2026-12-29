use base64::{engine::general_purpose::STANDARD, Engine as _};
use image::imageops::FilterType;
use image::{DynamicImage, ImageFormat, Rgba, RgbaImage};
use std::collections::VecDeque;
use std::io::Cursor;

pub fn decodeBase64Image(input: &str) -> Result<Vec<u8>, String> {
    let clean = input
        .split(',')
        .next_back()
        .unwrap_or(input)
        .trim();
    STANDARD
        .decode(clean)
        .map_err(|e| format!("Format gambar base64 tidak valid: {}", e))
}

pub fn processUploadedAsset(
    imageBase64: &str,
    assetType: &str,
    removeBackground: bool,
) -> Result<String, String> {
    let rawBytes = decodeBase64Image(imageBase64)?;
    let decoded = image::load_from_memory(&rawBytes)
        .map_err(|e| format!("Gagal membaca gambar: {}", e))?;

    let mut rgba = decoded.to_rgba8();

    if removeBackground {
        match assetType {
            "logo" => removeConnectedBackground(&mut rgba),
            _ => removePaperBackground(&mut rgba),
        }
    }

    let cropped = cropTransparentBounds(&rgba);
    let maxDim = if assetType == "logo" { 220 } else { 320 };
    let resized = resizeIfLarger(cropped, maxDim);

    let mut outBuf = Vec::new();
    DynamicImage::ImageRgba8(resized)
        .write_to(&mut Cursor::new(&mut outBuf), ImageFormat::Png)
        .map_err(|e| format!("Gagal mengenkode PNG: {}", e))?;

    Ok(format!("data:image/png;base64,{}", STANDARD.encode(outBuf)))
}

pub fn decodePngRgbaForPdf(dataUrl: &str) -> Option<(u32, u32, Vec<u8>, Vec<u8>)> {
    if dataUrl.trim().is_empty() {
        return None;
    }
    let bytes = decodeBase64Image(dataUrl).ok()?;
    let img = image::load_from_memory(&bytes).ok()?.to_rgba8();
    let (w, h) = img.dimensions();
    if w == 0 || h == 0 {
        return None;
    }

    let pixelCount = (w * h) as usize;
    let mut rgb = Vec::with_capacity(pixelCount * 3);
    let mut alpha = Vec::with_capacity(pixelCount);

    for p in img.pixels() {
        rgb.push(p[0]);
        rgb.push(p[1]);
        rgb.push(p[2]);
        alpha.push(p[3]);
    }

    Some((w, h, rgb, alpha))
}

fn luma(p: &Rgba<u8>) -> f32 {
    0.299 * (p[0] as f32) + 0.587 * (p[1] as f32) + 0.114 * (p[2] as f32)
}

fn saturation(p: &Rgba<u8>) -> u8 {
    let maxC = p[0].max(p[1]).max(p[2]);
    let minC = p[0].min(p[1]).min(p[2]);
    maxC - minC
}

fn removePaperBackground(img: &mut RgbaImage) {
    let (w, h) = img.dimensions();
    if w == 0 || h == 0 {
        return;
    }

    let corners = [
        img.get_pixel(0, 0),
        img.get_pixel(w - 1, 0),
        img.get_pixel(0, h - 1),
        img.get_pixel(w - 1, h - 1),
    ];
    let avgCornerLuma = corners.iter().map(|p| luma(p)).sum::<f32>() / 4.0;
    let cutoff = (avgCornerLuma * 0.84).clamp(150.0, 232.0);
    let softStart = cutoff - 28.0;

    for pixel in img.pixels_mut() {
        if pixel[3] < 16 {
            pixel[3] = 0;
            continue;
        }
        let l = luma(pixel);
        let sat = saturation(pixel);

        if l >= cutoff && sat < 36 {
            pixel[3] = 0;
        } else if l > softStart && sat < 44 {
            let ratio = ((cutoff - l) / (cutoff - softStart)).clamp(0.0, 1.0);
            pixel[3] = ((pixel[3] as f32) * ratio) as u8;
        }
    }
}

fn colorDist(a: &Rgba<u8>, b: &Rgba<u8>) -> i32 {
    (a[0] as i32 - b[0] as i32).abs()
        + (a[1] as i32 - b[1] as i32).abs()
        + (a[2] as i32 - b[2] as i32).abs()
}

fn removeConnectedBackground(img: &mut RgbaImage) {
    let (w, h) = img.dimensions();
    if w == 0 || h == 0 {
        return;
    }

    let bg = *img.get_pixel(0, 0);
    if bg[3] < 16 {
        return;
    }

    let mut visited = vec![false; (w * h) as usize];
    let mut queue = VecDeque::new();
    let hardThreshold = 68;

    for x in 0..w {
        for y in [0, h - 1] {
            let idx = (y * w + x) as usize;
            if !visited[idx] && colorDist(img.get_pixel(x, y), &bg) <= hardThreshold {
                visited[idx] = true;
                queue.push_back((x, y));
            }
        }
    }
    for y in 0..h {
        for x in [0, w - 1] {
            let idx = (y * w + x) as usize;
            if !visited[idx] && colorDist(img.get_pixel(x, y), &bg) <= hardThreshold {
                visited[idx] = true;
                queue.push_back((x, y));
            }
        }
    }

    while let Some((x, y)) = queue.pop_front() {
        img.get_pixel_mut(x, y)[3] = 0;

        let neighbors = [
            (x.wrapping_sub(1), y, x > 0),
            (x + 1, y, x + 1 < w),
            (x, y.wrapping_sub(1), y > 0),
            (x, y + 1, y + 1 < h),
        ];

        for (nx, ny, valid) in neighbors {
            if !valid {
                continue;
            }
            let idx = (ny * w + nx) as usize;
            if visited[idx] {
                continue;
            }
            let dist = colorDist(img.get_pixel(nx, ny), &bg);
            if dist <= hardThreshold {
                visited[idx] = true;
                queue.push_back((nx, ny));
            } else if dist <= hardThreshold + 24 {
                visited[idx] = true;
                let p = img.get_pixel_mut(nx, ny);
                p[3] = p[3] / 2;
            }
        }
    }
}

fn cropTransparentBounds(img: &RgbaImage) -> RgbaImage {
    let (w, h) = img.dimensions();
    let mut minX = w;
    let mut minY = h;
    let mut maxX = 0;
    let mut maxY = 0;

    for (x, y, p) in img.enumerate_pixels() {
        if p[3] > 12 {
            minX = minX.min(x);
            minY = minY.min(y);
            maxX = maxX.max(x);
            maxY = maxY.max(y);
        }
    }

    if minX > maxX || minY > maxY {
        return img.clone();
    }

    let pad = 4u32;
    let startX = minX.saturating_sub(pad);
    let startY = minY.saturating_sub(pad);
    let endX = (maxX + pad).min(w - 1);
    let endY = (maxY + pad).min(h - 1);

    let cropW = (endX - startX) + 1;
    let cropH = (endY - startY) + 1;

    image::imageops::crop_imm(img, startX, startY, cropW, cropH).to_image()
}

fn resizeIfLarger(img: RgbaImage, maxDim: u32) -> RgbaImage {
    let (w, h) = img.dimensions();
    if w <= maxDim && h <= maxDim {
        return img;
    }
    let scale = (maxDim as f32) / (w.max(h) as f32);
    let newW = ((w as f32) * scale).round().max(1.0) as u32;
    let newH = ((h as f32) * scale).round().max(1.0) as u32;
    image::imageops::resize(&img, newW, newH, FilterType::Triangle)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn removesWhitePaperBackgroundFromSignature() {
        let mut img = RgbaImage::from_pixel(40, 20, Rgba([250, 250, 250, 255]));
        for x in 10..30 {
            img.put_pixel(x, 10, Rgba([20, 20, 25, 255]));
        }
        let mut buf = Vec::new();
        DynamicImage::ImageRgba8(img)
            .write_to(&mut Cursor::new(&mut buf), ImageFormat::Png)
            .unwrap();
        let b64 = STANDARD.encode(buf);

        let processed = processUploadedAsset(&b64, "signature", true).unwrap();
        assert!(processed.starts_with("data:image/png;base64,"));
        let (_, _, _, alpha) = decodePngRgbaForPdf(&processed).unwrap();
        assert!(alpha.iter().any(|&a| a == 0));
        assert!(alpha.iter().any(|&a| a > 200));
    }
}
