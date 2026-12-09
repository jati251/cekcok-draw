use super::{BrushSettings, BrushType};
use crate::core::tile::{TileCoord, TILE_PIXELS, TILE_SIZE};
use std::collections::HashMap;

#[inline]
fn pseudo_noise(x: f32, y: f32, seed: f32) -> f32 {
    let n = ((x * 12.9898 + y * 78.233 + seed).sin() * 43758.5453).fract();
    n.abs()
}

pub(super) struct TileAlphaEntry {
    pub alpha: Box<[u8; TILE_PIXELS]>,
    pub min_x: usize,
    pub min_y: usize,
    pub max_x: usize,
    pub max_y: usize,
}

impl TileAlphaEntry {
    fn new() -> Self {
        let alpha: Box<[u8; TILE_PIXELS]> = vec![0u8; TILE_PIXELS]
            .into_boxed_slice()
            .try_into()
            .expect("TILE_PIXELS slice length mismatch");
        Self {
            alpha,
            min_x: TILE_SIZE as usize,
            min_y: TILE_SIZE as usize,
            max_x: 0,
            max_y: 0,
        }
    }

    #[inline]
    fn expand_bounds(&mut self, lx0: usize, ly0: usize, lx1: usize, ly1: usize) {
        if lx0 < self.min_x {
            self.min_x = lx0;
        }
        if ly0 < self.min_y {
            self.min_y = ly0;
        }
        if lx1 > self.max_x {
            self.max_x = lx1;
        }
        if ly1 > self.max_y {
            self.max_y = ly1;
        }
    }
}

pub(super) struct TileAlphaAccumulator {
    pub tiles: HashMap<TileCoord, TileAlphaEntry>,
}

impl TileAlphaAccumulator {
    pub fn new() -> Self {
        Self {
            tiles: HashMap::with_capacity(16),
        }
    }

    #[inline]
    fn get_or_create_tile(&mut self, coord: TileCoord) -> &mut TileAlphaEntry {
        self.tiles.entry(coord).or_insert_with(TileAlphaEntry::new)
    }
}

pub(super) fn stamp_to_accumulator(
    accumulator: &mut TileAlphaAccumulator,
    center_x: f32,
    center_y: f32,
    pressure: f32,
    velocity: f32,
    settings: &BrushSettings,
) {
    if !center_x.is_finite() || !center_y.is_finite() {
        return;
    }
    let p_clamped = pressure.clamp(0.0, 1.0);
    let clamped_size = settings.size.clamp(1.0, 2000.0);
    let mut eff_radius = if settings.pressure_size {
        (clamped_size * 0.5 * (0.08 + 0.92 * p_clamped)).max(0.75)
    } else {
        (clamped_size * 0.5).max(0.75)
    };
    let taper = settings.taper.unwrap_or(0.0);
    let vel_sens = settings.velocity_sensitivity.unwrap_or(0.0);
    if taper > 0.0 && vel_sens > 0.0 {
        let speed_factor = (velocity / 3.0).min(1.0) * vel_sens;
        eff_radius *= 1.0 - speed_factor * taper;
    }
    eff_radius = eff_radius.clamp(0.75, 1000.0);
    let eff_radius_sq = eff_radius * eff_radius;
    let hardness = settings.hardness.clamp(0.0, 0.999);
    let inner_radius = eff_radius * hardness;

    let min_x = (center_x - eff_radius).floor() as i32;
    let max_x = (center_x + eff_radius).ceil() as i32;
    let min_y = (center_y - eff_radius).floor() as i32;
    let max_y = (center_y + eff_radius).ceil() as i32;

    if max_x < 0 || max_y < 0 {
        return;
    }

    let base_flow = settings.flow.clamp(0.01, 1.0);
    let mut flow = base_flow;
    if settings.pressure_opacity || settings.pressure_flow {
        flow *= 0.05 + 0.95 * p_clamped;
    }
    let angle_rad = settings.angle.unwrap_or(45.0).to_radians();
    let (sin_a, cos_a) = angle_rad.sin_cos();
    let grain = settings.grain.unwrap_or(0.5);
    let scatter = settings.scatter.unwrap_or(0.5);

    let ts = TILE_SIZE as i32;
    let min_tx = min_x.max(0) / ts;
    let max_tx = max_x.max(0) / ts;
    let min_ty = min_y.max(0) / ts;
    let max_ty = max_y.max(0) / ts;

    for ty in min_ty..=max_ty {
        for tx in min_tx..=max_tx {
            let tile_doc_x0 = tx * ts;
            let tile_doc_y0 = ty * ts;
            let px_start = min_x.max(tile_doc_x0);
            let px_end = max_x.min(tile_doc_x0 + ts - 1);
            let py_start = min_y.max(tile_doc_y0);
            let py_end = max_y.min(tile_doc_y0 + ts - 1);
            if px_start > px_end || py_start > py_end {
                continue;
            }

            let entry = accumulator.get_or_create_tile(TileCoord::new(tx, ty, 0));
            entry.expand_bounds(
                (px_start - tile_doc_x0) as usize,
                (py_start - tile_doc_y0) as usize,
                (px_end - tile_doc_x0) as usize,
                (py_end - tile_doc_y0) as usize,
            );
            let tile_buf = &mut entry.alpha;

            for py in py_start..=py_end {
                let local_y = (py - tile_doc_y0) as usize;
                let row_offset = local_y * (TILE_SIZE as usize);
                let dy = py as f32 + 0.5 - center_y;

                for px in px_start..=px_end {
                    let local_x = (px - tile_doc_x0) as usize;
                    let dx = px as f32 + 0.5 - center_x;
                    let alpha_factor = eval_brush_alpha(
                        settings.brush_type,
                        px,
                        py,
                        dx,
                        dy,
                        eff_radius,
                        eff_radius_sq,
                        inner_radius,
                        cos_a,
                        sin_a,
                        grain,
                        scatter,
                    );
                    let stamp_a = (alpha_factor * flow * 255.0).round().clamp(0.0, 255.0) as u8;
                    if stamp_a > 0 {
                        let idx = row_offset + local_x;
                        tile_buf[idx] = tile_buf[idx].max(stamp_a);
                    }
                }
            }
        }
    }
}

#[allow(clippy::too_many_arguments)]
#[inline]
fn eval_brush_alpha(
    brush_type: BrushType,
    px: i32,
    py: i32,
    dx: f32,
    dy: f32,
    eff_radius: f32,
    eff_radius_sq: f32,
    inner_radius: f32,
    cos_a: f32,
    sin_a: f32,
    grain: f32,
    scatter: f32,
) -> f32 {
    let dist_sq = dx * dx + dy * dy;
    match brush_type {
        BrushType::RoundSoft => {
            if dist_sq > eff_radius_sq {
                return 0.0;
            }
            let dist = dist_sq.sqrt();
            if dist <= inner_radius {
                1.0
            } else {
                let t = ((dist - inner_radius) / (eff_radius - inner_radius).max(0.001))
                    .clamp(0.0, 1.0);
                0.5 * (1.0 + (std::f32::consts::PI * t).cos())
            }
        }
        BrushType::RoundHard => {
            if dist_sq > eff_radius_sq {
                return 0.0;
            }
            ((eff_radius - dist_sq.sqrt()) * 1.5).clamp(0.0, 1.0)
        }
        BrushType::Calligraphy => {
            let rot_x = dx * cos_a + dy * sin_a;
            let rot_y = -dx * sin_a + dy * cos_a;
            let ry = (eff_radius * 0.25).max(0.5);
            let el_dist_sq = (rot_x * rot_x) / eff_radius_sq + (rot_y * rot_y) / (ry * ry);
            if el_dist_sq <= 1.0 {
                ((1.0 - el_dist_sq.sqrt()) * 3.0).clamp(0.0, 1.0)
            } else {
                0.0
            }
        }
        BrushType::Pencil => {
            if dist_sq > eff_radius_sq {
                return 0.0;
            }
            let noise = pseudo_noise(px as f32, py as f32, 42.0);
            let threshold = 1.0 - (grain * 0.7 + 0.2);
            if noise > threshold {
                (1.0 - dist_sq.sqrt() / eff_radius).powf(0.7) * (0.4 + noise * 0.6)
            } else {
                0.0
            }
        }
        BrushType::Charcoal => {
            if dist_sq > eff_radius_sq {
                return 0.0;
            }
            let n1 = pseudo_noise(px as f32 * 1.5, py as f32 * 1.5, 99.0);
            let n2 = pseudo_noise(px as f32 * 3.0, py as f32 * 3.0, 199.0);
            let comb = n1 * 0.6 + n2 * 0.4;
            if comb > 0.25 {
                (1.0 - dist_sq.sqrt() / eff_radius).max(0.0).sqrt() * comb * 1.2
            } else {
                0.0
            }
        }
        BrushType::Watercolor => {
            if dist_sq > eff_radius_sq {
                return 0.0;
            }
            let norm_dist = dist_sq.sqrt() / eff_radius;
            let ring = 0.4 + 0.6 * (-((norm_dist - 0.85) / 0.18).powi(2)).exp();
            let edge_fade = ((1.0 - norm_dist) * 5.0).clamp(0.0, 1.0);
            ring * edge_fade * 0.8
        }
        BrushType::OilImpasto => {
            if dist_sq > eff_radius_sq {
                return 0.0;
            }
            let bristle_wave = ((dx * cos_a + dy * sin_a) * 2.0).sin().abs();
            (1.0 - dist_sq.sqrt() / eff_radius).max(0.0) * (0.35 + 0.65 * bristle_wave)
        }
        BrushType::Spray => {
            if dist_sq > eff_radius_sq {
                return 0.0;
            }
            let p_noise = pseudo_noise(px as f32, py as f32, 777.0);
            let density = (1.0 - dist_sq.sqrt() / eff_radius) * (scatter * 0.8 + 0.2);
            if p_noise < density * 0.35 {
                0.7 + p_noise * 0.3
            } else {
                0.0
            }
        }
        BrushType::Marker => {
            let rot_x = (dx * cos_a + dy * sin_a).abs();
            let rot_y = (-dx * sin_a + dy * cos_a).abs();
            let half_h = (eff_radius * 0.35).max(0.5);
            if rot_x <= eff_radius && rot_y <= half_h {
                let edge_x = ((eff_radius - rot_x) * 2.0).clamp(0.0, 1.0);
                let edge_y = ((half_h - rot_y) * 2.0).clamp(0.0, 1.0);
                edge_x * edge_y * 0.75
            } else {
                0.0
            }
        }
        BrushType::Pixel => {
            if dx.abs() <= eff_radius && dy.abs() <= eff_radius {
                1.0
            } else {
                0.0
            }
        }
    }
}
