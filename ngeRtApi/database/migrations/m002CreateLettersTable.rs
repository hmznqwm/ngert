use sqlx::SqlitePool;

pub async fn up(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS letters (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            templateId INTEGER NOT NULL,
            templateCode TEXT NOT NULL,
            templateName TEXT NOT NULL,
            letterNumber TEXT NOT NULL UNIQUE,
            recipientName TEXT NOT NULL,
            payloadJson TEXT NOT NULL,
            pdfFilename TEXT NOT NULL,
            pdfPath TEXT NOT NULL,
            createdAt TEXT NOT NULL,
            FOREIGN KEY (templateId) REFERENCES templates(id)
        )
        "#,
    )
    .execute(pool)
    .await?;

    Ok(())
}
