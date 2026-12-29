use std::env;
use std::path::PathBuf;

#[derive(Clone, Debug)]
pub struct AppConfig {
    pub appName: String,
    pub appPort: u16,
    pub databaseUrl: String,
    pub pdfDir: PathBuf,
    pub templateDir: PathBuf,
}

impl AppConfig {
    pub fn fromEnv() -> Self {
        let appName = env::var("APP_NAME").unwrap_or_else(|_| "ngeRtApi".to_string());
        let appPort = env::var("APP_PORT")
            .ok()
            .and_then(|p| p.parse::<u16>().ok())
            .unwrap_or(8080);
        let dbFile = env::var("DB_DATABASE").unwrap_or_else(|_| "database/database.sqlite".to_string());
        let databaseUrl = if dbFile.starts_with("sqlite:") {
            dbFile
        } else {
            format!("sqlite://{}?mode=rwc", dbFile)
        };
        let pdfDir = PathBuf::from(env::var("STORAGE_PDF_DIR").unwrap_or_else(|_| "storage/pdfs".to_string()));
        let templateDir = PathBuf::from(env::var("STORAGE_TEMPLATE_DIR").unwrap_or_else(|_| "storage/templates".to_string()));

        Self {
            appName,
            appPort,
            databaseUrl,
            pdfDir,
            templateDir,
        }
    }
}
