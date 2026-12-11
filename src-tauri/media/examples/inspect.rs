//! `cargo run --example inspect -- FILE...` prints what tiny table reads from camera files.
use tiny_table_media::{embedded_jpegs, read_exif, Kind};

fn main() {
    for path in std::env::args().skip(1) {
        let bytes = std::fs::read(&path).expect("read file");
        let info = read_exif(&bytes);
        let previews: Vec<String> = embedded_jpegs(&bytes).iter().map(|s| format!("{}x{}", s.width, s.height)).collect();
        println!("{path}: {:?} {info:?} previews {previews:?}", Kind::from_name(&path));
    }
}
