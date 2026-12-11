import { useEffect, useState } from 'react';
import { BlobKind, blobKey, getBlob } from '../db';
import { Photo } from '../types';

/** An object URL for a stored photo (or the public path of a sample), revoked when no longer needed. */
export function usePhotoUrl(photo: Photo | undefined, kind: BlobKind, enabled = true): string | undefined {
  const [url, setUrl] = useState<string | undefined>(photo?.src);

  useEffect(() => {
    if (!photo || !enabled) {
      setUrl(undefined);
      return;
    }
    if (photo.src) {
      setUrl(photo.src);
      return;
    }
    let made: string | undefined;
    let live = true;
    getBlob(blobKey(photo.id, kind))
      .then((blob) => {
        if (!live || !blob) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      })
      .catch(() => setUrl(undefined));
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [photo, kind, enabled]);

  return url;
}
