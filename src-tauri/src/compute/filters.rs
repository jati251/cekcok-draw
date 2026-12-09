use crate::core::sparse_grid::SparseTileGrid;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum LayerFilter {
    Invert,
    Desaturate,
    BrightnessContrast {
        brightness: f32,
        contrast: f32,
    },
    HueSaturation {
        hue: f32,
        saturation: f32,
        lightness: f32,
    },
    Levels {
        in_black: u8,
        in_gamma: f32,
        in_white: u8,
        out_black: u8,
        out_white: u8,
    },
    FlipHorizontal {
        width: u32,
    },
    FlipVertical {
        height: u32,
    },
    GaussianBlur {
        radius: f32,
    },
}

pub struct FilterEngine;

impl FilterEngine {
    /// Applies an in-place pixel transform across all allocated tiles in the SparseTileGrid using CoW
    pub fn apply_filter(grid: &mut SparseTileGrid, filter: &LayerFilter) {
        match filter {
            LayerFilter::Invert => {
                Self::map_pixels(grid, |r, g, b, a| (255 - r, 255 - g, 255 - b, a));
            }
            LayerFilter::Desaturate => {
                Self::map_pixels(grid, |r, g, b, a| {
                    let gray =
                        (0.299 * r as f32 + 0.587 * g as f32 + 0.114 * b as f32).round() as u8;
                    (gray, gray, gray, a)
                });
            }
            LayerFilter::BrightnessContrast {
                brightness,
                contrast,
            } => {
                let b_offset = brightness * 2.55;
                let factor = (259.0 * (contrast + 255.0)) / (255.0 * (259.0 - contrast).max(0.001));

                Self::map_pixels(grid, |r, g, b, a| {
                    let adj = |c: u8| -> u8 {
                        let val = factor * (c as f32 + b_offset - 128.0) + 128.0;
                        val.clamp(0.0, 255.0) as u8
                    };
                    (adj(r), adj(g), adj(b), a)
                });
            }
            LayerFilter::HueSaturation {
                hue,
                saturation,
                lightness,
            } => {
                let h_norm = hue / 360.0;
                let s_norm = saturation / 100.0;
                let l_norm = lightness / 100.0;

                Self::map_pixels(grid, |r, g, b, a| {
                    let (new_r, new_g, new_b) = Self::adjust_hsl(r, g, b, h_norm, s_norm, l_norm);
                    (new_r, new_g, new_b, a)
                });
            }
            LayerFilter::Levels {
                in_black,
                in_gamma,
                in_white,
                out_black,
                out_white,
            } => {
                let in_diff = (*in_white as f32 - *in_black as f32).max(1.0);
                let out_diff = *out_white as f32 - *out_black as f32;
                let inv_gamma = 1.0 / in_gamma.max(0.01);

                let mut lut = [0u8; 256];
                for i in 0..256 {
                    let norm = ((i as f32 - *in_black as f32) / in_diff).clamp(0.0, 1.0);
                    let gamma_adj = norm.powf(inv_gamma);
                    let res = *out_black as f32 + gamma_adj * out_diff;
                    lut[i] = res.clamp(0.0, 255.0).round() as u8;
                }

                Self::map_pixels(grid, |r, g, b, a| {
                    (lut[r as usize], lut[g as usize], lut[b as usize], a)
                });
            }
            LayerFilter::FlipHorizontal { width } => {
                Self::flip_horizontal(grid, *width);
            }
            LayerFilter::FlipVertical { height } => {
                Self::flip_vertical(grid, *height);
            }
            LayerFilter::GaussianBlur { radius } => {
                Self::gaussian_blur(grid, *radius);
            }
        }
    }

    /// O(W * H) sliding-window separable box blur (reuses one scratch buffer across tiles)
    fn gaussian_blur(grid: &mut SparseTileGrid, radius: f32) {
        if !radius.is_finite() || radius <= 0.0 {
            return;
        }
        let r = (radius.round() as usize).clamp(1, 128);
        let coords = grid.get_allocated_coords();
        if coords.is_empty() {
            return;
        }
        const N: usize = 512;
        let mut temp = vec![[0u8; 4]; N * N];
        let win = (2 * r + 1) as u32;

        for coord in coords {
            let Some(tile) = grid.get_tile_mut(&coord) else {
                continue;
            };
            // Horizontal sliding-window pass (premultiplied alpha to avoid dark halos)
            for y in 0..N {
                let row_off = y * N * 4;
                let mut sr = 0u32;
                let mut sg = 0u32;
                let mut sb = 0u32;
                let mut sa = 0u32;
                for kx in -(r as isize)..=(r as isize) {
                    let cx = kx.clamp(0, (N - 1) as isize) as usize;
                    let idx = row_off + cx * 4;
                    let a = tile.data[idx + 3] as u32;
                    sr += tile.data[idx] as u32 * a;
                    sg += tile.data[idx + 1] as u32 * a;
                    sb += tile.data[idx + 2] as u32 * a;
                    sa += a;
                }
                for x in 0..N {
                    let out_a = sa / win;
                    temp[y * N + x] = if out_a > 0 {
                        [
                            (sr / sa).min(255) as u8,
                            (sg / sa).min(255) as u8,
                            (sb / sa).min(255) as u8,
                            out_a.min(255) as u8,
                        ]
                    } else {
                        [0, 0, 0, 0]
                    };
                    let add_x = (x + r + 1).min(N - 1);
                    let sub_x = x.saturating_sub(r);
                    let add_i = row_off + add_x * 4;
                    let sub_i = row_off + sub_x * 4;
                    let aa = tile.data[add_i + 3] as u32;
                    let sa_sub = tile.data[sub_i + 3] as u32;
                    sr = sr + tile.data[add_i] as u32 * aa - tile.data[sub_i] as u32 * sa_sub;
                    sg = sg + tile.data[add_i + 1] as u32 * aa
                        - tile.data[sub_i + 1] as u32 * sa_sub;
                    sb = sb + tile.data[add_i + 2] as u32 * aa
                        - tile.data[sub_i + 2] as u32 * sa_sub;
                    sa = sa + aa - sa_sub;
                }
            }
            // Vertical sliding-window pass back into tile
            for x in 0..N {
                let mut sr = 0u32;
                let mut sg = 0u32;
                let mut sb = 0u32;
                let mut sa = 0u32;
                for ky in -(r as isize)..=(r as isize) {
                    let cy = ky.clamp(0, (N - 1) as isize) as usize;
                    let p = temp[cy * N + x];
                    let a = p[3] as u32;
                    sr += p[0] as u32 * a;
                    sg += p[1] as u32 * a;
                    sb += p[2] as u32 * a;
                    sa += a;
                }
                for y in 0..N {
                    let out_a = sa / win;
                    let off = (y * N + x) * 4;
                    if out_a > 0 {
                        tile.data[off] = (sr / sa).min(255) as u8;
                        tile.data[off + 1] = (sg / sa).min(255) as u8;
                        tile.data[off + 2] = (sb / sa).min(255) as u8;
                        tile.data[off + 3] = out_a.min(255) as u8;
                    } else {
                        tile.data[off..off + 4].fill(0);
                    }
                    let add_y = (y + r + 1).min(N - 1);
                    let sub_y = y.saturating_sub(r);
                    let pa = temp[add_y * N + x];
                    let ps = temp[sub_y * N + x];
                    let aa = pa[3] as u32;
                    let sa_sub = ps[3] as u32;
                    sr = sr + pa[0] as u32 * aa - ps[0] as u32 * sa_sub;
                    sg = sg + pa[1] as u32 * aa - ps[1] as u32 * sa_sub;
                    sb = sb + pa[2] as u32 * aa - ps[2] as u32 * sa_sub;
                    sa = sa + aa - sa_sub;
                }
            }
            tile.is_dirty = true;
        }
    }

    /// 256-bin luminance histogram computation across all allocated tiles
    pub fn calculate_histogram(grid: &SparseTileGrid) -> [u32; 256] {
        let mut histogram = [0u32; 256];
        for (_, tile) in grid.iter() {
            for px in tile.data.chunks_exact(4) {
                if px[3] > 0 {
                    // Integer Rec.601 luma approximation (fast & exact within ±1)
                    let gray = ((77 * px[0] as u32 + 150 * px[1] as u32 + 29 * px[2] as u32 + 128)
                        >> 8) as usize;
                    histogram[gray.min(255)] += 1;
                }
            }
        }
        histogram
    }

    fn map_pixels<F>(grid: &mut SparseTileGrid, op: F)
    where
        F: Fn(u8, u8, u8, u8) -> (u8, u8, u8, u8),
    {
        let tile_coords = grid.get_allocated_coords();
        for coord in tile_coords {
            if let Some(tile) = grid.get_tile_mut(&coord) {
                for y in 0..512 {
                    for x in 0..512 {
                        let [r, g, b, a] = tile.get_pixel(x, y);
                        if a > 0 {
                            let (nr, ng, nb, na) = op(r, g, b, a);
                            tile.set_pixel(x, y, [nr, ng, nb, na]);
                        }
                    }
                }
            }
        }
    }

    fn adjust_hsl(r: u8, g: u8, b: u8, h_shift: f32, s_shift: f32, l_shift: f32) -> (u8, u8, u8) {
        let rf = r as f32 / 255.0;
        let gf = g as f32 / 255.0;
        let bf = b as f32 / 255.0;

        let max = rf.max(gf).max(bf);
        let min = rf.min(gf).min(bf);
        let mut h: f32 = 0.0;
        let mut s: f32 = 0.0;
        let l = (max + min) / 2.0;

        if (max - min).abs() > 0.0001 {
            let d = max - min;
            s = if l > 0.5 {
                d / (2.0 - max - min)
            } else {
                d / (max + min)
            };
            if (max - rf).abs() < 0.0001 {
                h = (gf - bf) / d + (if gf < bf { 6.0 } else { 0.0 });
            } else if (max - gf).abs() < 0.0001 {
                h = (bf - rf) / d + 2.0;
            } else {
                h = (rf - gf) / d + 4.0;
            }
            h /= 6.0;
        }

        h = (h + h_shift + 1.0).fract();
        s = (s + s_shift).clamp(0.0, 1.0);
        let new_l = (l + l_shift).clamp(0.0, 1.0);

        if s == 0.0 {
            let val = (new_l * 255.0).round() as u8;
            return (val, val, val);
        }

        let hue2rgb = |p: f32, q: f32, mut t: f32| -> f32 {
            if t < 0.0 {
                t += 1.0;
            }
            if t > 1.0 {
                t -= 1.0;
            }
            if t < 1.0 / 6.0 {
                return p + (q - p) * 6.0 * t;
            }
            if t < 1.0 / 2.0 {
                return q;
            }
            if t < 2.0 / 3.0 {
                return p + (q - p) * (2.0 / 3.0 - t) * 6.0;
            }
            p
        };

        let q = if new_l < 0.5 {
            new_l * (1.0 + s)
        } else {
            new_l + s - new_l * s
        };
        let p = 2.0 * new_l - q;

        let nr = (hue2rgb(p, q, h + 1.0 / 3.0) * 255.0).round() as u8;
        let ng = (hue2rgb(p, q, h) * 255.0).round() as u8;
        let nb = (hue2rgb(p, q, h - 1.0 / 3.0) * 255.0).round() as u8;

        (nr, ng, nb)
    }

    fn flip_horizontal(grid: &mut SparseTileGrid, width: u32) {
        if width == 0 {
            return;
        }
        let mut next = SparseTileGrid::new();
        for (coord, tile) in grid.iter() {
            let start_x = coord.x * 512;
            let start_y = coord.y * 512;
            for y in 0..512 {
                let row = y * 512 * 4;
                for x in 0..512 {
                    let off = row + x * 4;
                    let a = tile.data[off + 3];
                    if a > 0 {
                        let new_x = width as i32 - 1 - (start_x + x as i32);
                        next.set_pixel_cow(
                            new_x,
                            start_y + y as i32,
                            [tile.data[off], tile.data[off + 1], tile.data[off + 2], a],
                        );
                    }
                }
            }
        }
        *grid = next;
    }

    fn flip_vertical(grid: &mut SparseTileGrid, height: u32) {
        if height == 0 {
            return;
        }
        let mut next = SparseTileGrid::new();
        for (coord, tile) in grid.iter() {
            let start_x = coord.x * 512;
            let start_y = coord.y * 512;
            for y in 0..512 {
                let row = y * 512 * 4;
                let new_y = height as i32 - 1 - (start_y + y as i32);
                for x in 0..512 {
                    let off = row + x * 4;
                    let a = tile.data[off + 3];
                    if a > 0 {
                        next.set_pixel_cow(
                            start_x + x as i32,
                            new_y,
                            [tile.data[off], tile.data[off + 1], tile.data[off + 2], a],
                        );
                    }
                }
            }
        }
        *grid = next;
    }
}
