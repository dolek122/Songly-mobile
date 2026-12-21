import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import type { ImageFile } from '../api/client';

const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.85;

/**
 * Wybór zdjęcia z galerii i przygotowanie do wysyłki (ImagePreparer): dłuższy bok najwyżej 1600 px,
 * JPEG 85%. Orientację z EXIF uwzględnia już picker. null — użytkownik zrezygnował.
 */
export async function pickImage(options: { square?: boolean } = {}): Promise<ImageFile | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: options.square ?? false,
    aspect: options.square ? [1, 1] : undefined,
    quality: 1,
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  const longest = Math.max(asset.width, asset.height);
  const context = ImageManipulator.manipulate(asset.uri);
  if (longest > MAX_DIMENSION) {
    context.resize(asset.width >= asset.height ? { width: MAX_DIMENSION } : { height: MAX_DIMENSION });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG });
  return { uri: saved.uri, mimeType: 'image/jpeg' };
}
