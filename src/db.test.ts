import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { blobKey, deleteBlobs, getBlob, putBlobs } from './db';

describe('photo storage', () => {
  it('keeps originals and thumbnails as separate blobs and deletes them', async () => {
    const original = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' });
    const thumb = new Blob([new Uint8Array([4])], { type: 'image/jpeg' });
    await putBlobs([[blobKey('p1', 'original'), original], [blobKey('p1', 'thumb'), thumb]]);
    expect((await getBlob(blobKey('p1', 'original')))?.size).toBe(3);
    expect((await getBlob(blobKey('p1', 'thumb')))?.size).toBe(1);
    await deleteBlobs([blobKey('p1', 'original'), blobKey('p1', 'thumb')]);
    expect(await getBlob(blobKey('p1', 'original'))).toBeUndefined();
  });
});
