use super::payloads::*;
use crate::core::document::{Document, DocumentInfo};
use crate::core::history::HistoryEngine;
use tauri::State;

#[tauri::command]
pub fn create_document(
    title: String,
    width: u32,
    height: u32,
    dpi: Option<f32>,
    state: State<'_, SharedEngineState>,
) -> Result<DocumentInfo, String> {
    validate_dimensions(width, height)?;
    if dpi.is_some_and(|dpi| !dpi.is_finite() || dpi <= 0.0) {
        return Err("Invalid resolution".into());
    }
    let mut guard = state.lock();
    let new_doc = Document::with_dpi(title, width, height, dpi.unwrap_or(72.0));
    guard.document = new_doc.clone();
    guard.history = HistoryEngine::new(50);
    guard.history.push_state("Initialize Document", &new_doc);
    Ok(guard.document.get_info())
}

#[tauri::command]
pub fn set_document_dpi(
    dpi: f32,
    state: State<'_, SharedEngineState>,
) -> Result<DocumentInfo, String> {
    if !dpi.is_finite() || dpi <= 0.0 {
        return Err("Invalid resolution".into());
    }
    let mut guard = state.lock();
    guard.push_history(format!("Set Resolution to {} DPI", dpi));
    guard.document.set_dpi(dpi);
    Ok(guard.document.get_info())
}

#[tauri::command]
pub fn get_document_info(state: State<'_, SharedEngineState>) -> DocumentInfo {
    let guard = state.lock();
    guard.document.get_info()
}

#[tauri::command]
pub fn resize_document(
    width: u32,
    height: u32,
    anchor_x: Option<f32>,
    anchor_y: Option<f32>,
    background: Option<[u8; 4]>,
    state: State<'_, SharedEngineState>,
) -> Result<DocumentInfo, String> {
    validate_dimensions(width, height)?;
    let mut guard = state.lock();
    let old_w = guard.document.width as i32;
    let old_h = guard.document.height as i32;
    let new_w = width as i32;
    let new_h = height as i32;
    let dx = ((new_w - old_w) as f32 * anchor_x.unwrap_or(0.0).clamp(0.0, 1.0)).round() as i32;
    let dy = ((new_h - old_h) as f32 * anchor_y.unwrap_or(0.0).clamp(0.0, 1.0)).round() as i32;
    guard.push_history(format!("Canvas Size ({}×{})", width, height));
    for layer in &mut guard.document.layers {
        layer.grid.translate(dx, dy, new_w, new_h);
        if let Some(color) = background {
            if layer.layer_type == crate::core::layer::LayerType::Background {
                let inner_x0 = dx.clamp(0, new_w);
                let inner_x1 = (dx + old_w).clamp(0, new_w);
                let inner_y0 = dy.clamp(0, new_h);
                let inner_y1 = (dy + old_h).clamp(0, new_h);
                for y in 0..new_h {
                    if y < inner_y0 || y >= inner_y1 {
                        layer.grid.fill_horizontal_span(0, new_w - 1, y, color);
                    } else {
                        if inner_x0 > 0 {
                            layer.grid.fill_horizontal_span(0, inner_x0 - 1, y, color);
                        }
                        if inner_x1 < new_w {
                            layer
                                .grid
                                .fill_horizontal_span(inner_x1, new_w - 1, y, color);
                        }
                    }
                }
            }
        }
    }
    guard.document.resize(width, height);
    Ok(guard.document.get_info())
}

#[tauri::command]
pub fn rotate_document(
    degrees: u16,
    state: State<'_, SharedEngineState>,
) -> Result<DocumentInfo, String> {
    let mut guard = state.lock();
    guard.push_history(format!("Rotate Canvas {}°", degrees));
    guard.document.rotate(degrees);
    Ok(guard.document.get_info())
}

#[tauri::command]
pub fn flip_document(
    direction: String,
    state: State<'_, SharedEngineState>,
) -> Result<DocumentInfo, String> {
    let mut guard = state.lock();
    let cap_dir = if direction == "horizontal" {
        "Horizontal"
    } else {
        "Vertical"
    };
    guard.push_history(format!("Flip Canvas {}", cap_dir));
    guard.document.flip(&direction);
    Ok(guard.document.get_info())
}

#[tauri::command]
pub fn crop_document(
    payload: CropPayload,
    state: State<'_, SharedEngineState>,
) -> Result<DocumentInfo, String> {
    validate_dimensions(payload.width, payload.height)?;
    let mut guard = state.lock();
    guard.push_history(format!(
        "Crop Canvas ({}×{})",
        payload.width, payload.height
    ));
    guard
        .document
        .crop(payload.x, payload.y, payload.width, payload.height);
    Ok(guard.document.get_info())
}

/// Retrieve telemetry metrics from the Rust engine state
#[tauri::command]
pub fn get_engine_stats(state: State<'_, SharedEngineState>) -> EngineStats {
    let guard = state.lock();
    let total_tiles: usize = guard
        .document
        .layers
        .iter()
        .map(|l| l.grid.tile_count())
        .sum();
    let allocated_memory_mb = (total_tiles as f32).max(1.0);
    let history_nodes = guard.history.len();

    EngineStats {
        total_tiles,
        allocated_memory_mb,
        history_nodes,
        gpu_available: false,
    }
}

pub(crate) fn validate_dimensions(width: u32, height: u32) -> Result<(), String> {
    if width == 0
        || height == 0
        || width > 32768
        || height > 32768
        || width as u64 * height as u64 > 64 * 1024 * 1024
    {
        return Err(
            "Canvas must be positive, at most 32768 pixels per side and 64 megapixels total".into(),
        );
    }
    Ok(())
}

#[cfg(test)]
mod validation_tests {
    use super::validate_dimensions;
    #[test]
    fn rejects_invalid_or_excessive_dimensions() {
        assert!(validate_dimensions(0, 100).is_err());
        assert!(validate_dimensions(u32::MAX, u32::MAX).is_err());
        assert!(validate_dimensions(32768, 32768).is_err());
        assert!(validate_dimensions(8192, 8192).is_ok());
    }
}
