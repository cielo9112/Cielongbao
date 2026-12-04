import type { ImageSource } from 'expo-image';

import { LOCAL_ARTWORK_BY_URL } from '@/data/localArtworkRegistry';

export function resolveArtworkSource(artwork?: string): ImageSource | number | null {
  if (!artwork) return null;
  const bundled = LOCAL_ARTWORK_BY_URL[artwork];
  if (bundled !== undefined) return bundled;
  return { uri: artwork };
}
