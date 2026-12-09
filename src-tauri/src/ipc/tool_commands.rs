use super::payloads::*;
use crate::compute::brush_engine::BrushEngine;
use crate::compute::filters::FilterEngine;
use crate::compute::flood_fill::FloodFillEngine;
use crate::compute::shapes::ShapeRasterizer;
use crate::core::document::{Document, DocumentInfo};
use tauri::State;

/// Resolves target layer index and ensures it exists and is not locked before mutating or pushing history.
fn resolve_unlocked_layer_idx(
    doc: &Document,
    layer_id: Option<&str>,
    missing_err: &str,
) -> Result<usize, String> {
    let idx = match layer_id.or(doc.active_layer_id.as_deref()) {
        Some(id) => doc.layers.iter().position(|l| l.id == id),
        None => doc.layers.len().checked_sub(1),
    }
    .ok_or_else(|| missing_err.to_string())?;

    if doc.layers[idx].locked {
        return Err("Layer is locked".to_string());
    }
    Ok(idx)
}

#[tauri::command]
pub fn apply_brush_stroke(
    payload: StrokePayload,
    state: State<'_, SharedEngineState>,
) -> Result<String, String> {
    let mut guard = state.lock();
    let idx = resolve_unlocked_layer_idx(
        &guard.document,
        payload.layer_id.as_deref(),
        "No active layer to draw on",
    )?;
    let action_desc = payload
        .action_name
        .unwrap_or_else(|| "Brush Stroke".to_string());
    guard.push_history(action_desc);
    BrushEngine::apply_stroke(
        &mut guard.document.layers[idx].grid,
        &payload.points,
        &payload.settings,
    );
    Ok("Stroke applied".into())
}

#[tauri::command]
pub fn apply_flood_fill(
    payload: FloodFillPayload,
    state: State<'_, SharedEngineState>,
) -> Result<String, String> {
    let mut guard = state.lock();
    let idx = resolve_unlocked_layer_idx(
        &guard.document,
        payload.layer_id.as_deref(),
        "No active layer for fill",
    )?;
    guard.push_history("Paint Bucket Fill");

    let doc_w = guard.document.width;
    let doc_h = guard.document.height;
    let bounds = payload.bounds.map(|b| (b[0], b[1], b[2], b[3]));
    FloodFillEngine::fill(
        &mut guard.document.layers[idx].grid,
        doc_w,
        doc_h,
        payload.start_x,
        payload.start_y,
        payload.color,
        payload.tolerance,
        bounds,
    );

    Ok("Flood fill completed".into())
}

#[tauri::command]
pub fn apply_shape(
    payload: ShapePayload,
    state: State<'_, SharedEngineState>,
) -> Result<String, String> {
    let mut guard = state.lock();
    let idx = resolve_unlocked_layer_idx(
        &guard.document,
        payload.layer_id.as_deref(),
        "No active layer for shape",
    )?;
    guard.push_history(format!("Shape: {:?}", payload.shape_type));

    ShapeRasterizer::rasterize(
        &mut guard.document.layers[idx].grid,
        payload.shape_type,
        payload.start_x,
        payload.start_y,
        payload.end_x,
        payload.end_y,
        payload.stroke_color,
        payload.fill_color,
        payload.stroke_width,
        payload.radius,
        payload.has_fill,
        payload.has_stroke,
    );

    Ok("Shape rasterized".into())
}

#[tauri::command]
pub fn apply_gradient(
    payload: GradientPayload,
    state: State<'_, SharedEngineState>,
) -> Result<String, String> {
    let mut guard = state.lock();
    let idx = resolve_unlocked_layer_idx(
        &guard.document,
        payload.layer_id.as_deref(),
        "No active layer for gradient",
    )?;
    guard.push_history("Gradient Tool");

    let (doc_w, doc_h) = (guard.document.width as i32, guard.document.height as i32);
    let [x, y, width, height] = payload.bounds.unwrap_or([0, 0, doc_w, doc_h]);
    let dx = payload.end_x - payload.start_x;
    let dy = payload.end_y - payload.start_y;
    let length_sq = (dx * dx + dy * dy).max(f32::EPSILON);
    let opacity = payload.opacity.clamp(0.0, 1.0);
    let grid = &mut guard.document.layers[idx].grid;

    for py in y.max(0)..(y + height).min(doc_h) {
        for px in x.max(0)..(x + width).min(doc_w) {
            let t = (((px as f32 - payload.start_x) * dx + (py as f32 - payload.start_y) * dy)
                / length_sq)
                .clamp(0.0, 1.0);
            let color = |index: usize| {
                (payload.start_color[index] as f32
                    + (payload.end_color[index] as f32 - payload.start_color[index] as f32) * t)
                    .round() as u8
            };
            let alpha = ((payload.start_color[3] as f32
                + (payload.end_color[3] as f32 - payload.start_color[3] as f32) * t)
                * opacity)
                .round() as u8;
            grid.blend_pixel_cow(px, py, color(0), color(1), color(2), alpha);
        }
    }
    Ok("Gradient applied".into())
}

#[tauri::command]
pub fn move_layer_content(
    payload: MoveLayerPayload,
    state: State<'_, SharedEngineState>,
) -> Result<String, String> {
    let mut guard = state.lock();
    let _ =
        resolve_unlocked_layer_idx(&guard.document, Some(&payload.layer_id), "Layer not found")?;
    guard.push_history("Move Layer Content");
    guard
        .document
        .translate_layer(&payload.layer_id, payload.dx, payload.dy);
    Ok("Layer moved".into())
}

#[tauri::command]
pub fn clear_layer_region(
    payload: ClearRegionPayload,
    state: State<'_, SharedEngineState>,
) -> Result<String, String> {
    let mut guard = state.lock();
    let idx =
        resolve_unlocked_layer_idx(&guard.document, Some(&payload.layer_id), "Layer not found")?;
    guard.push_history("Clear Selection");
    guard.document.layers[idx].grid.clear_region(
        payload.x,
        payload.y,
        payload.width,
        payload.height,
    );
    Ok("Selection cleared".into())
}

#[tauri::command]
pub fn transform_layer(
    payload: TransformLayerPayload,
    state: State<'_, SharedEngineState>,
) -> Result<DocumentInfo, String> {
    let mut guard = state.lock();
    let _ =
        resolve_unlocked_layer_idx(&guard.document, Some(&payload.layer_id), "Layer not found")?;
    guard.push_history("Free Transform");
    if let Some(ref corners) = payload.warp_corners {
        guard.document.warp_layer(
            &payload.layer_id,
            payload.x,
            payload.y,
            payload.width,
            payload.height,
            corners,
        );
    } else {
        guard.document.transform_layer(
            &payload.layer_id,
            payload.x,
            payload.y,
            payload.width,
            payload.height,
            payload.rotation,
            payload.skew_x,
            payload.skew_y,
        );
    }
    Ok(guard.document.get_info())
}

#[tauri::command]
pub fn write_layer_pixels(
    payload: WriteRegionPayload,
    state: State<'_, SharedEngineState>,
) -> Result<String, String> {
    let mut guard = state.lock();
    let idx = resolve_unlocked_layer_idx(
        &guard.document,
        payload.layer_id.as_deref(),
        "No active layer to write",
    )?;
    guard.push_history("Write Pixel Region");

    guard.document.layers[idx].grid.write_region(
        payload.start_x,
        payload.start_y,
        payload.width,
        payload.height,
        &payload.data,
    );

    Ok("Region written".into())
}

#[tauri::command]
pub fn apply_layer_filter(
    payload: LayerFilterPayload,
    state: State<'_, SharedEngineState>,
) -> Result<DocumentInfo, String> {
    let mut guard = state.lock();
    let idx = resolve_unlocked_layer_idx(
        &guard.document,
        payload.layer_id.as_deref(),
        "No active layer for filter",
    )?;
    guard.push_history("Apply Image Filter");

    FilterEngine::apply_filter(&mut guard.document.layers[idx].grid, &payload.filter);
    Ok(guard.document.get_info())
}

#[tauri::command]
pub fn get_layer_histogram(
    layer_id: Option<String>,
    state: State<'_, SharedEngineState>,
) -> Result<Vec<u32>, String> {
    let guard = state.lock();
    let doc = &guard.document;

    let layer = match layer_id.as_deref().or(doc.active_layer_id.as_deref()) {
        Some(id) => doc.layers.iter().find(|l| l.id == id),
        None => doc.layers.last(),
    }
    .ok_or_else(|| "No active layer for histogram".to_string())?;

    let hist = FilterEngine::calculate_histogram(&layer.grid);
    Ok(hist.to_vec())
}

#[tauri::command]
pub fn layer_via_copy(
    payload: LayerViaCopyPayload,
    state: State<'_, SharedEngineState>,
) -> Result<DocumentInfo, String> {
    let mut guard = state.lock();
    guard.push_history("Layer via Copy");

    let active_id = guard.document.active_layer_id.clone().unwrap_or_default();
    let base_name = guard
        .document
        .layers
        .iter()
        .find(|l| l.id == active_id)
        .map(|l| l.name.clone())
        .unwrap_or_else(|| "Layer".to_string());

    let new_layer_id = guard.document.add_layer(format!("{} Copy", base_name));
    if let Some(new_layer) = guard
        .document
        .layers
        .iter_mut()
        .find(|l| l.id == new_layer_id)
    {
        new_layer.grid.write_region(
            payload.x,
            payload.y,
            payload.width,
            payload.height,
            &payload.data,
        );
    }

    Ok(guard.document.get_info())
}

#[tauri::command]
pub fn move_selection_content(
    payload: MoveSelectionPayload,
    state: State<'_, SharedEngineState>,
) -> Result<String, String> {
    let mut guard = state.lock();
    let idx = resolve_unlocked_layer_idx(
        &guard.document,
        payload.layer_id.as_deref(),
        "No active layer",
    )?;
    guard.push_history("Move Selection Content");

    let grid = &mut guard.document.layers[idx].grid;
    grid.clear_region(payload.x, payload.y, payload.width, payload.height);
    grid.write_region(
        payload.x + payload.dx,
        payload.y + payload.dy,
        payload.width,
        payload.height,
        &payload.data,
    );

    Ok("Selection moved".into())
}
