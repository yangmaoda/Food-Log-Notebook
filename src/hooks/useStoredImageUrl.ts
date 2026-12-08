import { useEffect, useState } from 'react';
import { getImageUrl } from '../lib/db';

export function useStoredImageUrl(imageId: string | null | undefined): {
  url: string | null;
  loading: boolean;
} {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(imageId));

  useEffect(() => {
    let active = true;
    if (!imageId) {
      setUrl(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    getImageUrl(imageId)
      .then((resolved) => {
        if (active) {
          setUrl(resolved);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setUrl(null);
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [imageId]);

  return { url, loading };
}
