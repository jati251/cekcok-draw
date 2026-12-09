mod stamps;

use crate::core::sparse_grid::SparseTileGrid;
use crate::core::tile::TILE_SIZE;
use serde::{Deserialize, Serialize};
use stamps::{stamp_to_accumulator, TileAlphaAccumulator};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "snake_case")]
pub enum BrushType {
    #[default]
    RoundSoft,
    RoundHard,
    Calligraphy,
    Pencil,
    Charcoal,
    Watercolor,
    OilImpasto,
    Spray,
    Marker,
    Pixel,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct BrushPoint {
    pub x: f32,
    pub y: f32,
    pub pressure: f32, // 0.0 to 1.0
    #[serde(default)]
    pub tilt_x: Option<f32>,
    #[serde(default)]
    pub tilt_y: Option<f32>,
    #[serde(default)]
    pub twist: Option<f32>,
    #[serde(default)]
    pub velocity: Option<f32>,
    #[serde(default)]
    pub timestamp: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BrushSettings {
    #[serde(rename = "type", default)]
    pub brush_type: BrushType,
    pub size: f32,
    pub hardness: f32,  // 0.0 (soft) to 1.0 (hard)
    pub opacity: f32,   // 0.0 to 1.0
    pub flow: f32,      // 0.0 to 1.0
    pub spacing: f32,   // percentage of radius, e.g. 0.15
    pub color: [u8; 4], // RGBA
    #[serde(default)]
    pub angle: Option<f32>,
    #[serde(default)]
    pub grain: Option<f32>,
    #[serde(default)]
    pub scatter: Option<f32>,
    #[serde(default = "default_true")]
    pub pressure_size: bool,
    #[serde(default = "default_true")]
    pub pressure_opacity: bool,
    #[serde(default)]
    pub pressure_flow: bool,
    #[serde(default)]
    pub smoothing: Option<f32>,
    #[serde(default)]
    pub velocity_sensitivity: Option<f32>,
    #[serde(default)]
    pub taper: Option<f32>,
}

impl Default for BrushSettings {
    fn default() -> Self {
        Self {
            brush_type: BrushType::RoundSoft,
            size: 28.0,
            hardness: 0.8,
            opacity: 1.0,
            flow: 1.0,
            spacing: 0.15,
            color: [37, 99, 235, 255],
            angle: Some(45.0),
            grain: Some(0.5),
            scatter: Some(0.5),
            pressure_size: true,
            pressure_opacity: true,
            pressure_flow: false,
            smoothing: Some(0.15),
            velocity_sensitivity: Some(0.0),
            taper: Some(0.0),
        }
    }
}

pub struct BrushEngine;

impl BrushEngine {
    /// Applies a smooth stroke using a tile-based scratch buffer with dirty-bbox compositing
    /// and Catmull-Rom spline interpolation for all 10 brush styles.
    pub fn apply_stroke(
        grid: &mut SparseTileGrid,
        points: &[BrushPoint],
        settings: &BrushSettings,
    ) {
        if points.is_empty() || !settings.size.is_finite() {
            return;
        }

        let mut clean_points: Vec<BrushPoint> = Vec::with_capacity(points.len());
        for p in points {
            if !p.x.is_finite() || !p.y.is_finite() {
                continue;
            }
            if let Some(last) = clean_points.last() {
                let dx = p.x - last.x;
                let dy = p.y - last.y;
                if dx * dx + dy * dy >= 1.0 {
                    clean_points.push(*p);
                }
            } else {
                clean_points.push(*p);
            }
        }
        let points = &clean_points;
        if points.is_empty() {
            return;
        }

        let mut accumulator = TileAlphaAccumulator::new();
        let clamped_size = settings.size.clamp(1.0, 2000.0);
        let radius = (clamped_size * 0.5).max(1.0);
        let step_size = (radius * settings.spacing.clamp(0.05, 1.0)).max(1.0);

        if points.len() == 1 {
            let p = points[0];
            stamp_to_accumulator(
                &mut accumulator,
                p.x,
                p.y,
                p.pressure,
                p.velocity.unwrap_or(0.0),
                settings,
            );
        } else if points.len() == 2 {
            let p0 = points[0];
            let p1 = points[1];
            let dx = p1.x - p0.x;
            let dy = p1.y - p0.y;
            let dist = (dx * dx + dy * dy).sqrt();
            let steps = ((dist / step_size).ceil() as usize).clamp(1, 2048);
            for i in 0..=steps {
                let t = i as f32 / steps as f32;
                let v0 = p0.velocity.unwrap_or(0.0);
                let v1 = p1.velocity.unwrap_or(0.0);
                stamp_to_accumulator(
                    &mut accumulator,
                    p0.x + dx * t,
                    p0.y + dy * t,
                    p0.pressure + (p1.pressure - p0.pressure) * t,
                    v0 + (v1 - v0) * t,
                    settings,
                );
            }
        } else {
            for i in 0..points.len() - 1 {
                let p0 = if i > 0 { points[i - 1] } else { points[i] };
                let p1 = points[i];
                let p2 = points[i + 1];
                let p3 = if i + 2 < points.len() {
                    points[i + 2]
                } else {
                    p2
                };

                let dist = ((p2.x - p1.x).powi(2) + (p2.y - p1.y).powi(2)).sqrt();
                let steps = ((dist / step_size).ceil() as usize).clamp(1, 2048);
                let v1 = p1.velocity.unwrap_or(0.0);
                let v2 = p2.velocity.unwrap_or(0.0);

                for step in 0..steps {
                    let t = step as f32 / steps as f32;
                    let (x, y) = Self::catmull_rom_point(p0, p1, p2, p3, t);
                    stamp_to_accumulator(
                        &mut accumulator,
                        x,
                        y,
                        p1.pressure + (p2.pressure - p1.pressure) * t,
                        v1 + (v2 - v1) * t,
                        settings,
                    );
                }
            }
            if let Some(last_p) = points.last() {
                stamp_to_accumulator(
                    &mut accumulator,
                    last_p.x,
                    last_p.y,
                    last_p.pressure,
                    last_p.velocity.unwrap_or(0.0),
                    settings,
                );
            }
        }

        Self::composite_accumulator(grid, accumulator, settings);
    }

    fn composite_accumulator(
        grid: &mut SparseTileGrid,
        accumulator: TileAlphaAccumulator,
        settings: &BrushSettings,
    ) {
        let stroke_opacity = settings.opacity.clamp(0.0, 1.0);
        let color = settings.color;
        let is_eraser = color[3] == 0;
        let color_a = if is_eraser {
            1.0
        } else {
            color[3] as f32 * (1.0 / 255.0)
        };
        let src_r = color[0] as f32 * (1.0 / 255.0);
        let src_g = color[1] as f32 * (1.0 / 255.0);
        let src_b = color[2] as f32 * (1.0 / 255.0);
        let opacity_scale = stroke_opacity * color_a;

        for (coord, entry) in accumulator.tiles {
            if entry.min_x > entry.max_x || entry.min_y > entry.max_y {
                continue;
            }
            let tile = grid.get_or_create_mut(coord);
            let dst_data = &mut tile.data;

            for ly in entry.min_y..=entry.max_y {
                let row_idx = ly * TILE_SIZE as usize;
                for lx in entry.min_x..=entry.max_x {
                    let i = row_idx + lx;
                    let alpha = entry.alpha[i];
                    if alpha == 0 {
                        continue;
                    }
                    let final_a = (alpha as f32 * opacity_scale).round().clamp(0.0, 255.0) as u8;
                    if final_a == 0 {
                        continue;
                    }

                    let offset = i * 4;
                    let dst_a = dst_data[offset + 3] as f32 * (1.0 / 255.0);
                    let sa = final_a as f32 * (1.0 / 255.0);
                    let inv_sa = 1.0 - sa;

                    if is_eraser {
                        let out_a = dst_a * inv_sa;
                        if out_a > 0.0001 {
                            dst_data[offset + 3] = (out_a.clamp(0.0, 1.0) * 255.0).round() as u8;
                        } else {
                            dst_data[offset..offset + 4].fill(0);
                        }
                    } else {
                        let dst_r = dst_data[offset] as f32 * (1.0 / 255.0);
                        let dst_g = dst_data[offset + 1] as f32 * (1.0 / 255.0);
                        let dst_b = dst_data[offset + 2] as f32 * (1.0 / 255.0);
                        let out_a = sa + dst_a * inv_sa;
                        if out_a > 0.0001 {
                            let inv_out_a = 1.0 / out_a;
                            let out_r = (src_r * sa + dst_r * dst_a * inv_sa) * inv_out_a;
                            let out_g = (src_g * sa + dst_g * dst_a * inv_sa) * inv_out_a;
                            let out_b = (src_b * sa + dst_b * dst_a * inv_sa) * inv_out_a;
                            dst_data[offset] = (out_r.clamp(0.0, 1.0) * 255.0).round() as u8;
                            dst_data[offset + 1] = (out_g.clamp(0.0, 1.0) * 255.0).round() as u8;
                            dst_data[offset + 2] = (out_b.clamp(0.0, 1.0) * 255.0).round() as u8;
                            dst_data[offset + 3] = (out_a.clamp(0.0, 1.0) * 255.0).round() as u8;
                        }
                    }
                }
            }
            tile.is_dirty = true;
        }
    }

    #[inline]
    fn catmull_rom_point(
        p0: BrushPoint,
        p1: BrushPoint,
        p2: BrushPoint,
        p3: BrushPoint,
        t: f32,
    ) -> (f32, f32) {
        let t2 = t * t;
        let t3 = t2 * t;
        let x = 0.5
            * ((2.0 * p1.x)
                + (-p0.x + p2.x) * t
                + (2.0 * p0.x - 5.0 * p1.x + 4.0 * p2.x - p3.x) * t2
                + (-p0.x + 3.0 * p1.x - 3.0 * p2.x + p3.x) * t3);
        let y = 0.5
            * ((2.0 * p1.y)
                + (-p0.y + p2.y) * t
                + (2.0 * p0.y - 5.0 * p1.y + 4.0 * p2.y - p3.y) * t2
                + (-p0.y + 3.0 * p1.y - 3.0 * p2.y + p3.y) * t3);
        (x, y)
    }
}
