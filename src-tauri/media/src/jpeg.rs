//! Finding complete JPEG images inside any byte stream by following JPEG marker structure.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct JpegSpan {
    pub start: usize,
    pub end: usize,
    pub width: u32,
    pub height: u32,
}

impl JpegSpan {
    pub fn long_edge(&self) -> u32 {
        self.width.max(self.height)
    }
}

/// Parses one JPEG starting at `start` (which must point at FF D8). Returns its span when it reaches EOI.
fn parse_at(bytes: &[u8], start: usize) -> Option<JpegSpan> {
    let mut i = start + 2;
    let (mut width, mut height) = (0u32, 0u32);
    loop {
        // Skip fill bytes.
        while i + 1 < bytes.len() && bytes[i] == 0xff && bytes[i + 1] == 0xff {
            i += 1;
        }
        if i + 2 > bytes.len() || bytes[i] != 0xff {
            return None;
        }
        let marker = bytes[i + 1];
        match marker {
            0xd8 | 0x00 => return None,
            0xd9 => return Some(JpegSpan { start, end: i + 2, width, height }).filter(|s| s.width > 0),
            0x01 | 0xd0..=0xd7 => {
                i += 2;
                continue;
            }
            _ => {}
        }
        if i + 4 > bytes.len() {
            return None;
        }
        let len = u16::from_be_bytes([bytes[i + 2], bytes[i + 3]]) as usize;
        if len < 2 || i + 2 + len > bytes.len() {
            return None;
        }
        // Start of frame (baseline, progressive, lossless...): read the size. C4, C8 and CC are not frames.
        if (0xc0..=0xcf).contains(&marker) && ![0xc4, 0xc8, 0xcc].contains(&marker) && len >= 7 {
            height = u16::from_be_bytes([bytes[i + 5], bytes[i + 6]]) as u32;
            width = u16::from_be_bytes([bytes[i + 7], bytes[i + 8]]) as u32;
        }
        i += 2 + len;
        if marker == 0xda {
            // Entropy-coded data runs until a marker that is not a stuffed zero or a restart.
            loop {
                if i + 1 >= bytes.len() {
                    return None;
                }
                if bytes[i] == 0xff {
                    let next = bytes[i + 1];
                    if next == 0x00 || (0xd0..=0xd7).contains(&next) || next == 0xff {
                        i += if next == 0xff { 1 } else { 2 };
                        continue;
                    }
                    break; // EOI, or another scan in a progressive JPEG
                }
                i += 1;
            }
        }
    }
}

/// Every complete JPEG in the bytes, including thumbnails nested inside other JPEGs.
pub fn embedded_jpegs(bytes: &[u8]) -> Vec<JpegSpan> {
    let mut found = Vec::new();
    let mut i = 0;
    while i + 3 <= bytes.len() {
        if bytes[i] == 0xff
            && bytes[i + 1] == 0xd8
            && bytes[i + 2] == 0xff
            && let Some(span) = parse_at(bytes, i)
        {
            found.push(span);
        }
        i += 1;
    }
    found
}

pub fn largest_jpeg(bytes: &[u8]) -> Option<&[u8]> {
    embedded_jpegs(bytes)
        .into_iter()
        .max_by_key(|span| (span.width as u64) * (span.height as u64))
        .map(|span| &bytes[span.start..span.end])
}

/// The smallest JPEG whose long edge is at least `min_edge`, or the largest one if none is that big.
pub fn smallest_jpeg_with_edge(bytes: &[u8], min_edge: u32) -> Option<&[u8]> {
    let spans = embedded_jpegs(bytes);
    let pick = spans
        .iter()
        .filter(|span| span.long_edge() >= min_edge)
        .min_by_key(|span| span.long_edge())
        .or_else(|| spans.iter().max_by_key(|span| span.long_edge()))?;
    Some(&bytes[pick.start..pick.end])
}

/// A complete APP1 segment whose Exif holds only the orientation tag (same bytes as strip.ts writes).
pub fn orientation_segment(orientation: u16) -> Vec<u8> {
    let mut payload = b"Exif\0\0MM\0\x2a\0\0\0\x08\0\x01\x01\x12\0\x03\0\0\0\x01".to_vec();
    payload.extend_from_slice(&orientation.to_be_bytes());
    payload.extend_from_slice(&[0, 0, 0, 0, 0, 0]);
    let len = (payload.len() + 2) as u16;
    let mut out = vec![0xff, 0xe1];
    out.extend_from_slice(&len.to_be_bytes());
    out.extend(payload);
    out
}

/// Writes an orientation into a JPEG that has no EXIF of its own (as embedded previews usually don't).
pub fn with_orientation(jpeg: &[u8], orientation: u16) -> Vec<u8> {
    let has_exif = jpeg.len() > 10 && jpeg[2] == 0xff && jpeg[3] == 0xe1 && &jpeg[6..10] == b"Exif";
    if orientation <= 1 || orientation > 8 || has_exif || jpeg.len() < 2 {
        return jpeg.to_vec();
    }
    let mut out = Vec::with_capacity(jpeg.len() + 40);
    out.extend_from_slice(&jpeg[..2]);
    out.extend(orientation_segment(orientation));
    out.extend_from_slice(&jpeg[2..]);
    out
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    /// A structurally valid tiny JPEG of the given size, with a stuffed FF 00 and a restart in its scan data.
    pub fn fake_jpeg(width: u16, height: u16) -> Vec<u8> {
        let mut out = vec![0xff, 0xd8];
        out.extend([0xff, 0xdb, 0x00, 0x04, 0x01, 0x02]);
        out.extend([0xff, 0xc0, 0x00, 0x0b, 0x08]);
        out.extend(height.to_be_bytes());
        out.extend(width.to_be_bytes());
        out.extend([0x01, 0x01, 0x11, 0x00]);
        out.extend([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00]);
        out.extend([0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56]);
        out.extend([0xff, 0xd9]);
        out
    }

    #[test]
    fn finds_previews_inside_a_raw_like_container() {
        let mut raw = b"IIRO\x08\0\0\0 some sensor data \xff\xd8 broken".to_vec();
        let small = fake_jpeg(160, 120);
        let big = fake_jpeg(6000, 4000);
        let mid = fake_jpeg(1620, 1080);
        raw.extend(&small);
        raw.extend(vec![0x55; 300]);
        raw.extend(&big);
        raw.extend(&mid);
        raw.extend([0xff, 0xd8, 0xff, 0xe0]); // truncated
        let spans = embedded_jpegs(&raw);
        assert_eq!(spans.iter().map(|s| (s.width, s.height)).collect::<Vec<_>>(), vec![(160, 120), (6000, 4000), (1620, 1080)]);
        assert_eq!(largest_jpeg(&raw).unwrap(), &big[..]);
        assert_eq!(smallest_jpeg_with_edge(&raw, 800).unwrap(), &mid[..]);
        assert_eq!(smallest_jpeg_with_edge(&raw, 9000).unwrap(), &big[..]);
    }

    #[test]
    fn writes_orientation_into_previews_without_exif() {
        let jpeg = fake_jpeg(10, 10);
        assert_eq!(with_orientation(&jpeg, 1), jpeg);
        let rotated = with_orientation(&jpeg, 6);
        assert_eq!(&rotated[2..4], &[0xff, 0xe1]);
        assert_eq!(crate::read_exif(&rotated).orientation, 6);
        assert_eq!(&rotated[rotated.len() - jpeg.len() + 2..], &jpeg[2..]);
        assert_eq!(embedded_jpegs(&rotated)[0].width, 10);
    }
}
