use axum::{extract::State, http::StatusCode, Json};
use chrono::Utc;
use serde_json::{json, Value};

use crate::models::profileModel::{ProcessImageRequest, RtProfileRow, SaveProfileRequest};
use crate::services::imageService::processUploadedAsset;
use crate::AppState;

pub async fn show(State(state): State<AppState>) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    let row = sqlx::query_as::<_, RtProfileRow>(
        "SELECT id, rtNumber, rwNumber, villageName, districtName, cityName, secretariatAddress, chairpersonName, rwChairpersonName, letterSeriesCode, logoBase64, signatureBase64, stampBase64, updatedAt FROM rtProfiles WHERE id = 1",
    )
    .fetch_optional(&state.pool)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": format!("Gagal memuat profil: {}", e) })),
        )
    })?;

    Ok(Json(json!({ "data": row })))
}

pub async fn save(
    State(state): State<AppState>,
    Json(payload): Json<SaveProfileRequest>,
) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    if payload.rtNumber.trim().is_empty()
        || payload.rwNumber.trim().is_empty()
        || payload.villageName.trim().is_empty()
        || payload.districtName.trim().is_empty()
        || payload.cityName.trim().is_empty()
        || payload.chairpersonName.trim().is_empty()
    {
        return Err((
            StatusCode::UNPROCESSABLE_ENTITY,
            Json(json!({ "message": "Data wajib profil RT/RW belum lengkap" })),
        ));
    }

    let now = Utc::now().to_rfc3339();
    let rtNum = payload.rtNumber.trim().to_string();
    let rwNum = payload.rwNumber.trim().to_string();
    let defaultSeries = format!("RT{}-RW{}", rtNum, rwNum);
    let seriesCode = payload
        .letterSeriesCode
        .as_deref()
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .unwrap_or(&defaultSeries)
        .to_string();

    let secretariat = payload.secretariatAddress.unwrap_or_default().trim().to_string();
    let rwChair = payload.rwChairpersonName.unwrap_or_default().trim().to_string();
    let logo = payload.logoBase64.unwrap_or_default();
    let signature = payload.signatureBase64.unwrap_or_default();
    let stamp = payload.stampBase64.unwrap_or_default();

    sqlx::query(
        r#"
        INSERT INTO rtProfiles (
            id, rtNumber, rwNumber, villageName, districtName, cityName,
            secretariatAddress, chairpersonName, rwChairpersonName, letterSeriesCode,
            logoBase64, signatureBase64, stampBase64, updatedAt
        )
        VALUES (1, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
        ON CONFLICT(id) DO UPDATE SET
            rtNumber = excluded.rtNumber,
            rwNumber = excluded.rwNumber,
            villageName = excluded.villageName,
            districtName = excluded.districtName,
            cityName = excluded.cityName,
            secretariatAddress = excluded.secretariatAddress,
            chairpersonName = excluded.chairpersonName,
            rwChairpersonName = excluded.rwChairpersonName,
            letterSeriesCode = excluded.letterSeriesCode,
            logoBase64 = excluded.logoBase64,
            signatureBase64 = excluded.signatureBase64,
            stampBase64 = excluded.stampBase64,
            updatedAt = excluded.updatedAt
        "#,
    )
    .bind(&rtNum)
    .bind(&rwNum)
    .bind(payload.villageName.trim())
    .bind(payload.districtName.trim())
    .bind(payload.cityName.trim())
    .bind(&secretariat)
    .bind(payload.chairpersonName.trim())
    .bind(&rwChair)
    .bind(&seriesCode)
    .bind(&logo)
    .bind(&signature)
    .bind(&stamp)
    .bind(&now)
    .execute(&state.pool)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": format!("Gagal menyimpan profil: {}", e) })),
        )
    })?;

    let saved = sqlx::query_as::<_, RtProfileRow>(
        "SELECT id, rtNumber, rwNumber, villageName, districtName, cityName, secretariatAddress, chairpersonName, rwChairpersonName, letterSeriesCode, logoBase64, signatureBase64, stampBase64, updatedAt FROM rtProfiles WHERE id = 1",
    )
    .fetch_one(&state.pool)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": format!("Gagal memuat profil tersimpan: {}", e) })),
        )
    })?;

    Ok(Json(json!({ "data": saved })))
}

pub async fn processImage(
    Json(payload): Json<ProcessImageRequest>,
) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    let processed = processUploadedAsset(
        &payload.imageBase64,
        payload.assetType.trim(),
        payload.removeBackground,
    )
    .map_err(|e| (StatusCode::BAD_REQUEST, Json(json!({ "message": e }))))?;

    Ok(Json(json!({ "data": { "imageBase64": processed } })))
}
