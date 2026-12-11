//! Reading camera files without decoding them.
//!
//! * Every RAW format carries finished JPEG previews inside it. We find them by walking JPEG marker
//!   structure, which works the same for CR2, CR3, NEF, ARW, RAF, ORF, RW2, PEF and DNG.
//! * Capture date, rating and orientation come from EXIF, read straight from the bytes.
//!
//! No image is ever decoded here, so a card with thousands of photos scans in seconds.

pub mod exif;
pub mod jpeg;

pub use exif::{read_exif, ExifInfo};
pub use jpeg::{embedded_jpegs, largest_jpeg, smallest_jpeg_with_edge, with_orientation, JpegSpan};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    Jpeg,
    Png,
    Webp,
    Heic,
    Raw,
    Other,
}

impl Kind {
    pub fn from_name(name: &str) -> Kind {
        let ext = name.rsplit('.').next().unwrap_or("").to_ascii_lowercase();
        match ext.as_str() {
            "jpg" | "jpeg" => Kind::Jpeg,
            "png" => Kind::Png,
            "webp" => Kind::Webp,
            "heic" | "heif" | "hif" => Kind::Heic,
            "cr2" | "cr3" | "nef" | "nrw" | "arw" | "srf" | "sr2" | "raf" | "orf" | "rw2" | "pef" | "dng" | "srw" | "3fr"
            | "iiq" | "x3f" => Kind::Raw,
            _ => Kind::Other,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Kind::Jpeg => "jpeg",
            Kind::Png => "png",
            Kind::Webp => "webp",
            Kind::Heic => "heic",
            Kind::Raw => "raw",
            Kind::Other => "other",
        }
    }

    pub fn mime(self) -> &'static str {
        match self {
            Kind::Png => "image/png",
            Kind::Webp => "image/webp",
            Kind::Heic => "image/heic",
            // A RAW file is always handed over as its embedded JPEG preview.
            Kind::Jpeg | Kind::Raw | Kind::Other => "image/jpeg",
        }
    }
}

/// The photo to put in an album: the file itself for JPEG, PNG, WebP and HEIC, the largest embedded
/// preview for RAW, with the RAW's orientation written in so it shows upright.
pub fn album_bytes(kind: Kind, file: &[u8]) -> Option<Vec<u8>> {
    match kind {
        Kind::Raw => {
            let preview = largest_jpeg(file)?;
            let orientation = read_exif(file).orientation;
            Some(with_orientation(preview, orientation))
        }
        Kind::Other => None,
        _ => Some(file.to_vec()),
    }
}

/// A small picture for the picker grid, at least `min_edge` pixels on its long side when the file has one.
/// `head` may be just the start of the file: thumbnails sit near the front in every format we know.
pub fn thumbnail(kind: Kind, head: &[u8], min_edge: u32) -> Option<Vec<u8>> {
    match kind {
        Kind::Jpeg | Kind::Raw => {
            let orientation = read_exif(head).orientation;
            let jpeg = smallest_jpeg_with_edge(head, min_edge)?;
            Some(with_orientation(jpeg, orientation))
        }
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn kinds_from_names() {
        assert_eq!(Kind::from_name("DSC_0001.NEF"), Kind::Raw);
        assert_eq!(Kind::from_name("IMG_1234.JPG"), Kind::Jpeg);
        assert_eq!(Kind::from_name("IMG_1234.HEIC"), Kind::Heic);
        assert_eq!(Kind::from_name("clip.MP4"), Kind::Other);
        assert_eq!(Kind::Raw.mime(), "image/jpeg");
    }
}
