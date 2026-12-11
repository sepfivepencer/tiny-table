//! A small EXIF/TIFF reader: just the capture date, rating and orientation.

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct ExifInfo {
    /// "2026-11-08T07:12:30", local camera time.
    pub taken_at: Option<String>,
    /// In-camera star rating, 1 to 5.
    pub rating: Option<u8>,
    /// 1 to 8; 1 when unknown.
    pub orientation: u16,
}

const TAG_ORIENTATION: u16 = 0x0112;
const TAG_DATETIME: u16 = 0x0132;
const TAG_RATING: u16 = 0x4746;
const TAG_EXIF_IFD: u16 = 0x8769;
const TAG_DATETIME_ORIGINAL: u16 = 0x9003;

struct Tiff<'a> {
    data: &'a [u8],
    little: bool,
}

impl<'a> Tiff<'a> {
    fn new(data: &'a [u8]) -> Option<Self> {
        if data.len() < 8 {
            return None;
        }
        let little = match &data[..2] {
            b"II" => true,
            b"MM" => false,
            _ => return None,
        };
        Some(Tiff { data, little })
    }

    fn u16(&self, at: usize) -> Option<u16> {
        let b = self.data.get(at..at + 2)?;
        Some(if self.little { u16::from_le_bytes([b[0], b[1]]) } else { u16::from_be_bytes([b[0], b[1]]) })
    }

    fn u32(&self, at: usize) -> Option<u32> {
        let b = self.data.get(at..at + 4)?;
        let a = [b[0], b[1], b[2], b[3]];
        Some(if self.little { u32::from_le_bytes(a) } else { u32::from_be_bytes(a) })
    }

    /// (tag, type, count, offset of the value field) for each entry of the IFD at `at`.
    fn entries(&self, at: usize) -> Vec<(u16, u16, u32, usize)> {
        let Some(count) = self.u16(at) else { return Vec::new() };
        (0..count.min(512) as usize)
            .filter_map(|i| {
                let entry = at + 2 + i * 12;
                Some((self.u16(entry)?, self.u16(entry + 2)?, self.u32(entry + 4)?, entry + 8))
            })
            .collect()
    }

    fn ascii(&self, kind: u16, count: u32, field: usize) -> Option<String> {
        if kind != 2 {
            return None;
        }
        let count = count as usize;
        let start = if count > 4 { self.u32(field)? as usize } else { field };
        let raw = self.data.get(start..start + count)?;
        let text = String::from_utf8_lossy(raw).trim_end_matches('\0').trim().to_string();
        Some(text)
    }

    fn short(&self, kind: u16, field: usize) -> Option<u16> {
        match kind {
            3 => self.u16(field),
            4 => self.u32(field).map(|v| v as u16),
            _ => None,
        }
    }

    fn read_into(&self, info: &mut ExifInfo) {
        let Some(ifd0) = self.u32(4) else { return };
        let mut ifds = vec![ifd0 as usize];
        let mut seen = 0;
        while let Some(at) = ifds.pop() {
            seen += 1;
            if seen > 8 {
                break;
            }
            for (tag, kind, count, field) in self.entries(at) {
                match tag {
                    TAG_ORIENTATION if info.orientation <= 1 => {
                        if let Some(v) = self.short(kind, field).filter(|v| (1..=8).contains(v)) {
                            info.orientation = v;
                        }
                    }
                    TAG_RATING if info.rating.is_none() => {
                        info.rating = self.short(kind, field).filter(|v| (1..=5).contains(v)).map(|v| v as u8);
                    }
                    TAG_DATETIME_ORIGINAL => {
                        if let Some(date) = self.ascii(kind, count, field).and_then(|s| normalise_date(&s)) {
                            info.taken_at = Some(date);
                        }
                    }
                    TAG_DATETIME if info.taken_at.is_none() => {
                        info.taken_at = self.ascii(kind, count, field).and_then(|s| normalise_date(&s));
                    }
                    TAG_EXIF_IFD => {
                        if let Some(offset) = self.u32(field) {
                            ifds.push(offset as usize);
                        }
                    }
                    _ => {}
                }
            }
        }
    }
}

/// "2026:11:08 07:12:30" becomes "2026-11-08T07:12:30". Blank camera dates ("0000:00:00 ...") are dropped.
fn normalise_date(raw: &str) -> Option<String> {
    let b = raw.as_bytes();
    if b.len() < 19 || !b[..4].iter().all(u8::is_ascii_digit) || &raw[..4] == "0000" {
        return None;
    }
    Some(format!("{}-{}-{}T{}", &raw[0..4], &raw[5..7], &raw[8..10], &raw[11..19]))
}

fn find(haystack: &[u8], needle: &[u8], from: usize) -> Option<usize> {
    haystack.get(from..)?.windows(needle.len()).position(|w| w == needle).map(|p| p + from)
}

/// Reads EXIF from a JPEG, a TIFF-based RAW (CR2, NEF, ARW, DNG, ORF, RW2, PEF) or any file that embeds
/// TIFF blocks (CR3, RAF). Values found first win, except the original capture date, which beats DateTime.
pub fn read_exif(bytes: &[u8]) -> ExifInfo {
    let mut info = ExifInfo { orientation: 1, ..Default::default() };
    let window = &bytes[..bytes.len().min(2 * 1024 * 1024)];

    // A TIFF-based RAW starts with its own header (ORF and RW2 use other magic numbers after II).
    if let Some(tiff) = Tiff::new(window) {
        tiff.read_into(&mut info);
    }
    // EXIF blocks inside a JPEG (or inside previews embedded in other files), then bare TIFF headers (CR3).
    let mut tiffs = Vec::new();
    let mut at = 0;
    while let Some(pos) = find(window, b"Exif\0\0", at) {
        tiffs.push(pos + 6);
        at = pos + 6;
        if tiffs.len() > 4 {
            break;
        }
    }
    for pattern in [&b"II*\0\x08\0\0\0"[..], &b"MM\0*\0\0\0\x08"[..]] {
        let mut at = 1;
        while let Some(pos) = find(window, pattern, at) {
            tiffs.push(pos);
            at = pos + 8;
            if tiffs.len() > 8 {
                break;
            }
        }
    }
    for start in tiffs {
        if let Some(tiff) = Tiff::new(&window[start..]) {
            tiff.read_into(&mut info);
        }
    }
    info
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A big-endian TIFF block: IFD0 with orientation, rating and a pointer to an Exif IFD with a date.
    fn tiff(orientation: u16, date: &str) -> Vec<u8> {
        let mut t = b"MM\0\x2a\0\0\0\x08".to_vec();
        let entry = |tag: u16, kind: u16, count: u32, value: u32| {
            let mut e = tag.to_be_bytes().to_vec();
            e.extend(kind.to_be_bytes());
            e.extend(count.to_be_bytes());
            e.extend(value.to_be_bytes());
            e
        };
        // IFD0 at 8: 3 entries -> 2 + 36 + 4 = 42 bytes, so the Exif IFD starts at 50.
        t.extend(3u16.to_be_bytes());
        t.extend(entry(TAG_ORIENTATION, 3, 1, (orientation as u32) << 16));
        t.extend(entry(TAG_RATING, 3, 1, 4 << 16));
        t.extend(entry(TAG_EXIF_IFD, 4, 1, 50));
        t.extend(0u32.to_be_bytes());
        // Exif IFD at 50: 1 entry -> 18 bytes, date string at 68.
        t.extend(1u16.to_be_bytes());
        t.extend(entry(TAG_DATETIME_ORIGINAL, 2, 20, 68));
        t.extend(0u32.to_be_bytes());
        t.extend(date.as_bytes());
        t.push(0);
        t
    }

    #[test]
    fn reads_a_jpeg_exif_block() {
        let mut jpeg = vec![0xff, 0xd8, 0xff, 0xe1, 0, 0];
        jpeg.extend(b"Exif\0\0");
        jpeg.extend(tiff(6, "2026:11:08 07:12:30"));
        let info = read_exif(&jpeg);
        assert_eq!(info, ExifInfo { taken_at: Some("2026-11-08T07:12:30".into()), rating: Some(4), orientation: 6 });
    }

    #[test]
    fn reads_tiff_based_raw_and_embedded_tiff_blocks() {
        assert_eq!(read_exif(&tiff(8, "2025:01:02 03:04:05")).orientation, 8);
        let mut cr3_like = b"\0\0\0\x18ftypcrx \0\0\0\x01CMT1".to_vec();
        cr3_like.extend(tiff(3, "2024:12:31 23:59:59"));
        let info = read_exif(&cr3_like);
        assert_eq!(info.orientation, 3);
        assert_eq!(info.taken_at.as_deref(), Some("2024-12-31T23:59:59"));
    }

    #[test]
    fn ignores_blank_dates_and_garbage() {
        assert_eq!(read_exif(&tiff(1, "0000:00:00 00:00:00")).taken_at, None);
        assert_eq!(read_exif(b"not an image at all").orientation, 1);
        assert_eq!(read_exif(&[]), ExifInfo { orientation: 1, ..Default::default() });
    }
}
