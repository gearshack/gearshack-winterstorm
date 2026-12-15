import { env } from '@/lib/env';

/** Benannte Varianten von Cloudflare Images (im Cloudflare-Dashboard angelegt, wie in der Web-App). */
export type CfVariant = 'thumbnail' | 'card' | 'fullsize' | 'public';

/** Baut die Auslieferungs-URL aus einer gespeicherten Bild-ID. Ohne ID oder Account-Hash: null. */
export function cfImageUrl(
  id: string | null | undefined,
  variant: CfVariant = 'card',
  accountHash: string = env.cfImagesAccountHash,
): string | null {
  if (!id || !accountHash) return null;
  return `https://imagedelivery.net/${accountHash}/${id}/${variant}`;
}

export interface ImageSources {
  primaryImageCfId: string | null;
  nobgCfImageId: string | null;
  primaryImageUrl: string | null;
}

/**
 * Wählt das beste Bild: Cloudflare-Foto, dann freigestelltes Cloudflare-Bild, dann externe URL
 * (gleiche Reihenfolge wie `gearImage` in der Web-App).
 */
export function resolveGearImage(
  sources: ImageSources,
  variant: CfVariant = 'card',
  accountHash: string = env.cfImagesAccountHash,
): string | null {
  return (
    cfImageUrl(sources.primaryImageCfId, variant, accountHash) ??
    cfImageUrl(sources.nobgCfImageId, variant, accountHash) ??
    sources.primaryImageUrl
  );
}
