// Sözleşme fotoğrafları: kamera ya da galeriden alınır, uygulamanın kendi klasörüne kopyalanır.
import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { Alert } from 'react-native';

const folder = () => {
  const dir = new Directory(Paths.document, 'sozlesme');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
};

// source: 'camera' | 'library'. Kaydedilen dosyaların adreslerini döndürür.
export async function pickContractPhotos(source) {
  try {
    const perm = source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('İzin gerekli', source === 'camera'
        ? 'Sözleşmenin fotoğrafını çekebilmek için kamera izni vermelisin.'
        : 'Galeriden fotoğraf seçebilmek için izin vermelisin.');
      return [];
    }
    const opts = { mediaTypes: ['images'], quality: 0.7 };
    const res = source === 'camera'
      ? await ImagePicker.launchCameraAsync(opts)
      : await ImagePicker.launchImageLibraryAsync({ ...opts, allowsMultipleSelection: true, selectionLimit: 20 });
    if (res.canceled || !res.assets?.length) return [];

    const dir = folder();
    const saved = [];
    for (const a of res.assets) {
      const name = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.jpg`;
      const dest = new File(dir, name);
      await new File(a.uri).copy(dest);
      saved.push(dest.uri);
    }
    return saved;
  } catch (e) {
    Alert.alert('Fotoğraf eklenemedi', 'Bir sorun oluştu, lütfen tekrar dene.');
    return [];
  }
}

export function deletePhotoFile(uri) {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {}
}
