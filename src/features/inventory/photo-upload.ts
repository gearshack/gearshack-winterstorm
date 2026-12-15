import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { api } from '@/lib/api';

/** Längste Kante in Pixeln. Reicht für die größte Cloudflare-Variante und hält den Upload klein. */
export const MAX_IMAGE_EDGE = 1600;
export const JPEG_QUALITY = 0.82;

export type PhotoSource = 'camera' | 'library';

export type PhotoResult =
  | { status: 'picked'; uri: string; width: number; height: number }
  | { status: 'cancelled' }
  | { status: 'denied' };

/** Öffnet Kamera oder Fotomediathek. Fragt bei Bedarf die Berechtigung an. */
export async function pickPhoto(source: PhotoSource): Promise<PhotoResult> {
  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return { status: 'denied' };

  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, quality: 1 };
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);

  if (result.canceled || result.assets.length === 0) return { status: 'cancelled' };
  const asset = result.assets[0];
  return { status: 'picked', uri: asset.uri, width: asset.width, height: asset.height };
}

/**
 * Zielgröße, damit die längste Kante höchstens `maxEdge` Pixel hat. Bei kleineren Bildern null:
 * Hochskalieren würde nur Dateigröße kosten.
 */
export function fitWithin(width: number, height: number, maxEdge: number = MAX_IMAGE_EDGE): { width: number; height: number } | null {
  const longest = Math.max(width, height);
  if (!(longest > maxEdge) || width <= 0 || height <= 0) return null;
  const scale = maxEdge / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Verkleinert das Foto und lädt es über die Web-API zu Cloudflare Images. Liefert die Bild-ID. */
export async function uploadPhoto(photo: { uri: string; width: number; height: number }): Promise<string> {
  const context = ImageManipulator.manipulate(photo.uri);
  const target = fitWithin(photo.width, photo.height);
  if (target) context.resize(target);
  const rendered = await context.renderAsync();
  // Immer neu als JPEG speichern: normiert HEIC vom iPhone (die Web-API nimmt JPEG, PNG, WebP, GIF).
  const resized = await rendered.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });

  const form = new FormData();
  // React Native akzeptiert für Dateien ein Objekt mit uri, name und type.
  form.append('file', { uri: resized.uri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);

  const { imageId } = await api.request<{ imageId: string }>('/api/images/upload', { method: 'POST', form });
  if (!imageId) throw new Error('Upload returned no image id');
  return imageId;
}
