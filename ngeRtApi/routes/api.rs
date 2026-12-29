use axum::{
    routing::{get, post},
    Json, Router,
};
use serde_json::{json, Value};

use crate::http::controllers::{letterController, profileController, templateController};
use crate::AppState;

async fn healthCheck() -> Json<Value> {
    Json(json!({
        "status": "ok",
        "service": "ngeRtApi"
    }))
}

pub fn registerRoutes() -> Router<AppState> {
    Router::new()
        .route("/api/health", get(healthCheck))
        .route("/api/profile", get(profileController::show).post(profileController::save))
        .route("/api/profile/processImage", post(profileController::processImage))
        .route("/api/templates", get(templateController::index))
        .route("/api/letters", get(letterController::index))
        .route("/api/letters/generate", post(letterController::generate))
        .route("/api/letters/{id}/pdf", get(letterController::downloadPdf))
}
