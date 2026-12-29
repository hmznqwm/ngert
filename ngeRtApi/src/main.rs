#![allow(non_snake_case)]

mod config;
mod http;
mod models;
mod services;

#[path = "../database/migrations/mod.rs"]
mod migrations;

#[path = "../routes/api.rs"]
mod routes;

use config::appConfig::AppConfig;
use sqlx::sqlite::SqlitePoolOptions;
use sqlx::SqlitePool;
use std::fs;
use std::net::SocketAddr;
use std::path::Path;
use tower_http::cors::{Any, CorsLayer};

#[derive(Clone)]
pub struct AppState {
    pub pool: SqlitePool,
    pub config: AppConfig,
}

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt::init();

    let appConfig = AppConfig::fromEnv();

    if let Some(parent) = Path::new("database/database.sqlite").parent() {
        let _ = fs::create_dir_all(parent);
    }
    let _ = fs::create_dir_all(&appConfig.pdfDir);
    let _ = fs::create_dir_all(&appConfig.templateDir);

    let pool = SqlitePoolOptions::new()
        .max_connections(5)
        .connect(&appConfig.databaseUrl)
        .await
        .expect("Failed to connect to SQLite database");

    migrations::runAll(&pool)
        .await
        .expect("Failed to run SQLite migrations");

    services::templateService::seedTemplatesFromDir(&pool, &appConfig.templateDir)
        .await
        .expect("Failed to seed templates");

    let cleanupPool = pool.clone();
    let cleanupPdfDir = appConfig.pdfDir.clone();
    tokio::spawn(async move {
        let mut ticker = tokio::time::interval(std::time::Duration::from_secs(3600));
        loop {
            ticker.tick().await;
            let removed = http::controllers::letterController::cleanupExpiredLetters(
                &cleanupPool,
                &cleanupPdfDir,
            )
            .await;
            if removed > 0 {
                tracing::info!("Cleaned up {} expired PDF letter(s) (>24h)", removed);
            }
        }
    });

    let state = AppState {
        pool,
        config: appConfig.clone(),
    };

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let app = routes::registerRoutes()
        .layer(cors)
        .with_state(state);

    let addr = SocketAddr::from(([0, 0, 0, 0], appConfig.appPort));
    tracing::info!("{} listening on http://{}", appConfig.appName, addr);

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind port");
    axum::serve(listener, app)
        .await
        .expect("Server error");
}
