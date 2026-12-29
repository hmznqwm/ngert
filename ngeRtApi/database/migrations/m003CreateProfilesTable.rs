use sqlx::SqlitePool;

pub async fn up(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS rtProfiles (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            rtNumber TEXT NOT NULL,
            rwNumber TEXT NOT NULL,
            villageName TEXT NOT NULL,
            districtName TEXT NOT NULL,
            cityName TEXT NOT NULL,
            secretariatAddress TEXT NOT NULL,
            chairpersonName TEXT NOT NULL,
            rwChairpersonName TEXT NOT NULL,
            letterSeriesCode TEXT NOT NULL,
            logoBase64 TEXT NOT NULL,
            signatureBase64 TEXT NOT NULL,
            stampBase64 TEXT NOT NULL,
            updatedAt TEXT NOT NULL
        )
        "#,
    )
    .execute(pool)
    .await?;

    Ok(())
}
