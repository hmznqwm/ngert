use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use std::collections::HashMap;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct GenerateLetterRequest {
    pub templateCode: String,
    pub fields: HashMap<String, String>,
}

#[derive(Clone, Debug, Serialize, Deserialize, FromRow)]
pub struct LetterRow {
    pub id: i64,
    pub templateId: i64,
    pub templateCode: String,
    pub templateName: String,
    pub letterNumber: String,
    pub recipientName: String,
    pub payloadJson: String,
    pub pdfFilename: String,
    pub pdfPath: String,
    pub createdAt: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct LetterResponse {
    pub id: i64,
    pub templateCode: String,
    pub templateName: String,
    pub letterNumber: String,
    pub recipientName: String,
    pub pdfFilename: String,
    pub pdfUrl: String,
    pub createdAt: String,
}
