import { describe, expect, it } from 'vitest';
import { captionFromName, isPhotoFile } from './import';

describe('isPhotoFile', () => {
  it('takes photos and skips hidden files and everything else from a folder', () => {
    const f = (name: string, type: string) => new File([''], name, { type });
    expect(isPhotoFile(f('a.jpg', 'image/jpeg'))).toBe(true);
    expect(isPhotoFile(f('b.png', 'image/png'))).toBe(true);
    expect(isPhotoFile(f('c.HEIC', ''))).toBe(true);
    expect(isPhotoFile(f('._a.jpg', 'image/jpeg'))).toBe(false);
    expect(isPhotoFile(f('.DS_Store', ''))).toBe(false);
    expect(isPhotoFile(f('clip.mp4', 'video/mp4'))).toBe(false);
    expect(isPhotoFile(f('notes.txt', 'text/plain'))).toBe(false);
  });

  it('turns a file name into a caption', () => {
    expect(captionFromName('海边_日落-2.jpg')).toBe('海边 日落 2');
  });
});
