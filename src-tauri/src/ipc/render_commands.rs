use super::document_commands::validate_dimensions;
use super::payloads::*;
use std::io::Cursor;
use tauri::State;

#[tauri::command]
pub fn render_viewport(
    request: ViewportRenderRequest,
    state: State<'_, SharedEngineState>,
) -> Result<tauri::ipc::Response, String> {
    validate_dimensions(request.vw, request.vh)?;
    let doc = state.lock().document.clone();
    let rgba = doc.render_viewport_rgba(request.vx, request.vy, request.vw, request.vh);
    Ok(tauri::ipc::Response::new(rgba))
}

#[tauri::command]
pub fn render_layer_viewport(
    request: LayerViewportRenderRequest,
    state: State<'_, SharedEngineState>,
) -> Result<tauri::ipc::Response, String> {
    validate_dimensions(request.vw, request.vh)?;
    let doc = state.lock().document.clone();
    let rgba = doc
        .render_layer_viewport_rgba(
            &request.layer_id,
            request.vx,
            request.vy,
            request.vw,
            request.vh,
        )
        .ok_or_else(|| "Layer not found".to_string())?;

    Ok(tauri::ipc::Response::new(rgba))
}

#[tauri::command]
pub fn export_document_image(
    format: String,
    quality: Option<u8>,
    state: State<'_, SharedEngineState>,
) -> Result<tauri::ipc::Response, String> {
    let doc = state.lock().document.clone();
    let raw_rgba = doc.render_viewport_rgba(0, 0, doc.width, doc.height);

    let img_buffer = image::RgbaImage::from_raw(doc.width, doc.height, raw_rgba)
        .ok_or_else(|| "Failed to construct RGBA image buffer".to_string())?;

    let mut cursor = Cursor::new(Vec::new());
    let fmt_lower = format.to_lowercase();

    match fmt_lower.as_str() {
        "jpeg" | "jpg" => {
            let rgb_img = image::DynamicImage::ImageRgba8(img_buffer).to_rgb8();
            let q = quality.unwrap_or(92).clamp(1, 100);
            let mut encoder = image::codecs::jpeg::JpegEncoder::new_with_quality(&mut cursor, q);
            encoder
                .encode_image(&rgb_img)
                .map_err(|e| format!("JPEG encode error: {}", e))?;
        }
        "webp" => {
            img_buffer
                .write_to(&mut cursor, image::ImageFormat::WebP)
                .map_err(|e| format!("WebP encode error: {}", e))?;
        }
        "bmp" => {
            img_buffer
                .write_to(&mut cursor, image::ImageFormat::Bmp)
                .map_err(|e| format!("BMP encode error: {}", e))?;
        }
        "tiff" | "tif" => {
            img_buffer
                .write_to(&mut cursor, image::ImageFormat::Tiff)
                .map_err(|e| format!("TIFF encode error: {}", e))?;
        }
        "ico" => {
            img_buffer
                .write_to(&mut cursor, image::ImageFormat::Ico)
                .map_err(|e| format!("ICO encode error: {}", e))?;
        }
        _ => {
            img_buffer
                .write_to(&mut cursor, image::ImageFormat::Png)
                .map_err(|e| format!("PNG encode error: {}", e))?;
        }
    }

    Ok(tauri::ipc::Response::new(cursor.into_inner()))
}

#[tauri::command]
pub fn read_file_binary(path: String) -> Result<tauri::ipc::Response, String> {
    let bytes =
        std::fs::read(&path).map_err(|e| format!("Failed to read file '{}': {}", path, e))?;
    Ok(tauri::ipc::Response::new(bytes))
}
