use axum::{extract::State, http::StatusCode, Json};
use serde_json::{json, Value};

use crate::models::templateModel::{TemplateResponse, TemplateRow};
use crate::services::templateService::parseTemplateRow;
use crate::AppState;

pub async fn index(State(state): State<AppState>) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    let rows = sqlx::query_as::<_, TemplateRow>(
        "SELECT id, code, name, description, schemaJson, layoutJson, createdAt, updatedAt FROM templates ORDER BY id ASC",
    )
    .fetch_all(&state.pool)
    .await
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": format!("Gagal memuat template: {}", e) })),
        )
    })?;

    let mut templates = Vec::with_capacity(rows.len());
    for row in rows {
        let (fields, _) = parseTemplateRow(&row).map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "message": e })),
            )
        })?;
        templates.push(TemplateResponse {
            id: row.id,
            code: row.code,
            name: row.name,
            description: row.description,
            fields,
        });
    }

    Ok(Json(json!({ "data": templates })))
}
