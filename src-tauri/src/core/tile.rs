use serde::{Deserialize, Serialize};
use std::sync::Arc;

pub const TILE_SIZE: u32 = 512;
pub const TILE_PIXELS: usize = (TILE_SIZE * TILE_SIZE) as usize;
pub const TILE_BYTES: usize = TILE_PIXELS * 4; // 1,048,576 Bytes (1 MB)

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct TileCoord {
    pub x: i32,
    pub y: i32,
    pub lod: u8, // 0 = 100%, 1 = 50%, 2 = 25%, 3 = 12.5%
}

impl TileCoord {
    pub fn new(x: i32, y: i32, lod: u8) -> Self {
        Self { x, y, lod }
    }
}

fn alloc_zeroed_tile() -> Box<[u8; TILE_BYTES]> {
    // Allocate directly on the heap to avoid placing a 1MB array on the thread stack
    vec![0u8; TILE_BYTES]
        .into_boxed_slice()
        .try_into()
        .expect("TILE_BYTES slice length mismatch")
}

#[derive(Clone)]
pub struct Tile {
    pub coord: TileCoord,
    pub data: Box<[u8; TILE_BYTES]>,
    pub is_dirty: bool,
}

impl Tile {
    pub fn new_empty(coord: TileCoord) -> Self {
        Self {
            coord,
            data: alloc_zeroed_tile(),
            is_dirty: false,
        }
    }

    pub fn new_filled(coord: TileCoord, r: u8, g: u8, b: u8, a: u8) -> Self {
        let mut data = alloc_zeroed_tile();
        let px = [r, g, b, a];
        for chunk in data.chunks_exact_mut(4) {
            chunk.copy_from_slice(&px);
        }
        Self {
            coord,
            data,
            is_dirty: false,
        }
    }

    #[inline]
    pub fn get_pixel(&self, x: u32, y: u32) -> [u8; 4] {
        if x >= TILE_SIZE || y >= TILE_SIZE {
            return [0, 0, 0, 0];
        }
        let offset = ((y * TILE_SIZE + x) * 4) as usize;
        [
            self.data[offset],
            self.data[offset + 1],
            self.data[offset + 2],
            self.data[offset + 3],
        ]
    }

    #[inline]
    pub fn set_pixel(&mut self, x: u32, y: u32, color: [u8; 4]) {
        if x >= TILE_SIZE || y >= TILE_SIZE {
            return;
        }
        let offset = ((y * TILE_SIZE + x) * 4) as usize;
        self.data[offset..offset + 4].copy_from_slice(&color);
        self.is_dirty = true;
    }

    #[inline]
    pub fn blend_pixel_over(&mut self, x: u32, y: u32, r: u8, g: u8, b: u8, src_a: u8) {
        if x >= TILE_SIZE || y >= TILE_SIZE || src_a == 0 {
            return;
        }
        let offset = ((y * TILE_SIZE + x) * 4) as usize;
        let dst_r = self.data[offset] as f32 * (1.0 / 255.0);
        let dst_g = self.data[offset + 1] as f32 * (1.0 / 255.0);
        let dst_b = self.data[offset + 2] as f32 * (1.0 / 255.0);
        let dst_a = self.data[offset + 3] as f32 * (1.0 / 255.0);

        let src_r = r as f32 * (1.0 / 255.0);
        let src_g = g as f32 * (1.0 / 255.0);
        let src_b = b as f32 * (1.0 / 255.0);
        let sa = src_a as f32 * (1.0 / 255.0);

        let inv_sa = 1.0 - sa;
        let out_a = sa + dst_a * inv_sa;
        if out_a > 0.0001 {
            let inv_out_a = 1.0 / out_a;
            let out_r = (src_r * sa + dst_r * dst_a * inv_sa) * inv_out_a;
            let out_g = (src_g * sa + dst_g * dst_a * inv_sa) * inv_out_a;
            let out_b = (src_b * sa + dst_b * dst_a * inv_sa) * inv_out_a;

            self.data[offset] = (out_r.clamp(0.0, 1.0) * 255.0) as u8;
            self.data[offset + 1] = (out_g.clamp(0.0, 1.0) * 255.0) as u8;
            self.data[offset + 2] = (out_b.clamp(0.0, 1.0) * 255.0) as u8;
            self.data[offset + 3] = (out_a.clamp(0.0, 1.0) * 255.0) as u8;
        }
        self.is_dirty = true;
    }

    #[inline]
    pub fn is_empty(&self) -> bool {
        !self.data.chunks_exact(4).any(|chunk| chunk[3] > 0)
    }
}

pub type SharedTile = Arc<Tile>;
