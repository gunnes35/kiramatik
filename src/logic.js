// Hesaplamalar, veri kaydetme, oranların güncellenmesi ve bildirimler.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import bundledRates from '../data/tufe.json';
import { APP_NAME, DATA_URL } from './config';

// ---------- Tarih yardımcıları ----------
export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz',
  'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

const pad = (n) => String(n).padStart(2, '0');
export const monthKey = (y, m) => `${y}-${pad(m + 1)}`; // m: 0-11
export const keyToLabel = (key) => {
  const [y, m] = key.split('-').map(Number);
  return `${AYLAR[m - 1]} ${y}`;
};
export const addMonthsYM = (y, m, delta) => {
  const d = new Date(y, m + delta, 1);
  return { y: d.getFullYear(), m: d.getMonth() };
};
export const formatDate = (d) => {
  if (!d) return '';
  const x = new Date(d);
  return `${pad(x.getDate())}.${pad(x.getMonth() + 1)}.${x.getFullYear()}`;
};
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const daysBetween = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / 86400000);

export const addYears = (date, years) => {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1);
  d.setFullYear(d.getFullYear() + years);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return d;
};

// ---------- Sayı yardımcıları ----------
export const formatMoney = (n) => {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  const [int, dec] = v.toFixed(2).split('.');
  const s = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return dec === '00' ? `${s} ₺` : `${s},${dec} ₺`;
};
export const formatPct = (n) => `%${Number(n).toFixed(2).replace('.', ',')}`;

export const parseNumber = (text) => {
  let str = String(text || '').trim();
  if (!str.includes(',') && /^\d+\.\d{1,2}$/.test(str)) str = str.replace('.', ',');
  const clean = str.replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '');
  const n = parseFloat(clean);
  return Number.isFinite(n) ? n : null;
};

// ---------- Oranlar ----------
let ratesData = bundledRates;
export const getRates = () => ratesData;

// Önce telefondaki kayıtlı kopyayı, sonra internetteki güncel dosyayı dener.
export async function refreshRates() {
  try {
    const cached = await AsyncStorage.getItem('rates.v1');
    if (cached) {
      const c = JSON.parse(cached);
      if (newer(c, ratesData)) ratesData = c;
    }
  } catch {}
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(`${DATA_URL}?t=${Date.now()}`, { signal: ctrl.signal });
    clearTimeout(t);
    if (res.ok) {
      const remote = await res.json();
      if (remote?.oranlar && newer(remote, ratesData)) {
        ratesData = remote;
        await AsyncStorage.setItem('rates.v1', JSON.stringify(remote));
      }
    }
  } catch {}
  return ratesData;
}

const latestKey = (d) => Object.keys(d?.oranlar || {}).sort().pop() || '';
const newer = (a, b) => latestKey(a) >= latestKey(b);

// Yenileme ayına göre uygulanacak oran: bir önceki ayın TÜİK verisi.
export function rateForRenewal(y, m, type = 'konut') {
  const prev = addMonthsYM(y, m, -1);
  const dataKey = monthKey(prev.y, prev.m);
  const raw = ratesData.oranlar[dataKey];
  if (raw == null) return { known: false, dataKey };
  let rate = raw;
  let note = null;
  // 11.06.2022 – 01.07.2024 arasında (aylık bazda Haziran 2024 dahil) yenilenen KONUT kiralarında %25 geçici sınırı vardı.
  const renewal = new Date(y, m, 1);
  if (type === 'konut' && renewal <= new Date(2024, 5, 1) && renewal >= new Date(2022, 5, 1)) {
    if (rate > 25) { rate = 25; note = 'Bu dönemde konut kiralarında %25 geçici sınırı uygulanıyordu.'; }
  }
  return { known: true, rate, raw, dataKey, note };
}

export const latestRate = () => {
  const k = latestKey(ratesData);
  const [y, m] = k.split('-').map(Number);
  const renewal = addMonthsYM(y, m - 1, 1);
  return { dataKey: k, rate: ratesData.oranlar[k], renewalKey: monthKey(renewal.y, renewal.m) };
};

export function calcIncrease(rent, rate) {
  const inc = Math.round(rent * rate) / 100;
  return { increase: inc, newRent: Math.round((rent + inc) * 100) / 100 };
}

// ---------- Sözleşme hesapları ----------
// Sözleşmenin şu anki dönemi, bir sonraki yenileme ve önemli tarihler
export function contractInfo(c, today = new Date()) {
  if (!c?.start) return null;
  const start = new Date(c.start);
  let years = 0;
  while (addYears(start, years + 1) <= today) years++;
  const periodStart = addYears(start, years);
  const nextRenewal = addYears(start, years + 1);
  const fiveYears = addYears(start, 5);
  const length = c.lengthYears || 1;
  const tenYearEnd = addYears(start, length + 10);
  return {
    years, periodStart, nextRenewal,
    daysToRenewal: daysBetween(today, nextRenewal),
    fiveYears, afterFive: today >= fiveYears,
    tenYearEnd,
    tenantNoticeBy: new Date(nextRenewal.getTime() - 15 * 86400000),
  };
}

// ---------- Kaydetme ----------
const KEY = 'kiramatik.v1';
export const emptyData = {
  contract: null, payments: [], contractPhotos: [], monthlyAlert: true,
  rentReminder: { enabled: false, day: 1, hour: 10 },
  moveInPhotos: [], fixtures: [], subs: [], bills: [],
};

// Abonelik türleri
export const SUB_TYPES = {
  elektrik: { label: 'Elektrik', icon: '⚡' },
  su: { label: 'Su', icon: '💧' },
  dogalgaz: { label: 'Doğalgaz', icon: '🔥' },
  internet: { label: 'İnternet', icon: '🌐' },
  telefon: { label: 'Telefon', icon: '📱' },
  aidat: { label: 'Aidat', icon: '🏢' },
  diger: { label: 'Diğer', icon: '📌' },
};

export async function loadData() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return emptyData;
    const d = JSON.parse(raw);
    return { ...emptyData, ...d, rentReminder: { ...emptyData.rentReminder, ...(d.rentReminder || {}) } };
  } catch { return emptyData; }
}
export async function saveData(d) {
  try { await AsyncStorage.setItem(KEY, JSON.stringify(d)); } catch {}
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- Bildirimler ----------
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

export async function setupNotifications() {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('kira', {
        name: 'Kira hatırlatmaları',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    const p = await Notifications.getPermissionsAsync();
    if (!p.granted) await Notifications.requestPermissionsAsync();
  } catch {}
}

// Tüm bildirimleri baştan kurar: yenileme hatırlatmaları + aylık oran bildirimi
export async function rescheduleAll(data) {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    const title = `🔑 ${APP_NAME}`;
    if (data.monthlyAlert) {
      await Notifications.scheduleNotificationAsync({
        content: { title, body: 'TÜİK bu ayın enflasyonunu açıklıyor. Yeni kira artış oranına göz at.' },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
          day: 3, hour: 11, minute: 0, channelId: 'kira',
        },
      });
    }
    // Kullanıcının seçtiği günde aylık kira hatırlatması
    const rr = data.rentReminder;
    if (rr?.enabled) {
      await Notifications.scheduleNotificationAsync({
        content: { title, body: 'Bugün kira ödeme günün. Ödedikten sonra uygulamaya kaydetmeyi unutma.' },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
          day: rr.day, hour: rr.hour, minute: 0, channelId: 'kira',
        },
      });
    }
    // Faturaların son ödeme günleri
    for (const sub of data.subs || []) {
      if (!sub.dueDay) continue;
      const t = SUB_TYPES[sub.type] || SUB_TYPES.diger;
      await Notifications.scheduleNotificationAsync({
        content: { title, body: `${t.icon} ${sub.provider || t.label} faturasının son ödeme günü bugün.` },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
          day: sub.dueDay, hour: 10, minute: 0, channelId: 'kira',
        },
      });
    }
    const info = contractInfo(data.contract);
    if (info) {
      const r = info.nextRenewal;
      for (const before of [30, 7, 0]) {
        const when = new Date(r.getFullYear(), r.getMonth(), r.getDate() - before, 10, 0, 0);
        if (when <= new Date()) continue;
        const body = before === 0
          ? 'Kira sözleşmen bugün yenileniyor. Yasal zam sınırını uygulamadan kontrol et.'
          : `Kira sözleşmenin yenilenmesine ${before} gün kaldı. Yasal zam sınırını kontrol et.`;
        await Notifications.scheduleNotificationAsync({
          content: { title, body },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: 'kira' },
        });
      }
    }
  } catch {}
}
