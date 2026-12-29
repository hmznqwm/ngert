use chrono::Utc;
use serde::Deserialize;
use sqlx::SqlitePool;
use std::collections::HashMap;
use std::fs;
use std::path::Path;

use crate::models::templateModel::{TemplateField, TemplateLayout, TemplateRow};

#[derive(Deserialize)]
struct TemplateSeedFile {
    code: String,
    name: String,
    description: String,
    fields: Vec<TemplateField>,
    layout: TemplateLayout,
}

pub async fn seedTemplatesFromDir(pool: &SqlitePool, templateDir: &Path) -> Result<(), String> {
    if !templateDir.exists() {
        return Ok(());
    }

    let entries = fs::read_dir(templateDir).map_err(|e| format!("Failed reading template dir: {}", e))?;
    let now = Utc::now().to_rfc3339();

    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|s| s.to_str()) != Some("json") {
            continue;
        }

        let raw = fs::read_to_string(&path)
            .map_err(|e| format!("Failed reading template {:?}: {}", path, e))?;
        let parsed: TemplateSeedFile = serde_json::from_str(&raw)
            .map_err(|e| format!("Invalid template JSON {:?}: {}", path, e))?;

        let schemaJson = serde_json::to_string(&parsed.fields)
            .map_err(|e| format!("Failed serializing schema: {}", e))?;
        let layoutJson = serde_json::to_string(&parsed.layout)
            .map_err(|e| format!("Failed serializing layout: {}", e))?;

        sqlx::query(
            r#"
            INSERT INTO templates (code, name, description, schemaJson, layoutJson, createdAt, updatedAt)
            VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
            ON CONFLICT(code) DO UPDATE SET
                name = excluded.name,
                description = excluded.description,
                schemaJson = excluded.schemaJson,
                layoutJson = excluded.layoutJson,
                updatedAt = excluded.updatedAt
            "#,
        )
        .bind(&parsed.code)
        .bind(&parsed.name)
        .bind(&parsed.description)
        .bind(&schemaJson)
        .bind(&layoutJson)
        .bind(&now)
        .bind(&now)
        .execute(pool)
        .await
        .map_err(|e| format!("Failed upserting template: {}", e))?;
    }

    Ok(())
}

pub fn interpolatePlaceholders(templateText: &str, values: &HashMap<String, String>) -> String {
    let mut output = templateText.to_string();
    for (key, value) in values {
        let token = format!("{{{{{}}}}}", key);
        output = output.replace(&token, value.trim());
    }
    output
}

pub fn validateRequiredFields(
    fields: &[TemplateField],
    input: &HashMap<String, String>,
) -> Result<(), Vec<String>> {
    let mut errors = Vec::new();
    for field in fields {
        if field.required {
            let val = input.get(&field.key).map(|s| s.trim()).unwrap_or("");
            if val.is_empty() {
                errors.push(format!("{} wajib diisi", field.label));
            }
        }
    }
    if errors.is_empty() {
        Ok(())
    } else {
        Err(errors)
    }
}

pub fn parseTemplateRow(row: &TemplateRow) -> Result<(Vec<TemplateField>, TemplateLayout), String> {
    let fields: Vec<TemplateField> = serde_json::from_str(&row.schemaJson)
        .map_err(|e| format!("Invalid schemaJson: {}", e))?;
    let layout: TemplateLayout = serde_json::from_str(&row.layoutJson)
        .map_err(|e| format!("Invalid layoutJson: {}", e))?;
    Ok((fields, layout))
}
