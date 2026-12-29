use axum::{
    extract::{Path, State},
    http::{header, StatusCode},
    response::IntoResponse,
    Json,
};
use chrono::{Datelike, Duration, Local, Utc};
use serde_json::{json, Value};
use std::fs;

use crate::models::letterModel::{GenerateLetterRequest, LetterResponse, LetterRow};
use crate::models::profileModel::RtProfileRow;
use crate::models::templateModel::TemplateRow;
use crate::services::pdfService::renderLetterPdf;
use crate::services::templateService::{parseTemplateRow, validateRequiredFields};
use crate::AppState;

fn indonesianMonth(month: u32) -> &'static str {
    match month {
        1 => "Januari",
        2 => "Februari",
        3 => "Maret",
        4 => "April",
        5 => "Mei",
        6 => "Juni",
        7 => "Juli",
        8 => "Agustus",
        9 => "September",
        10 => "Oktober",
        11 => "November",
        12 => "Desember",
        _ => "",
    }
}

fn romanMonth(month: u32) -> &'static str {
    match month {
        1 => "I",
        2 => "II",
        3 => "III",
        4 => "IV",
        5 => "V",
        6 => "VI",
        7 => "VII",
        8 => "VIII",
        9 => "IX",
        10 => "X",
        11 => "XI",
        12 => "XII",
        _ => "I",
    }
}

fn extractSeriesCode(documentTitle: &str) -> String {
    let parts: Vec<&str> = documentTitle.split('/').collect();
    if parts.len() >= 2 && !parts[1].trim().is_empty() {
        parts[1].trim().to_string()
    } else {
        "RT".to_string()
    }
}

fn formatLetterNumber(sequence: i64, seriesCode: &str, month: u32, year: i32) -> String {
    format!("{:02}/{}/{}/{}", sequence, seriesCode, romanMonth(month), year)
}

async fn nextAvailableLetterNumber(
    pool: &sqlx::SqlitePool,
    seriesCode: &str,
    month: u32,
    year: i32,
) -> Result<(i64, String), sqlx::Error> {
    let mut seq: i64 = 1;
    loop {
        let candidate = formatLetterNumber(seq, seriesCode, month, year);
        let exists: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM letters WHERE letterNumber = ?1")
            .bind(&candidate)
            .fetch_one(pool)
            .await?;
        if exists.0 == 0 {
            return Ok((seq, candidate));
        }
        seq += 1;
    }
}

pub async fn index(State(state): State<AppState>) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    let rows = sqlx::query_as::<_, LetterRow>(
        "SELECT id, templateId, templateCode, templateName, letterNumber, recipientName, payloadJson, pdfFilename, pdfPath, createdAt FROM letters ORDER BY id DESC LIMIT 50",
    )
    .fetch_all(&state.pool)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": format!("Gagal memuat riwayat surat: {}", e) })),
        )
    })?;

    let items: Vec<LetterResponse> = rows
        .into_iter()
        .map(|row| LetterResponse {
            id: row.id,
            templateCode: row.templateCode,
            templateName: row.templateName,
            letterNumber: row.letterNumber,
            recipientName: row.recipientName,
            pdfFilename: row.pdfFilename,
            pdfUrl: format!("/api/letters/{}/pdf", row.id),
            createdAt: row.createdAt,
        })
        .collect();

    Ok(Json(json!({ "data": items })))
}

pub async fn generate(
    State(state): State<AppState>,
    Json(payload): Json<GenerateLetterRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let templateRow = sqlx::query_as::<_, TemplateRow>(
        "SELECT id, code, name, description, schemaJson, layoutJson, createdAt, updatedAt FROM templates WHERE code = ?1",
    )
    .bind(&payload.templateCode)
    .fetch_optional(&state.pool)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": format!("Database error: {}", e) })),
        )
    })?
    .ok_or_else(|| {
        (
            StatusCode::NOT_FOUND,
            Json(json!({ "message": "Template surat tidak ditemukan" })),
        )
    })?;

    let (fields, layout) = parseTemplateRow(&templateRow).map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": e })),
        )
    })?;

    if let Err(errors) = validateRequiredFields(&fields, &payload.fields) {
        return Err((
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(json!({ "message": "Data formulir belum lengkap", "errors": errors })),
        ));
    }

    let profile = sqlx::query_as::<_, RtProfileRow>(
        "SELECT id, rtNumber, rwNumber, villageName, districtName, cityName, secretariatAddress, chairpersonName, rwChairpersonName, letterSeriesCode, logoBase64, signatureBase64, stampBase64, updatedAt FROM rtProfiles WHERE id = 1",
    )
    .fetch_optional(&state.pool)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": format!("Gagal memuat profil wilayah: {}", e) })),
        )
    })?
    .unwrap_or_else(|| RtProfileRow {
        id: 1,
        rtNumber: "001".to_string(),
        rwNumber: "001".to_string(),
        villageName: "Kelurahan".to_string(),
        districtName: "Kecamatan".to_string(),
        cityName: "Kota".to_string(),
        secretariatAddress: "".to_string(),
        chairpersonName: "Ketua RT".to_string(),
        rwChairpersonName: "".to_string(),
        letterSeriesCode: "RT001-RW001".to_string(),
        logoBase64: "".to_string(),
        signatureBase64: "".to_string(),
        stampBase64: "".to_string(),
        updatedAt: "".to_string(),
    });

    let nowLocal = Local::now();
    let seriesCode = if !profile.letterSeriesCode.trim().is_empty() {
        profile.letterSeriesCode.trim().to_string()
    } else {
        extractSeriesCode(&layout.documentTitle)
    };
    let (sequence, letterNumber) = nextAvailableLetterNumber(
        &state.pool,
        &seriesCode,
        nowLocal.month(),
        nowLocal.year(),
    )
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": format!("Gagal membuat nomor surat: {}", e) })),
        )
    })?;

    let issuedDateLabel = format!(
        "{} {} {}",
        nowLocal.day(),
        indonesianMonth(nowLocal.month()),
        nowLocal.year()
    );

    let pdfBytes = renderLetterPdf(
        &templateRow.code,
        &layout,
        &fields,
        &payload.fields,
        &profile,
        &letterNumber,
        &issuedDateLabel,
    );

    fs::create_dir_all(&state.config.pdfDir).map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": format!("Gagal menyiapkan folder PDF: {}", e) })),
        )
    })?;

    let pdfFilename = format!("surat{:04}.pdf", sequence);
    let pdfFilePath = state.config.pdfDir.join(&pdfFilename);
    fs::write(&pdfFilePath, &pdfBytes).map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": format!("Gagal menyimpan PDF: {}", e) })),
        )
    })?;

    let recipientName = payload
        .fields
        .get("agenda")
        .or_else(|| payload.fields.get("fullName"))
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "Warga RT 05".to_string());

    let payloadJson = serde_json::to_string(&payload.fields).unwrap_or_else(|_| "{}".to_string());
    let createdAt = Utc::now().to_rfc3339();
    let pdfPathStr = pdfFilePath.to_string_lossy().to_string();

    let result = sqlx::query(
        r#"
        INSERT INTO letters (templateId, templateCode, templateName, letterNumber, recipientName, payloadJson, pdfFilename, pdfPath, createdAt)
        VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
        "#,
    )
    .bind(templateRow.id)
    .bind(&templateRow.code)
    .bind(&templateRow.name)
    .bind(&letterNumber)
    .bind(&recipientName)
    .bind(&payloadJson)
    .bind(&pdfFilename)
    .bind(&pdfPathStr)
    .bind(&createdAt)
    .execute(&state.pool)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": format!("Gagal menyimpan riwayat surat: {}", e) })),
        )
    })?;

    let insertedId = result.last_insert_rowid();

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "data": LetterResponse {
                id: insertedId,
                templateCode: templateRow.code,
                templateName: templateRow.name,
                letterNumber,
                recipientName,
                pdfFilename,
                pdfUrl: format!("/api/letters/{}/pdf", insertedId),
                createdAt,
            }
        })),
    ))
}

pub async fn downloadPdf(
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<impl IntoResponse, (StatusCode, Json<Value>)> {
    let row = sqlx::query_as::<_, LetterRow>(
        "SELECT id, templateId, templateCode, templateName, letterNumber, recipientName, payloadJson, pdfFilename, pdfPath, createdAt FROM letters WHERE id = ?1",
    )
    .bind(id)
    .fetch_optional(&state.pool)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": format!("Database error: {}", e) })),
        )
    })?
    .ok_or_else(|| {
        (
            StatusCode::NOT_FOUND,
            Json(json!({ "message": "Surat tidak ditemukan" })),
        )
    })?;

    let bytes = fs::read(&row.pdfPath).map_err(|e| {
        (
            StatusCode::NOT_FOUND,
            Json(json!({ "message": format!("File PDF tidak ditemukan: {}", e) })),
        )
    })?;

    let disposition = format!("inline; filename=\"{}\"", row.pdfFilename);
    Ok((
        [
            (header::CONTENT_TYPE, "application/pdf".to_string()),
            (header::CONTENT_DISPOSITION, disposition),
        ],
        bytes,
    ))
}

pub async fn cleanupExpiredLetters(pool: &sqlx::SqlitePool, pdfDir: &std::path::Path) -> usize {
    let cutoff = (Utc::now() - Duration::hours(24)).to_rfc3339();
    let expired = sqlx::query_as::<_, (i64, String)>(
        "SELECT id, pdfPath FROM letters WHERE createdAt < ?1",
    )
    .bind(&cutoff)
    .fetch_all(pool)
    .await
    .unwrap_or_default();

    let mut removedCount = 0;
    for (id, pdfPath) in expired {
        let _ = fs::remove_file(&pdfPath);
        if sqlx::query("DELETE FROM letters WHERE id = ?1")
            .bind(id)
            .execute(pool)
            .await
            .is_ok()
        {
            removedCount += 1;
        }
    }

    // Also remove any orphaned PDF files older than 24 hours
    if let Ok(entries) = fs::read_dir(pdfDir) {
        let nowSys = std::time::SystemTime::now();
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|s| s.to_str()) == Some("pdf") {
                if let Ok(meta) = entry.metadata() {
                    if let Ok(modified) = meta.modified() {
                        if let Ok(age) = nowSys.duration_since(modified) {
                            if age >= std::time::Duration::from_secs(24 * 3600) {
                                let _ = fs::remove_file(path);
                            }
                        }
                    }
                }
            }
        }
    }

    removedCount
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formatsIncrementalLetterNumber() {
        let code = extractSeriesCode("01/HALBRI-RT05RWIV/VII/2026");
        assert_eq!(code, "HALBRI-RT05RWIV");
        assert_eq!(formatLetterNumber(1, &code, 12, 2026), "01/HALBRI-RT05RWIV/XII/2026");
        assert_eq!(formatLetterNumber(2, &code, 12, 2026), "02/HALBRI-RT05RWIV/XII/2026");
    }
}
