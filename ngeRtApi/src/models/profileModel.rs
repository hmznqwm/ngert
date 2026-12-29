use serde::{Deserialize, Serialize};
use sqlx::FromRow;

#[derive(Clone, Debug, Serialize, Deserialize, FromRow)]
pub struct RtProfileRow {
    pub id: i64,
    pub rtNumber: String,
    pub rwNumber: String,
    pub villageName: String,
    pub districtName: String,
    pub cityName: String,
    pub secretariatAddress: String,
    pub chairpersonName: String,
    pub rwChairpersonName: String,
    pub letterSeriesCode: String,
    pub logoBase64: String,
    pub signatureBase64: String,
    pub stampBase64: String,
    pub updatedAt: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct SaveProfileRequest {
    pub rtNumber: String,
    pub rwNumber: String,
    pub villageName: String,
    pub districtName: String,
    pub cityName: String,
    pub secretariatAddress: Option<String>,
    pub chairpersonName: String,
    pub rwChairpersonName: Option<String>,
    pub letterSeriesCode: Option<String>,
    pub logoBase64: Option<String>,
    pub signatureBase64: Option<String>,
    pub stampBase64: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ProcessImageRequest {
    pub imageBase64: String,
    pub assetType: String,
    pub removeBackground: bool,
}
