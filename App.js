import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Image, Modal, Pressable, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View, Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { APP_NAME } from './src/config';
import {
  AYLAR, monthKey, keyToLabel, addMonthsYM, formatDate, formatMoney, formatPct, parseNumber,
  getRates, refreshRates, rateForRenewal, latestRate, calcIncrease, contractInfo,
  loadData, saveData, emptyData, newId, setupNotifications, rescheduleAll,
} from './src/logic';
import { pickContractPhotos, deletePhotoFile } from './src/photos';

const C = {
  bg: '#F5FAFA', card: '#FFFFFF', text: '#16302E', sub: '#5E7472', line: '#DDEBEA',
  primary: '#0B6E69', soft: '#E3F3F2', ok: '#1E8E3E', okSoft: '#E8F5EC', warn: '#E8860C', warnSoft: '#FFF3E0',
};

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        <Main />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Main() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('hesap');
  const [, setRatesVersion] = useState(0);

  useEffect(() => {
    loadData().then(setData);
    setupNotifications();
    refreshRates().then(() => setRatesVersion((v) => v + 1));
  }, []);

  const update = (fn) => setData((prev) => {
    const next = fn(prev);
    saveData(next);
    rescheduleAll(next);
    return next;
  });

  if (!data) return <View style={{ flex: 1 }} />;

  return (
    <View style={{ flex: 1 }}>
      <View style={s.header}>
        <Text style={s.logo}>🔑 {APP_NAME}</Text>
        <Text style={s.sub}>Kiracı dostu</Text>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled">
        {tab === 'hesap' && <Calculator contract={data.contract} />}
        {tab === 'sozlesme' && <ContractScreen data={data} update={update} />}
        {tab === 'odeme' && <Payments data={data} update={update} />}
        {tab === 'bilgi' && <Info />}
      </ScrollView>
      <View style={s.tabbar}>
        {[
          ['hesap', '🧮', 'Hesapla'],
          ['sozlesme', '📄', 'Sözleşmem'],
          ['odeme', '💳', 'Ödemeler'],
          ['bilgi', '⚖️', 'Haklarım'],
        ].map(([k, icon, label]) => (
          <Pressable key={k} style={s.tab} onPress={() => setTab(k)}>
            <Text style={{ fontSize: 22, opacity: tab === k ? 1 : 0.45 }}>{icon}</Text>
            <Text style={[s.tabText, tab === k && { color: C.primary, fontWeight: '700' }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// ================= HESAPLA =================
function Calculator({ contract }) {
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [rentText, setRentText] = useState(contract?.rent ? String(contract.rent) : '');
  const [type, setType] = useState(contract?.type || 'konut');
  const [askedText, setAskedText] = useState('');

  const latest = latestRate();
  const rates = getRates();
  const r = rateForRenewal(ym.y, ym.m, type);
  const rent = parseNumber(rentText);
  const asked = parseNumber(askedText);
  const usedRate = r.known ? r.rate : latest.rate;
  const result = rent ? calcIncrease(rent, usedRate) : null;
  const monthLabel = `${AYLAR[ym.m]} ${ym.y}`;

  const share = () => {
    if (!result) return;
    const msg = `${monthLabel} kira artış sınırı ${formatPct(usedRate)}.\n`
      + `${formatMoney(rent)} kira için yeni kira en fazla ${formatMoney(result.newRent)} olabilir.\n`
      + `${APP_NAME} ile hesaplandı 🔑`;
    Share.share({ message: msg }).catch(() => {});
  };

  return (
    <View>
      <View style={[s.card, { backgroundColor: C.primary }]}>
        <Text style={{ color: '#CDEBE8', fontWeight: '600' }}>{keyToLabel(latest.renewalKey)} kira artış sınırı</Text>
        <Text style={{ color: '#fff', fontSize: 40, fontWeight: '800' }}>{formatPct(latest.rate)}</Text>
        <Text style={{ color: '#CDEBE8' }}>
          TÜFE 12 aylık ortalama · Sonraki açıklama: {formatDate(rates.sonrakiAciklama)}
        </Text>
      </View>

      <Text style={s.section}>Kiramı hesapla</Text>
      <View style={s.card}>
        <Field label="Şu anki aylık kira (₺)" value={rentText} onChangeText={setRentText}
          keyboardType="decimal-pad" placeholder="ör. 20000" />
        <Text style={s.label}>Sözleşmenin yenilendiği ay</Text>
        <View style={[s.row, { alignItems: 'center', marginBottom: 12 }]}>
          <Pressable style={s.arrow} onPress={() => setYm(addMonthsYM(ym.y, ym.m, -1))}><Text style={s.arrowT}>‹</Text></Pressable>
          <Text style={[s.itemTitle, { flex: 1, textAlign: 'center' }]}>{monthLabel}</Text>
          <Pressable style={s.arrow} onPress={() => setYm(addMonthsYM(ym.y, ym.m, 1))}><Text style={s.arrowT}>›</Text></Pressable>
        </View>
        <Text style={s.label}>Kiralanan yer</Text>
        <Segment value={type} onChange={setType} options={[['konut', '🏠 Konut'], ['isyeri', '🏪 Çatılı işyeri']]} />
        <Field label="Ev sahibinin istediği yeni kira (isteğe bağlı)" value={askedText} onChangeText={setAskedText}
          keyboardType="decimal-pad" placeholder="ör. 30000" />
      </View>

      {result && (
        <View style={s.card}>
          {!r.known && (
            <Text style={[s.note, { backgroundColor: C.warnSoft, color: C.warn }]}>
              {monthLabel} oranı henüz açıklanmadı. Son açıklanan {formatPct(latest.rate)} ile tahmini hesap gösteriliyor.
            </Text>
          )}
          {r.note && <Text style={[s.note, { backgroundColor: C.soft, color: C.primary }]}>{r.note}</Text>}
          <Row label="Uygulanacak en yüksek oran" value={formatPct(usedRate)} />
          <Row label="En fazla artış" value={formatMoney(result.increase)} />
          <Text style={[s.sub, { marginTop: 10 }]}>Yeni kira en fazla</Text>
          <Text style={{ fontSize: 32, fontWeight: '800', color: C.text }}>{formatMoney(result.newRent)}</Text>

          {asked ? <AskedVerdict asked={asked} max={result.newRent} rent={rent} /> : null}

          <Btn title="📤 Sonucu paylaş" onPress={share} style={{ marginTop: 14 }} />
        </View>
      )}
      <Text style={[s.sub, { marginTop: 8, fontSize: 12 }]}>
        Bu hesap bilgilendirme amaçlıdır, hukuki danışmanlık yerine geçmez. Sözleşmede daha düşük bir artış oranı yazıyorsa o geçerlidir.
      </Text>
    </View>
  );
}

function AskedVerdict({ asked, max, rent }) {
  const askedPct = ((asked - rent) / rent) * 100;
  const over = Math.round((asked - max) * 100) / 100;
  if (over > 0) {
    return (
      <View style={[s.verdict, { backgroundColor: C.soft }]}>
        <Text style={{ color: C.primary, fontWeight: '800', fontSize: 16 }}>⚠️ Yasal sınırın üzerinde</Text>
        <Text style={{ color: C.text, marginTop: 4 }}>
          İstenen artış {formatPct(askedPct)}. Bu, sınırı aylık {formatMoney(over)} aşıyor (yılda {formatMoney(over * 12)}).
          Kanundaki sınır emredici bir kural: sınırı aşan kısım geçersiz sayılır. Ev sahibinle konuşurken bu hesabı paylaşabilirsin.
        </Text>
      </View>
    );
  }
  return (
    <View style={[s.verdict, { backgroundColor: C.okSoft }]}>
      <Text style={{ color: C.ok, fontWeight: '800', fontSize: 16 }}>✓ Yasal sınır içinde</Text>
      <Text style={{ color: C.text, marginTop: 4 }}>İstenen artış {formatPct(askedPct)}, sınırın altında ya da sınıra eşit.</Text>
    </View>
  );
}

// ================= SÖZLEŞMEM =================
function ContractScreen({ data, update }) {
  const [editing, setEditing] = useState(false);
  const c = data.contract;

  if (!c || editing) {
    return (
      <ContractForm initial={c}
        onCancel={c ? () => setEditing(false) : null}
        onSave={(nc) => { update((d) => ({ ...d, contract: nc })); setEditing(false); }} />
    );
  }

  const info = contractInfo(c);
  const nr = info.nextRenewal;
  const r = rateForRenewal(nr.getFullYear(), nr.getMonth(), c.type);
  const res = r.known ? calcIncrease(c.rent, r.rate) : null;

  const renewNow = () => {
    const suggested = res ? String(res.newRent) : '';
    Alert.alert('Kira yenilendi mi?', 'Yeni kirayı "Düzenle" ekranından girebilirsin.' +
      (res ? `\nYasal sınıra göre en fazla ${formatMoney(res.newRent)}.` : ''), [
      { text: 'Tamam' },
      { text: 'Düzenle', onPress: () => setEditing(true) },
    ]);
    return suggested;
  };

  return (
    <View>
      <View style={s.card}>
        <Text style={s.sub}>Aylık kira</Text>
        <Text style={{ fontSize: 30, fontWeight: '800', color: C.text }}>{formatMoney(c.rent)}</Text>
        <Text style={s.sub}>
          {c.type === 'konut' ? '🏠 Konut' : '🏪 Çatılı işyeri'} · Başlangıç {formatDate(c.start)}
          {c.landlord ? ` · Ev sahibi: ${c.landlord}` : ''}
        </Text>
        <Text style={s.sub}>{info.years + 1}. kira yılındasın</Text>
      </View>

      <View style={[s.card, { borderLeftWidth: 5, borderLeftColor: info.daysToRenewal <= 30 ? C.warn : C.primary }]}>
        <Text style={s.itemTitle}>📅 Sonraki yenileme: {formatDate(nr)}</Text>
        <Text style={[s.sub, { fontWeight: '700', color: info.daysToRenewal <= 30 ? C.warn : C.sub }]}>
          {info.daysToRenewal} gün kaldı
        </Text>
        {res ? (
          <Text style={{ marginTop: 6, color: C.text }}>
            {AYLAR[nr.getMonth()]} {nr.getFullYear()} sınırı {formatPct(r.rate)} → yeni kira en fazla <Text style={{ fontWeight: '800' }}>{formatMoney(res.newRent)}</Text>
          </Text>
        ) : (
          <Text style={{ marginTop: 6, color: C.sub }}>
            Bu ayın oranı yenilemeden önceki ayın 3'ünde açıklanır. Açıklanınca burada göreceksin.
          </Text>
        )}
        <Pressable onPress={renewNow}><Text style={[s.link, { marginTop: 8 }]}>Kiram yenilendi</Text></Pressable>
      </View>

      <ContractPhotos photos={data.contractPhotos || []}
        onAdd={(uris) => update((d) => ({ ...d, contractPhotos: [...(d.contractPhotos || []), ...uris] }))}
        onDelete={(uri) => { deletePhotoFile(uri); update((d) => ({ ...d, contractPhotos: (d.contractPhotos || []).filter((u) => u !== uri) })); }} />

      <Text style={s.section}>Önemli tarihler</Text>
      <InfoRow icon="✉️" title={`Taşınmak istersen: en geç ${formatDate(info.tenantNoticeBy)}`}
        text="Kiracı, kira döneminin bitiminden en az 15 gün önce yazılı bildirimle sözleşmeyi sona erdirebilir (TBK 347)." />
      <InfoRow icon="5️⃣" title={info.afterFive ? '5 yılı doldurdun' : `5 yıl dolumu: ${formatDate(info.fiveYears)}`}
        text={info.afterFive
          ? 'Beş yılı dolduran kiralarda ev sahibi, mahkemeden kiranın emsallere göre yeniden belirlenmesini isteyebilir (kira tespit davası, TBK 344/3). Böyle bir talep gelirse bir avukata danışman iyi olur.'
          : 'Beş yıl dolunca ev sahibi, kiranın emsal kiralara göre belirlenmesi için kira tespit davası açabilir (TBK 344/3). O zamana kadar artış TÜFE sınırıyla sınırlı.'} />
      <InfoRow icon="🔟" title={`10 yıllık uzama sonu: ${formatDate(info.tenYearEnd)}`}
        text="Konut kirasında sözleşme süresinden sonraki 10 yıllık uzama dolunca ev sahibi, gerekçe göstermeden ve 3 ay önceden bildirerek sözleşmeyi sona erdirebilir (TBK 347)." />

      <View style={[s.card, s.row, { alignItems: 'center', marginTop: 8 }]}>
        <View style={{ flex: 1 }}>
          <Text style={s.itemTitle}>Aylık oran bildirimi</Text>
          <Text style={s.sub}>Her ayın 3'ünde yeni kira artış oranı için haber ver</Text>
        </View>
        <Switch value={data.monthlyAlert} onValueChange={(v) => update((d) => ({ ...d, monthlyAlert: v }))}
          trackColor={{ true: C.primary }} />
      </View>

      <Btn title="Sözleşmeyi düzenle" onPress={() => setEditing(true)} style={{ marginTop: 6 }} />
      <Text style={[s.sub, { marginTop: 10, fontSize: 12 }]}>
        Yenilemeden 30 ve 7 gün önce, bir de yenileme günü hatırlatma gelir. Bilgiler ve fotoğraflar sadece telefonunda saklanır.
      </Text>
    </View>
  );
}

function ContractPhotos({ photos, onAdd, onDelete }) {
  const [view, setView] = useState(null);
  const add = async (src) => {
    const uris = await pickContractPhotos(src);
    if (uris.length) onAdd(uris);
  };
  return (
    <View>
      <Text style={s.section}>📷 Sözleşme fotoğrafları</Text>
      <View style={s.card}>
        {photos.length === 0 ? (
          <Text style={[s.sub, { marginBottom: 10 }]}>
            Kira sözleşmenin her sayfasının fotoğrafını çek. Lazım olduğunda elinin altında olsun.
          </Text>
        ) : (
          <View style={[s.row, { flexWrap: 'wrap', gap: 8, marginBottom: 10 }]}>
            {photos.map((u, i) => (
              <Pressable key={u} onPress={() => setView(u)}>
                <Image source={{ uri: u }} style={s.thumb} />
                <Text style={s.thumbNo}>{i + 1}</Text>
              </Pressable>
            ))}
          </View>
        )}
        <View style={[s.row, { gap: 8 }]}>
          <Btn title="📸 Fotoğraf çek" onPress={() => add('camera')} style={{ flex: 1 }} />
          <Btn title="🖼️ Galeriden seç" onPress={() => add('library')} style={{ flex: 1, backgroundColor: C.text }} />
        </View>
      </View>
      {view && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setView(null)}>
          <View style={{ flex: 1, backgroundColor: '#000' }}>
            <Image source={{ uri: view }} style={{ flex: 1 }} resizeMode="contain" />
            <View style={[s.row, { padding: 16, gap: 8 }]}>
              <Btn title="Kapat" onPress={() => setView(null)} style={{ flex: 1, backgroundColor: '#333' }} />
              <Btn title="🗑️ Sil" style={{ flex: 1, backgroundColor: '#B3261E' }} onPress={() =>
                Alert.alert('Fotoğrafı sil', 'Bu fotoğraf telefondan silinsin mi?', [
                  { text: 'Vazgeç', style: 'cancel' },
                  { text: 'Sil', style: 'destructive', onPress: () => { onDelete(view); setView(null); } },
                ])} />
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

function ContractForm({ initial, onSave, onCancel }) {
  const [start, setStart] = useState(initial?.start || null);
  const [rent, setRent] = useState(initial?.rent ? String(initial.rent) : '');
  const [type, setType] = useState(initial?.type || 'konut');
  const [len, setLen] = useState(String(initial?.lengthYears || 1));
  const [landlord, setLandlord] = useState(initial?.landlord || '');

  const save = () => {
    const r = parseNumber(rent);
    if (!start) return Alert.alert('Eksik bilgi', 'Sözleşmenin başlangıç tarihini seç.');
    if (!r) return Alert.alert('Eksik bilgi', 'Aylık kirayı yaz.');
    onSave({ start, rent: r, type, lengthYears: Math.max(1, parseNumber(len) || 1), landlord: landlord.trim() });
  };

  return (
    <View>
      <Text style={s.h2}>{initial ? 'Sözleşmeyi düzenle' : 'Kira sözleşmeni ekle'}</Text>
      <Text style={[s.sub, { marginBottom: 12 }]}>
        Yenileme tarihini, yasal zam sınırını ve önemli süreleri senin için takip edelim.
      </Text>
      <View style={s.card}>
        <DateField label="Sözleşmenin ilk başlangıç tarihi" value={start} onChange={setStart} />
        <Field label="Şu anki aylık kira (₺)" value={rent} onChangeText={setRent} keyboardType="decimal-pad" placeholder="ör. 20000" />
        <Text style={s.label}>Kiralanan yer</Text>
        <Segment value={type} onChange={setType} options={[['konut', '🏠 Konut'], ['isyeri', '🏪 Çatılı işyeri']]} />
        <Field label="Sözleşmede yazan süre (yıl)" value={len} onChangeText={setLen} keyboardType="number-pad" />
        <Field label="Ev sahibinin adı (isteğe bağlı)" value={landlord} onChangeText={setLandlord} />
        <Btn title="Kaydet" onPress={save} />
        {onCancel && (
          <Pressable onPress={onCancel} style={{ padding: 12, alignItems: 'center' }}>
            <Text style={s.link}>Vazgeç</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

// ================= ÖDEMELER =================
function Payments({ data, update }) {
  const [form, setForm] = useState(null);
  const year = new Date().getFullYear();
  const sorted = useMemo(() => [...data.payments].sort((a, b) => (a.month < b.month ? 1 : -1)), [data.payments]);
  const yearTotal = data.payments.filter((p) => p.month.startsWith(String(year))).reduce((t, p) => t + p.amount, 0);
  const now = new Date();
  const thisKey = monthKey(now.getFullYear(), now.getMonth());
  const paidThis = data.payments.some((p) => p.month === thisKey);

  const save = (p) => {
    update((d) => {
      const exists = d.payments.some((x) => x.id === p.id);
      return { ...d, payments: exists ? d.payments.map((x) => (x.id === p.id ? p : x)) : [...d.payments, p] };
    });
    setForm(null);
  };
  const remove = (p) => {
    update((d) => ({ ...d, payments: d.payments.filter((x) => x.id !== p.id) }));
    setForm(null);
  };

  return (
    <View>
      <View style={[s.card, { backgroundColor: paidThis ? C.okSoft : C.warnSoft }]}>
        <Text style={[s.itemTitle, { color: paidThis ? C.ok : C.warn }]}>
          {paidThis ? `✓ ${AYLAR[now.getMonth()]} kirası ödendi` : `${AYLAR[now.getMonth()]} kirası henüz kaydedilmedi`}
        </Text>
        {!paidThis && (
          <Btn title="Bu ayın kirasını ödedim" style={{ marginTop: 10 }}
            onPress={() => setForm({ month: thisKey, amount: data.contract?.rent || '', date: new Date().toISOString() })} />
        )}
      </View>
      <View style={s.card}>
        <Text style={s.sub}>{year} yılında ödenen toplam kira</Text>
        <Text style={{ fontSize: 26, fontWeight: '800', color: C.text }}>{formatMoney(yearTotal)}</Text>
      </View>
      <View style={[s.row, { justifyContent: 'space-between', alignItems: 'center' }]}>
        <Text style={s.section}>Ödeme kayıtlarım</Text>
        <Pressable onPress={() => setForm({ month: thisKey, amount: data.contract?.rent || '', date: new Date().toISOString() })}>
          <Text style={s.link}>+ Ekle</Text>
        </Pressable>
      </View>
      {sorted.length === 0 && (
        <Text style={s.sub}>Her ödemeyi kaydet; dekont numarasını ya da banka açıklamasını not olarak yaz. Anlaşmazlıkta işine yarar.</Text>
      )}
      {sorted.map((p) => (
        <Pressable key={p.id} style={[s.card, s.row, { alignItems: 'center' }]} onPress={() => setForm(p)}>
          <View style={{ flex: 1 }}>
            <Text style={s.itemTitle}>{keyToLabel(p.month)}</Text>
            <Text style={s.sub}>{formatDate(p.date)}{p.note ? ` · ${p.note}` : ''}</Text>
          </View>
          <Text style={{ fontWeight: '800' }}>{formatMoney(p.amount)}</Text>
        </Pressable>
      ))}
      {form && <PaymentForm initial={form} onSave={save} onDelete={form.id ? () => remove(form) : null} onClose={() => setForm(null)} />}
    </View>
  );
}

function PaymentForm({ initial, onSave, onDelete, onClose }) {
  const [y0, m0] = initial.month.split('-').map(Number);
  const [ym, setYm] = useState({ y: y0, m: m0 - 1 });
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount) : '');
  const [date, setDate] = useState(initial.date);
  const [note, setNote] = useState(initial.note || '');
  const save = () => {
    const a = parseNumber(amount);
    if (!a) return Alert.alert('Tutar gerekli', 'Ödenen tutarı yaz.');
    onSave({ id: initial.id || newId(), month: monthKey(ym.y, ym.m), amount: a, date, note: note.trim() });
  };
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={[s.row, { justifyContent: 'space-between', marginBottom: 8 }]}>
            <Text style={s.h2}>{initial.id ? 'Ödeme' : 'Yeni ödeme'}</Text>
            <Pressable onPress={onClose}><Text style={{ fontSize: 22, color: C.sub }}>✕</Text></Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={s.label}>Hangi ayın kirası?</Text>
            <View style={[s.row, { alignItems: 'center', marginBottom: 12 }]}>
              <Pressable style={s.arrow} onPress={() => setYm(addMonthsYM(ym.y, ym.m, -1))}><Text style={s.arrowT}>‹</Text></Pressable>
              <Text style={[s.itemTitle, { flex: 1, textAlign: 'center' }]}>{AYLAR[ym.m]} {ym.y}</Text>
              <Pressable style={s.arrow} onPress={() => setYm(addMonthsYM(ym.y, ym.m, 1))}><Text style={s.arrowT}>›</Text></Pressable>
            </View>
            <Field label="Ödenen tutar (₺)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
            <DateField label="Ödeme tarihi" value={date} onChange={(d) => setDate(d || date)} />
            <Field label="Not (dekont no, banka açıklaması…)" value={note} onChangeText={setNote} />
            <Btn title="Kaydet" onPress={save} />
            {onDelete && (
              <Pressable onPress={onDelete} style={{ padding: 14, alignItems: 'center' }}>
                <Text style={{ color: C.primary, fontWeight: '600' }}>Sil</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ================= HAKLARIM =================
function Info() {
  const rates = getRates();
  const keys = Object.keys(rates.oranlar).sort().reverse().slice(0, 13);
  return (
    <View>
      <Text style={s.section}>Kiracı olarak bilmen gerekenler</Text>
      <InfoRow icon="📈" title="Zam sınırı"
        text="Konut ve çatılı işyerlerinde yenilenen dönemdeki artış, bir önceki kira yılındaki TÜFE 12 aylık ortalama değişimini geçemez (TBK 344). Sınırı aşan kısım geçersizdir." />
      <InfoRow icon="🗓️" title="Hangi ayın oranı?"
        text="Sözleşmen hangi ay yenileniyorsa, ondan bir önceki ayın TÜİK verisi kullanılır. TÜİK bu veriyi genelde her ayın 3'ünde açıklar." />
      <InfoRow icon="✍️" title="Sözleşmede daha düşük oran varsa"
        text="Sözleşmede daha düşük bir artış oranı kararlaştırıldıysa o oran geçerlidir. Yasal sınır sadece üst sınırdır." />
      <InfoRow icon="5️⃣" title="5 yıl kuralı"
        text="Beş yılı dolduran kiralarda kira, mahkemece emsal kiralar da dikkate alınarak yeniden belirlenebilir (TBK 344/3)." />
      <InfoRow icon="🚪" title="Ev sahibi beni çıkarabilir mi?"
        text="Kural olarak süre bitince kiracı çıkmazsa sözleşme aynı koşullarla 1 yıl uzar. Ev sahibinin ihtiyaç, yeniden inşa gibi sebeplerle dava hakkı ya da 10 yıllık uzama sonunda fesih hakkı vardır. Bu tür durumlarda bir avukata danış." />
      <InfoRow icon="🧾" title="Ödemelerini banka üzerinden yap"
        text="Kirayı banka ya da PTT aracılığıyla, açıklamaya 'kira bedeli' ve ayı yazarak ödemek, ileride ödeme yaptığını kanıtlamanın en kolay yoludur." />

      <Text style={s.section}>Son açıklanan oranlar</Text>
      <View style={s.card}>
        {keys.map((k) => {
          const [y, m] = k.split('-').map(Number);
          const ren = addMonthsYM(y, m - 1, 1);
          return <Row key={k} label={`${AYLAR[ren.m]} ${ren.y} yenilemeleri`} value={formatPct(rates.oranlar[k])} />;
        })}
        <Text style={[s.sub, { marginTop: 8, fontSize: 12 }]}>
          Kaynak: TÜİK, TÜFE 12 aylık ortalamalara göre değişim. Son güncelleme: {formatDate(rates.guncelleme)}
        </Text>
      </View>
      <Text style={[s.sub, { fontSize: 12 }]}>
        {APP_NAME} bilgilendirme amaçlıdır; hukuki danışmanlık değildir. Kanunlar değişebilir, önemli kararlardan önce bir avukata ya da Tüketici Hakem Heyeti'ne danış.
      </Text>
    </View>
  );
}

// ================= PARÇALAR =================
function Field({ label, ...props }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput style={s.input} placeholderTextColor="#9DB3B1" {...props} />
    </View>
  );
}

function DateField({ label, value, onChange }) {
  const open = () => {
    if (Platform.OS !== 'android') return;
    DateTimePickerAndroid.open({
      value: value ? new Date(value) : new Date(),
      mode: 'date',
      onChange: (ev, d) => { if (ev.type === 'set' && d) onChange(d.toISOString()); },
    });
  };
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{label}</Text>
      <Pressable style={s.input} onPress={open}>
        <Text style={{ color: value ? C.text : '#9DB3B1', fontSize: 16 }}>{value ? formatDate(value) : 'Tarih seç'}</Text>
      </Pressable>
    </View>
  );
}

function Segment({ value, onChange, options }) {
  return (
    <View style={[s.row, { marginBottom: 12, gap: 8 }]}>
      {options.map(([k, label]) => (
        <Pressable key={k} onPress={() => onChange(k)} style={[s.seg, value === k && s.segOn]}>
          <Text style={[{ fontWeight: '600', color: C.text }, value === k && { color: '#fff' }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Row({ label, value }) {
  return (
    <View style={[s.row, { justifyContent: 'space-between', paddingVertical: 5 }]}>
      <Text style={s.sub}>{label}</Text>
      <Text style={{ fontWeight: '700', color: C.text }}>{value}</Text>
    </View>
  );
}

function InfoRow({ icon, title, text }) {
  return (
    <View style={[s.card, s.row]}>
      <Text style={{ fontSize: 22, marginRight: 12 }}>{icon}</Text>
      <View style={{ flex: 1 }}>
        <Text style={s.itemTitle}>{title}</Text>
        <Text style={[s.sub, { marginTop: 2 }]}>{text}</Text>
      </View>
    </View>
  );
}

function Btn({ title, onPress, style }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.btn, pressed && { opacity: 0.85 }, style]}>
      <Text style={s.btnText}>{title}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: C.card, borderBottomWidth: 1, borderBottomColor: C.line },
  logo: { fontSize: 22, fontWeight: '800', color: C.primary },
  h2: { fontSize: 20, fontWeight: '700', color: C.text },
  sub: { fontSize: 14, color: C.sub },
  section: { fontSize: 15, fontWeight: '700', color: C.sub, marginTop: 18, marginBottom: 8 },
  card: { backgroundColor: C.card, borderRadius: 14, padding: 14, marginBottom: 10, elevation: 1 },
  row: { flexDirection: 'row' },
  itemTitle: { fontSize: 16, fontWeight: '600', color: C.text },
  label: { fontSize: 13, fontWeight: '600', color: C.sub, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, fontSize: 16, color: C.text, backgroundColor: '#FBFEFE' },
  arrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  arrowT: { fontSize: 26, color: C.primary, fontWeight: '700', marginTop: -2 },
  seg: { flex: 1, paddingVertical: 11, borderRadius: 10, borderWidth: 1, borderColor: C.line, alignItems: 'center', backgroundColor: '#FBFEFE' },
  segOn: { backgroundColor: C.primary, borderColor: C.primary },
  note: { padding: 10, borderRadius: 10, marginBottom: 10, fontWeight: '600' },
  verdict: { padding: 12, borderRadius: 12, marginTop: 12 },
  link: { color: C.primary, fontWeight: '700' },
  btn: { backgroundColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 6 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  tabbar: { flexDirection: 'row', backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  tabText: { fontSize: 12, color: C.sub, marginTop: 2 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  thumb: { width: 92, height: 120, borderRadius: 8, backgroundColor: C.line },
  thumbNo: { position: 'absolute', top: 4, left: 4, backgroundColor: 'rgba(0,0,0,0.55)', color: '#fff', fontSize: 11, paddingHorizontal: 6, borderRadius: 6, overflow: 'hidden' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, maxHeight: '90%' },
});
