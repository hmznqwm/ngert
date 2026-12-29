pub mod m001CreateTemplatesTable;
pub mod m002CreateLettersTable;
pub mod m003CreateProfilesTable;

use sqlx::SqlitePool;

pub async fn runAll(pool: &SqlitePool) -> Result<(), sqlx::Error> {
    m001CreateTemplatesTable::up(pool).await?;
    m002CreateLettersTable::up(pool).await?;
    m003CreateProfilesTable::up(pool).await?;
    Ok(())
}
