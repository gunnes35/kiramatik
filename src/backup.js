// Yedekleme: tüm kayıtlar ve fotoğraflar tek bir .json dosyasına konur.
// Dosya paylaşım menüsüyle Google Drive'a, WhatsApp'a ya da e-postaya gönderilir.
// Geri yüklerken dosya seçilir, fotoğraflar telefona geri yazılır.
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const APP_ID = 'kiramatik-yedek';
const REF = 'yedek-foto:';

// Kayıtların içindeki bütün fotoğraf adreslerini dönüştürür (fn: adres -> yeni adres)
function mapPhotos(data, fn) {
  const arr = (a) => (a || []).map(fn).filter(Boolean);
  return {
    ...data,
    contractPhotos: arr(data.contractPhotos),
    moveInPhotos: arr(data.moveInPhotos),
    fixtures: (data.fixtures || []).map((f) => ({ ...f, photos: arr(f.photos) })),
    bills: (data.bills || []).map((b) => ({ ...b, photos: arr(b.photos) })),
  };
}

// ".../Documents/giris/abc.jpg" -> "giris/abc.jpg"
const keyOf = (uri) => uri.split('/').slice(-2).join('/');

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function countPhotos(data) {
  let n = 0;
  mapPhotos(data, (u) => { n++; return u; });
  return n;
}

// Yedek dosyasını oluşturur ve paylaşım menüsünü açar
export async function createAndShareBackup(data) {
  const photos = {};
  let missing = 0;
  const clean = mapPhotos(data, (uri) => {
    const key = keyOf(uri);
    try {
      const f = new File(uri);
      if (!f.exists) { missing++; return null; }
      photos[key] = f; // içerik aşağıda okunacak
      return REF + key;
    } catch { missing++; return null; }
  });
  const encoded = {};
  for (const [key, f] of Object.entries(photos)) {
    encoded[key] = await f.base64();
  }
  const payload = { app: APP_ID, version: 1, createdAt: new Date().toISOString(), data: clean, photos: encoded };
  const out = new File(Paths.cache, `Kiramatik-yedek-${today()}.json`);
  if (out.exists) out.delete();
  out.create();
  await out.write(JSON.stringify(payload));
  if (!(await Sharing.isAvailableAsync())) throw new Error('Paylaşım bu telefonda kullanılamıyor.');
  await Sharing.shareAsync(out.uri, { mimeType: 'application/json', dialogTitle: 'Kiramatik yedeğini kaydet' });
  return { photoCount: Object.keys(encoded).length, missing, sizeMB: (out.size || 0) / 1048576 };
}

// Dosya seçtirir, içeriği kontrol eder. Geri yüklemeden önce özet döndürür.
export async function pickBackup() {
  const res = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', '*/*'] });
  if (res.canceled || !res.result) return null;
  const text = await res.result.text();
  let payload;
  try { payload = JSON.parse(text); } catch { throw new Error('Bu dosya bir Kiramatik yedeği değil.'); }
  if (payload?.app !== APP_ID || !payload.data) throw new Error('Bu dosya bir Kiramatik yedeği değil.');
  return payload;
}

// Seçilen yedeği telefona yazar ve yeni kayıtları döndürür
export async function restoreBackup(payload) {
  const written = {};
  for (const [key, b64] of Object.entries(payload.photos || {})) {
    const [folder, name] = key.split('/');
    const dir = new Directory(Paths.document, folder);
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    const f = new File(dir, name);
    if (f.exists) f.delete();
    f.create();
    await f.write(b64, { encoding: 'base64' });
    written[key] = f.uri;
  }
  return mapPhotos(payload.data, (u) => (typeof u === 'string' && u.startsWith(REF) ? written[u.slice(REF.length)] || null : u));
}
