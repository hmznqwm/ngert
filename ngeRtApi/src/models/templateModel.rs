use serde::{Deserialize, Serialize};
use sqlx::FromRow;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct TemplateField {
    pub key: String,
    pub label: String,
    pub fieldType: String,
    pub placeholder: String,
    pub required: bool,
    pub options: Option<Vec<String>>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct TemplateLayout {
    pub headerTitle: String,
    pub headerSubtitle: String,
    pub headerAddress: String,
    pub documentTitle: String,
    pub introText: String,
    pub closingText: String,
    pub signatureTitle: String,
    pub cityLabel: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, FromRow)]
pub struct TemplateRow {
    pub id: i64,
    pub code: String,
    pub name: String,
    pub description: String,
    pub schemaJson: String,
    pub layoutJson: String,
    pub createdAt: String,
    pub updatedAt: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct TemplateResponse {
    pub id: i64,
    pub code: String,
    pub name: String,
    pub description: String,
    pub fields: Vec<TemplateField>,
}
