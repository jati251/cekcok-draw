use super::Document;
use crate::core::sparse_grid::SparseTileGrid;
use crate::core::tile::TILE_SIZE;

impl Document {
    pub fn crop(&mut self, x: i32, y: i32, width: u32, height: u32) {
        let w_i = width as i32;
        let h_i = height as i32;
        for layer in &mut self.layers {
            let mut next_grid = SparseTileGrid::new();
            for (coord, tile) in layer.grid.iter() {
                let origin_x = coord.x * TILE_SIZE as i32;
                let origin_y = coord.y * TILE_SIZE as i32;
                for py in 0..TILE_SIZE {
                    let target_y = origin_y + py as i32 - y;
                    if target_y < 0 || target_y >= h_i {
                        continue;
                    }
                    let row = py as usize * TILE_SIZE as usize * 4;
                    for px in 0..TILE_SIZE {
                        let target_x = origin_x + px as i32 - x;
                        if target_x < 0 || target_x >= w_i {
                            continue;
                        }
                        let off = row + px as usize * 4;
                        let a = tile.data[off + 3];
                        if a > 0 {
                            next_grid.set_pixel_cow(
                                target_x,
                                target_y,
                                [tile.data[off], tile.data[off + 1], tile.data[off + 2], a],
                            );
                        }
                    }
                }
            }
            layer.grid = next_grid;
        }
        self.width = width;
        self.height = height;
    }

    pub fn resize(&mut self, width: u32, height: u32) {
        self.width = width;
        self.height = height;
    }

    pub fn rotate_canvas_grid(grid: &mut SparseTileGrid, old_w: u32, old_h: u32, degrees: u16) {
        let degrees = degrees % 360;
        if degrees == 0 {
            return;
        }

        let mut next = SparseTileGrid::new();
        let old_w_i = old_w as i32;
        let old_h_i = old_h as i32;

        for (coord, tile) in grid.iter() {
            let start_x = coord.x * TILE_SIZE as i32;
            let start_y = coord.y * TILE_SIZE as i32;
            for y in 0..TILE_SIZE {
                let orig_y = start_y + y as i32;
                if orig_y < 0 || orig_y >= old_h_i {
                    continue;
                }
                let row = y as usize * TILE_SIZE as usize * 4;
                for x in 0..TILE_SIZE {
                    let orig_x = start_x + x as i32;
                    if orig_x < 0 || orig_x >= old_w_i {
                        continue;
                    }
                    let off = row + x as usize * 4;
                    let a = tile.data[off + 3];
                    if a > 0 {
                        let (new_x, new_y) = match degrees {
                            90 => (old_h_i - 1 - orig_y, orig_x),
                            180 => (old_w_i - 1 - orig_x, old_h_i - 1 - orig_y),
                            270 => (orig_y, old_w_i - 1 - orig_x),
                            _ => (orig_x, orig_y),
                        };
                        next.set_pixel_cow(
                            new_x,
                            new_y,
                            [tile.data[off], tile.data[off + 1], tile.data[off + 2], a],
                        );
                    }
                }
            }
        }
        *grid = next;
    }

    pub fn rotate_layer_grid(grid: &mut SparseTileGrid, doc_w: u32, doc_h: u32, degrees: u16) {
        let degrees = degrees % 360;
        if degrees == 0 {
            return;
        }

        let cx = (doc_w as f64 - 1.0) * 0.5;
        let cy = (doc_h as f64 - 1.0) * 0.5;
        let doc_w_i = doc_w as i32;
        let doc_h_i = doc_h as i32;
        let mut next = SparseTileGrid::new();

        for (coord, tile) in grid.iter() {
            let start_x = coord.x * TILE_SIZE as i32;
            let start_y = coord.y * TILE_SIZE as i32;
            for y in 0..TILE_SIZE {
                let orig_y = start_y + y as i32;
                if orig_y < 0 || orig_y >= doc_h_i {
                    continue;
                }
                let row = y as usize * TILE_SIZE as usize * 4;
                for x in 0..TILE_SIZE {
                    let orig_x = start_x + x as i32;
                    if orig_x < 0 || orig_x >= doc_w_i {
                        continue;
                    }
                    let off = row + x as usize * 4;
                    let a = tile.data[off + 3];
                    if a > 0 {
                        let (new_x, new_y) = match degrees {
                            90 => {
                                let dy = orig_y as f64 - cy;
                                let dx = orig_x as f64 - cx;
                                ((cx - dy).round() as i32, (cy + dx).round() as i32)
                            }
                            180 => (doc_w_i - 1 - orig_x, doc_h_i - 1 - orig_y),
                            270 => {
                                let dy = orig_y as f64 - cy;
                                let dx = orig_x as f64 - cx;
                                ((cx + dy).round() as i32, (cy - dx).round() as i32)
                            }
                            _ => (orig_x, orig_y),
                        };
                        if new_x >= 0 && new_x < doc_w_i && new_y >= 0 && new_y < doc_h_i {
                            next.set_pixel_cow(
                                new_x,
                                new_y,
                                [tile.data[off], tile.data[off + 1], tile.data[off + 2], a],
                            );
                        }
                    }
                }
            }
        }
        *grid = next;
    }

    pub fn flip_grid(grid: &mut SparseTileGrid, doc_w: u32, doc_h: u32, direction: &str) {
        let doc_w_i = doc_w as i32;
        let doc_h_i = doc_h as i32;
        let mut next = SparseTileGrid::new();

        for (coord, tile) in grid.iter() {
            let start_x = coord.x * TILE_SIZE as i32;
            let start_y = coord.y * TILE_SIZE as i32;
            for y in 0..TILE_SIZE {
                let orig_y = start_y + y as i32;
                if orig_y < 0 || orig_y >= doc_h_i {
                    continue;
                }
                let row = y as usize * TILE_SIZE as usize * 4;
                for x in 0..TILE_SIZE {
                    let orig_x = start_x + x as i32;
                    if orig_x < 0 || orig_x >= doc_w_i {
                        continue;
                    }
                    let off = row + x as usize * 4;
                    let a = tile.data[off + 3];
                    if a > 0 {
                        let (new_x, new_y) = match direction {
                            "horizontal" => (doc_w_i - 1 - orig_x, orig_y),
                            "vertical" => (orig_x, doc_h_i - 1 - orig_y),
                            _ => (orig_x, orig_y),
                        };
                        next.set_pixel_cow(
                            new_x,
                            new_y,
                            [tile.data[off], tile.data[off + 1], tile.data[off + 2], a],
                        );
                    }
                }
            }
        }
        *grid = next;
    }

    pub fn rotate(&mut self, degrees: u16) {
        let old_w = self.width;
        let old_h = self.height;
        if degrees == 90 || degrees == 270 {
            self.width = old_h;
            self.height = old_w;
        }
        for layer in &mut self.layers {
            Self::rotate_canvas_grid(&mut layer.grid, old_w, old_h, degrees);
        }
    }

    pub fn flip(&mut self, direction: &str) {
        let w = self.width;
        let h = self.height;
        for layer in &mut self.layers {
            Self::flip_grid(&mut layer.grid, w, h, direction);
        }
    }

    pub fn rotate_layer(&mut self, layer_id: &str, degrees: u16) -> bool {
        let w = self.width;
        let h = self.height;
        if let Some(layer) = self.layers.iter_mut().find(|l| l.id == layer_id) {
            Self::rotate_layer_grid(&mut layer.grid, w, h, degrees);
            true
        } else {
            false
        }
    }

    pub fn flip_layer(&mut self, layer_id: &str, direction: &str) -> bool {
        let w = self.width;
        let h = self.height;
        if let Some(layer) = self.layers.iter_mut().find(|l| l.id == layer_id) {
            Self::flip_grid(&mut layer.grid, w, h, direction);
            true
        } else {
            false
        }
    }
}
