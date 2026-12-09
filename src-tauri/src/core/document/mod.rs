pub mod layers;
pub mod transform;
pub mod warp;

use super::layer::{Layer, LayerMetadata};
use super::tile::{TileCoord, TILE_SIZE};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Clone, Serialize, Deserialize)]
pub struct DocumentInfo {
    pub id: String,
    pub title: String,
    pub width: u32,
    pub height: u32,
    pub dpi: f32,
    pub layers: Vec<LayerMetadata>,
    pub active_layer_id: Option<String>,
}

#[derive(Clone)]
pub struct Document {
    pub id: String,
    pub title: String,
    pub width: u32,
    pub height: u32,
    pub dpi: f32,
    pub layers: Vec<Layer>,
    pub active_layer_id: Option<String>,
}

impl Document {
    pub fn new(title: impl Into<String>, width: u32, height: u32) -> Self {
        Self::with_dpi(title, width, height, 72.0)
    }

    pub fn with_dpi(title: impl Into<String>, width: u32, height: u32, dpi: f32) -> Self {
        let mut base_layer = Layer::new("Background");

        // Fill base layer background with white tiles
        let tiles_x = (width + TILE_SIZE - 1) / TILE_SIZE;
        let tiles_y = (height + TILE_SIZE - 1) / TILE_SIZE;
        for ty in 0..tiles_y as i32 {
            for tx in 0..tiles_x as i32 {
                let coord = TileCoord::new(tx, ty, 0);
                let tile = super::tile::Tile::new_filled(coord, 255, 255, 255, 255);
                base_layer.grid.insert_tile(coord, tile);
            }
        }

        let draw_layer = Layer::new("Layer 1");
        let active_id = draw_layer.id.clone();

        Self {
            id: Uuid::new_v4().to_string(),
            title: title.into(),
            width,
            height,
            dpi: if dpi > 0.0 { dpi } else { 72.0 },
            layers: vec![base_layer, draw_layer],
            active_layer_id: Some(active_id),
        }
    }

    pub fn set_dpi(&mut self, dpi: f32) {
        if dpi > 0.0 {
            self.dpi = dpi;
        }
    }

    pub fn get_info(&self) -> DocumentInfo {
        DocumentInfo {
            id: self.id.clone(),
            title: self.title.clone(),
            width: self.width,
            height: self.height,
            dpi: self.dpi,
            layers: self.layers.iter().map(|l| l.get_metadata()).collect(),
            active_layer_id: self.active_layer_id.clone(),
        }
    }

    /// Frustum Culling: Calculates which tiles intersect the viewport bounding box
    pub fn get_visible_tile_coords(
        &self,
        vx: i32,
        vy: i32,
        vw: u32,
        vh: u32,
        lod: u8,
    ) -> Vec<TileCoord> {
        let scale = 1 << lod;
        let effective_size = (TILE_SIZE as i32) * scale;

        let start_tx = (vx / effective_size).max(0);
        let start_ty = (vy / effective_size).max(0);
        let end_tx = ((vx + vw as i32 + effective_size - 1) / effective_size)
            .min((self.width as i32 + effective_size - 1) / effective_size);
        let end_ty = ((vy + vh as i32 + effective_size - 1) / effective_size)
            .min((self.height as i32 + effective_size - 1) / effective_size);

        let mut coords = Vec::new();
        for ty in start_ty..end_ty {
            for tx in start_tx..end_tx {
                coords.push(TileCoord::new(tx, ty, lod));
            }
        }
        coords
    }

    /// Software composite rendering of viewport rectangle
    pub fn render_viewport_rgba(&self, vx: i32, vy: i32, vw: u32, vh: u32) -> Vec<u8> {
        let Some(buffer_size) = (vw as usize)
            .checked_mul(vh as usize)
            .and_then(|px| px.checked_mul(4))
        else {
            return Vec::new();
        };
        let mut buffer = vec![0u8; buffer_size];
        let coords = self.get_visible_tile_coords(vx, vy, vw, vh, 0);
        let mut clipping_base: Option<&Layer> = None;
        let vw_i = vw as i32;
        let vh_i = vh as i32;
        let ts = TILE_SIZE as i32;

        for layer in &self.layers {
            if !layer.is_clipped {
                clipping_base = Some(layer);
            }
            if !layer.visible || layer.opacity <= 0.0 {
                continue;
            }
            let layer_opacity = layer.opacity;
            let active_clip_base = if layer.is_clipped {
                match clipping_base.filter(|base| base.visible) {
                    Some(base) => Some(base),
                    None => continue,
                }
            } else {
                None
            };

            for coord in &coords {
                let Some(tile) = layer.grid.get_tile_ref(coord) else {
                    continue;
                };
                let base_tile = match active_clip_base {
                    Some(base) => match base.grid.get_tile_ref(coord) {
                        Some(bt) => Some(bt),
                        None => continue,
                    },
                    None => None,
                };

                let tile_x = coord.x * ts;
                let tile_y = coord.y * ts;

                let start_x = 0.max(vx - tile_x);
                let start_y = 0.max(vy - tile_y);
                let end_x = ts.min((vx + vw_i) - tile_x);
                let end_y = ts.min((vy + vh_i) - tile_y);
                if start_x >= end_x || start_y >= end_y {
                    continue;
                }

                for py in start_y..end_y {
                    let tile_row = (py as usize * TILE_SIZE as usize) * 4;
                    let buf_row = ((tile_y + py - vy) as usize * vw as usize) * 4;
                    for px in start_x..end_x {
                        let t_idx = tile_row + px as usize * 4;
                        let src_a = tile.data[t_idx + 3];
                        if src_a == 0 {
                            continue;
                        }
                        let mask = match base_tile {
                            Some(bt) => {
                                let ba = bt.data[t_idx + 3];
                                if ba == 0 {
                                    continue;
                                }
                                ba as f32 * (1.0 / 255.0)
                            }
                            None => 1.0,
                        };
                        let b_idx = buf_row + (tile_x + px - vx) as usize * 4;
                        let pixel = [
                            tile.data[t_idx],
                            tile.data[t_idx + 1],
                            tile.data[t_idx + 2],
                            src_a,
                        ];
                        let backdrop = [
                            buffer[b_idx],
                            buffer[b_idx + 1],
                            buffer[b_idx + 2],
                            buffer[b_idx + 3],
                        ];
                        let output = crate::core::blend::composite(
                            backdrop,
                            pixel,
                            layer_opacity * mask,
                            layer.blend_mode,
                        );
                        buffer[b_idx..b_idx + 4].copy_from_slice(&output);
                    }
                }
            }
        }
        buffer
    }

    /// Render a specific layer directly into a caller-provided RGBA buffer using scanline copies.
    pub fn render_layer_viewport_rgba_into(
        &self,
        layer_id: &str,
        vx: i32,
        vy: i32,
        vw: u32,
        vh: u32,
        buffer: &mut [u8],
    ) -> bool {
        let Some(layer) = self.layers.iter().find(|l| l.id == layer_id) else {
            return false;
        };
        let Some(expected_len) = (vw as usize)
            .checked_mul(vh as usize)
            .and_then(|px| px.checked_mul(4))
        else {
            return false;
        };
        if buffer.len() < expected_len {
            return false;
        }
        buffer[..expected_len].fill(0);

        let ts = TILE_SIZE as i32;
        let vw_i = vw as i32;
        let vh_i = vh as i32;

        for coord in self.get_visible_tile_coords(vx, vy, vw, vh, 0) {
            if let Some(tile) = layer.grid.get_tile_ref(&coord) {
                let tile_x = coord.x * ts;
                let tile_y = coord.y * ts;

                let start_x = 0.max(vx - tile_x);
                let start_y = 0.max(vy - tile_y);
                let end_x = ts.min((vx + vw_i) - tile_x);
                let end_y = ts.min((vy + vh_i) - tile_y);
                if start_x >= end_x || start_y >= end_y {
                    continue;
                }

                let copy_bytes = (end_x - start_x) as usize * 4;
                let dst_col = (tile_x + start_x - vx) as usize * 4;

                for py in start_y..end_y {
                    let src_off = (py as usize * TILE_SIZE as usize + start_x as usize) * 4;
                    let dst_off = ((tile_y + py - vy) as usize * vw as usize) * 4 + dst_col;
                    buffer[dst_off..dst_off + copy_bytes]
                        .copy_from_slice(&tile.data[src_off..src_off + copy_bytes]);
                }
            }
        }
        true
    }

    /// Render a specific layer to RGBA buffer
    pub fn render_layer_viewport_rgba(
        &self,
        layer_id: &str,
        vx: i32,
        vy: i32,
        vw: u32,
        vh: u32,
    ) -> Option<Vec<u8>> {
        let buffer_size = (vw as usize)
            .checked_mul(vh as usize)
            .and_then(|px| px.checked_mul(4))?;
        let mut buffer = vec![0u8; buffer_size];
        if self.render_layer_viewport_rgba_into(layer_id, vx, vy, vw, vh, &mut buffer) {
            Some(buffer)
        } else {
            None
        }
    }
}
