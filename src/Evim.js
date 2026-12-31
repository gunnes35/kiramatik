// "Evim" sekmesi: eve giriş fotoğrafları, demirbaş harcamaları, abonelikler ve faturalar.
import { useMemo, useState } from 'react';
import { Alert, Pressable, Switch, Text, View } from 'react-native';
import {
  AYLAR, SUB_TYPES, formatDate, formatMoney, parseNumber, monthKey, keyToLabel, newId,
} from './logic';
import {
  C, s, Field, DateField, Segment, MonthStepper, NumberStepper, Btn, Sheet, DeleteLink, PhotoGallery, InfoRow,
} from './ui';
import { deletePhotoFile } from './photos';

export default function Evim({ data, update }) {
  const [part, setPart] = useState('fatura');
  return (
    <View>
      <Segment small value={part} onChange={setPart} options={[
        ['fatura', '🧾 Abonelik & Fatura'], ['demirbas', '🛠️ Demirbaş'], ['giris', '📷 Giriş fotoğrafları'],
      ]} />
      {part === 'giris' && <MoveIn data={data} update={update} />}
      {part === 'demirbas' && <Fixtures data={data} update={update} />}
      {part === 'fatura' && <Subscriptions data={data} update={update} />}
    </View>
  );
}

// ---------------- Eve giriş fotoğrafları ----------------
function MoveIn({ data, update }) {
  const photos = data.moveInPhotos || [];
  return (
    <View>
      <InfoRow icon="💡" title="Neden önemli?"
        text="Eve taşınmadan önce her odanın, duvarların, zeminin, kapıların ve beyaz eşyaların fotoğrafını çek. Çıkarken 'bu hasar sizden' denirse ve depozito konusu açılırsa evin teslim aldığın halini gösterebilirsin." />
      <View style={s.card}>
        <Text style={s.itemTitle}>Evin teslim alındığı hali</Text>
        <Text style={[s.sub, { marginBottom: 10 }]}>
          {data.moveInDate ? `İlk fotoğraf: ${formatDate(data.moveInDate)} · ${photos.length} fotoğraf` : 'Henüz fotoğraf yok'}
        </Text>
        <PhotoGallery photos={photos} folder="giris"
          onAdd={(uris) => update((d) => ({
            ...d, moveInPhotos: [...(d.moveInPhotos || []), ...uris], moveInDate: d.moveInDate || new Date().toISOString(),
          }))}
          onDelete={(uri) => update((d) => ({ ...d, moveInPhotos: (d.moveInPhotos || []).filter((u) => u !== uri) }))} />
      </View>
      <Text style={[s.sub, { fontSize: 12 }]}>
        İpucu: Mevcut çizik, leke ve kırıkları yakından çek. Sayaçların (elektrik, su, doğalgaz) o günkü değerlerinin fotoğrafını da almayı unutma.
      </Text>
    </View>
  );
}

// ---------------- Demirbaş harcamaları ----------------
function Fixtures({ data, update }) {
  const [form, setForm] = useState(null);
  const list = useMemo(() => [...(data.fixtures || [])].sort((a, b) => (a.date < b.date ? 1 : -1)), [data.fixtures]);
  const mine = list.filter((f) => f.paidBy !== 'evsahibi').reduce((t, f) => t + f.amount, 0);

  const save = (f) => {
    update((d) => {
      const arr = d.fixtures || [];
      const exists = arr.some((x) => x.id === f.id);
      return { ...d, fixtures: exists ? arr.map((x) => (x.id === f.id ? f : x)) : [...arr, f] };
    });
    setForm(null);
  };
  const remove = (f) => {
    (f.photos || []).forEach(deletePhotoFile);
    update((d) => ({ ...d, fixtures: (d.fixtures || []).filter((x) => x.id !== f.id) }));
    setForm(null);
  };

  return (
    <View>
      <View style={s.card}>
        <Text style={s.sub}>Evin demirbaşlarına senin harcadığın toplam</Text>
        <Text style={{ fontSize: 26, fontWeight: '800', color: C.text }}>{formatMoney(mine)}</Text>
        <Text style={[s.sub, { fontSize: 12, marginTop: 4 }]}>
          Kombi, şofben, musluk, kapı kilidi gibi evin parçası olan şeylerin tamir ve değişim masrafları. Faturalarını sakla; ev sahibiyle konuşurken elinde olsun.
        </Text>
      </View>
      <Btn title="+ Harcama ekle" onPress={() => setForm({ date: new Date().toISOString(), paidBy: 'ben', photos: [] })} />
      <Text style={s.section}>Kayıtlar</Text>
      {list.length === 0 && <Text style={s.sub}>Henüz kayıt yok.</Text>}
      {list.map((f) => (
        <Pressable key={f.id} style={[s.card, s.row, { alignItems: 'center' }]} onPress={() => setForm(f)}>
          <Text style={{ fontSize: 22, marginRight: 12 }}>🛠️</Text>
          <View style={{ flex: 1 }}>
            <Text style={s.itemTitle}>{f.title}</Text>
            <Text style={s.sub}>
              {formatDate(f.date)} · {f.paidBy === 'evsahibi' ? 'Ev sahibi ödedi' : 'Ben ödedim'}
              {f.photos?.length ? ` · 📎 ${f.photos.length}` : ''}
            </Text>
          </View>
          <Text style={{ fontWeight: '800' }}>{formatMoney(f.amount)}</Text>
        </Pressable>
      ))}
      {form && <FixtureForm initial={form} onSave={save} onClose={() => setForm(null)}
        onDelete={form.id ? () => remove(form) : null} />}
    </View>
  );
}

function FixtureForm({ initial, onSave, onClose, onDelete }) {
  const [title, setTitle] = useState(initial.title || '');
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount) : '');
  const [date, setDate] = useState(initial.date);
  const [paidBy, setPaidBy] = useState(initial.paidBy || 'ben');
  const [note, setNote] = useState(initial.note || '');
  const [photos, setPhotos] = useState(initial.photos || []);
  const save = () => {
    if (!title.trim()) return Alert.alert('Eksik bilgi', 'Ne için harcama yaptığını yaz.');
    const a = parseNumber(amount);
    if (!a) return Alert.alert('Eksik bilgi', 'Tutarı yaz.');
    onSave({ id: initial.id || newId(), title: title.trim(), amount: a, date, paidBy, note: note.trim(), photos });
  };
  return (
    <Sheet title={initial.id ? 'Demirbaş harcaması' : 'Yeni demirbaş harcaması'} onClose={onClose}>
      <Field label="Ne yapıldı?" value={title} onChangeText={setTitle} placeholder="ör. Kombi bakımı, musluk değişimi" />
      <Field label="Tutar (₺)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <DateField label="Tarih" value={date} onChange={(d) => setDate(d || date)} />
      <Text style={s.label}>Kim ödedi?</Text>
      <Segment value={paidBy} onChange={setPaidBy} options={[['ben', '🙋 Ben'], ['evsahibi', '🏠 Ev sahibi']]} />
      <Field label="Not (isteğe bağlı)" value={note} onChangeText={setNote} placeholder="ör. Usta adı, garanti süresi" />
      <Text style={s.label}>Fatura / fiş fotoğrafı</Text>
      <PhotoGallery compact photos={photos} folder="fatura"
        onAdd={(u) => setPhotos((p) => [...p, ...u])} onDelete={(u) => setPhotos((p) => p.filter((x) => x !== u))} />
      <Btn title="Kaydet" onPress={save} style={{ marginTop: 14 }} />
      {onDelete && <DeleteLink onPress={onDelete} />}
    </Sheet>
  );
}

// ---------------- Abonelikler ve faturalar ----------------
function Subscriptions({ data, update }) {
  const [subForm, setSubForm] = useState(null);
  const [openSub, setOpenSub] = useState(null);
  const subs = data.subs || [];
  const bills = data.bills || [];
  const now = new Date();
  const thisKey = monthKey(now.getFullYear(), now.getMonth());
  const monthBills = bills.filter((b) => b.month === thisKey);
  const monthTotal = monthBills.reduce((t, b) => t + b.amount, 0);
  const unpaid = bills.filter((b) => !b.paid);

  const saveSub = (sub) => {
    update((d) => {
      const arr = d.subs || [];
      const exists = arr.some((x) => x.id === sub.id);
      return { ...d, subs: exists ? arr.map((x) => (x.id === sub.id ? sub : x)) : [...arr, sub] };
    });
    setSubForm(null);
  };
  const removeSub = (sub) => {
    bills.filter((b) => b.subId === sub.id).forEach((b) => (b.photos || []).forEach(deletePhotoFile));
    update((d) => ({
      ...d, subs: (d.subs || []).filter((x) => x.id !== sub.id), bills: (d.bills || []).filter((b) => b.subId !== sub.id),
    }));
    setSubForm(null);
    setOpenSub(null);
  };

  if (openSub) {
    const sub = subs.find((x) => x.id === openSub);
    if (sub) {
      return <SubDetail sub={sub} bills={bills.filter((b) => b.subId === sub.id)} update={update}
        onBack={() => setOpenSub(null)} onEdit={() => setSubForm(sub)}
        subForm={subForm} saveSub={saveSub} removeSub={removeSub} closeSubForm={() => setSubForm(null)} />;
    }
  }

  return (
    <View>
      <View style={[s.row, { gap: 10 }]}>
        <View style={[s.card, { flex: 1 }]}>
          <Text style={s.sub}>{AYLAR[now.getMonth()]} faturaları</Text>
          <Text style={{ fontSize: 22, fontWeight: '800', color: C.text }}>{formatMoney(monthTotal)}</Text>
        </View>
        <View style={[s.card, { flex: 1, backgroundColor: unpaid.length ? C.warnSoft : C.okSoft }]}>
          <Text style={s.sub}>Ödenmemiş</Text>
          <Text style={{ fontSize: 22, fontWeight: '800', color: unpaid.length ? C.warn : C.ok }}>
            {unpaid.length ? `${unpaid.length} fatura` : 'Yok ✓'}
          </Text>
        </View>
      </View>

      <View style={[s.row, { justifyContent: 'space-between', alignItems: 'center' }]}>
        <Text style={s.section}>Aboneliklerim</Text>
        <Pressable onPress={() => setSubForm({ type: 'elektrik' })}><Text style={s.link}>+ Abonelik ekle</Text></Pressable>
      </View>
      {subs.length === 0 && (
        <View style={s.card}>
          <Text style={s.sub}>Elektrik, su, doğalgaz, internet gibi aboneliklerini ekle. Abone numaraların ve faturaların tek yerde dursun.</Text>
          <Btn title="+ İlk aboneliği ekle" onPress={() => setSubForm({ type: 'elektrik' })} style={{ marginTop: 10 }} />
        </View>
      )}
      {subs.map((sub) => {
        const t = SUB_TYPES[sub.type] || SUB_TYPES.diger;
        const last = bills.filter((b) => b.subId === sub.id).sort((a, b) => (a.month < b.month ? 1 : -1))[0];
        const subUnpaid = bills.filter((b) => b.subId === sub.id && !b.paid).length;
        return (
          <Pressable key={sub.id} style={[s.card, s.row, { alignItems: 'center' }]} onPress={() => setOpenSub(sub.id)}>
            <Text style={{ fontSize: 26, marginRight: 12 }}>{t.icon}</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.itemTitle}>{sub.provider || t.label}</Text>
              <Text style={s.sub}>
                {t.label}{sub.subscriberNo ? ` · No: ${sub.subscriberNo}` : ''}{sub.dueDay ? ` · Son gün: her ayın ${sub.dueDay}. günü` : ''}
              </Text>
              {last && <Text style={s.sub}>Son fatura: {keyToLabel(last.month)} · {formatMoney(last.amount)}</Text>}
            </View>
            {subUnpaid > 0 && <Text style={[s.badge, { backgroundColor: C.warnSoft, color: C.warn }]}>{subUnpaid} ödenmedi</Text>}
          </Pressable>
        );
      })}
      {subForm && <SubForm initial={subForm} onSave={saveSub} onClose={() => setSubForm(null)}
        onDelete={subForm.id ? () => removeSub(subForm) : null} />}
    </View>
  );
}

function SubDetail({ sub, bills, update, onBack, onEdit, subForm, saveSub, removeSub, closeSubForm }) {
  const [billForm, setBillForm] = useState(null);
  const t = SUB_TYPES[sub.type] || SUB_TYPES.diger;
  const sorted = [...bills].sort((a, b) => (a.month < b.month ? 1 : -1));
  const year = String(new Date().getFullYear());
  const yearTotal = bills.filter((b) => b.month.startsWith(year)).reduce((x, b) => x + b.amount, 0);
  const now = new Date();

  const saveBill = (b) => {
    update((d) => {
      const arr = d.bills || [];
      const exists = arr.some((x) => x.id === b.id);
      return { ...d, bills: exists ? arr.map((x) => (x.id === b.id ? b : x)) : [...arr, b] };
    });
    setBillForm(null);
  };
  const removeBill = (b) => {
    (b.photos || []).forEach(deletePhotoFile);
    update((d) => ({ ...d, bills: (d.bills || []).filter((x) => x.id !== b.id) }));
    setBillForm(null);
  };
  const togglePaid = (b) => update((d) => ({
    ...d, bills: (d.bills || []).map((x) => (x.id === b.id ? { ...x, paid: !x.paid } : x)),
  }));

  return (
    <View>
      <Pressable onPress={onBack}><Text style={[s.link, { marginBottom: 10 }]}>‹ Aboneliklerim</Text></Pressable>
      <View style={s.card}>
        <Text style={{ fontSize: 30 }}>{t.icon}</Text>
        <Text style={s.h2}>{sub.provider || t.label}</Text>
        <Text style={s.sub}>{t.label}</Text>
        {sub.subscriberNo ? (
          <View style={{ marginTop: 8 }}>
            <Text style={s.label}>Abone / tesisat no</Text>
            <Text selectable style={{ fontSize: 20, fontWeight: '800', color: C.text, letterSpacing: 1 }}>{sub.subscriberNo}</Text>
            <Text style={[s.sub, { fontSize: 12 }]}>Kopyalamak için numaraya basılı tut</Text>
          </View>
        ) : null}
        {sub.dueDay ? <Text style={[s.sub, { marginTop: 6 }]}>🔔 Her ayın {sub.dueDay}. gününde son ödeme hatırlatması</Text> : null}
        {sub.note ? <Text style={[s.sub, { marginTop: 6 }]}>{sub.note}</Text> : null}
        <Pressable onPress={onEdit}><Text style={[s.link, { marginTop: 10 }]}>Düzenle</Text></Pressable>
      </View>
      <View style={s.card}>
        <Text style={s.sub}>{year} toplamı</Text>
        <Text style={{ fontSize: 22, fontWeight: '800', color: C.text }}>{formatMoney(yearTotal)}</Text>
      </View>
      <Btn title="+ Fatura ekle" onPress={() => setBillForm({ subId: sub.id, month: monthKey(now.getFullYear(), now.getMonth()), paid: false, photos: [] })} />
      <Text style={s.section}>Faturalar</Text>
      {sorted.length === 0 && <Text style={s.sub}>Henüz fatura yok.</Text>}
      {sorted.map((b) => (
        <Pressable key={b.id} style={[s.card, s.row, { alignItems: 'center' }]} onPress={() => setBillForm(b)}>
          <View style={{ flex: 1 }}>
            <Text style={s.itemTitle}>{keyToLabel(b.month)}</Text>
            <Text style={s.sub}>{formatMoney(b.amount)}{b.photos?.length ? ` · 📎 ${b.photos.length}` : ''}</Text>
          </View>
          <Pressable onPress={() => togglePaid(b)}
            style={[s.badge, { backgroundColor: b.paid ? C.okSoft : C.warnSoft, paddingVertical: 8, paddingHorizontal: 12 }]}>
            <Text style={{ color: b.paid ? C.ok : C.warn, fontWeight: '700' }}>{b.paid ? '✓ Ödendi' : 'Ödenmedi'}</Text>
          </Pressable>
        </Pressable>
      ))}
      {billForm && <BillForm initial={billForm} onSave={saveBill} onClose={() => setBillForm(null)}
        onDelete={billForm.id ? () => removeBill(billForm) : null} />}
      {subForm && <SubForm initial={subForm} onSave={saveSub} onClose={closeSubForm}
        onDelete={subForm.id ? () => removeSub(subForm) : null} />}
    </View>
  );
}

function SubForm({ initial, onSave, onClose, onDelete }) {
  const [type, setType] = useState(initial.type || 'elektrik');
  const [provider, setProvider] = useState(initial.provider || '');
  const [no, setNo] = useState(initial.subscriberNo || '');
  const [hasDue, setHasDue] = useState(!!initial.dueDay);
  const [dueDay, setDueDay] = useState(initial.dueDay || 15);
  const [note, setNote] = useState(initial.note || '');
  const save = () => onSave({
    id: initial.id || newId(), type, provider: provider.trim(), subscriberNo: no.trim(),
    dueDay: hasDue ? dueDay : null, note: note.trim(),
  });
  return (
    <Sheet title={initial.id ? 'Aboneliği düzenle' : 'Yeni abonelik'} onClose={onClose}>
      <Text style={s.label}>Tür</Text>
      <Segment small value={type} onChange={setType}
        options={Object.entries(SUB_TYPES).map(([k, t]) => [k, `${t.icon} ${t.label}`])} />
      <Field label="Şirket / kurum (isteğe bağlı)" value={provider} onChangeText={setProvider} placeholder="ör. İGDAŞ, İSKİ, Türk Telekom" />
      <Field label="Abone / tesisat no (isteğe bağlı)" value={no} onChangeText={setNo} placeholder="ör. 1234567890" />
      <View style={[s.row, { alignItems: 'center', marginBottom: 10 }]}>
        <Text style={[s.itemTitle, { flex: 1 }]}>Son ödeme günü hatırlatması</Text>
        <Switch value={hasDue} onValueChange={setHasDue} trackColor={{ true: C.primary }} />
      </View>
      {hasDue && (
        <View style={[s.row, { alignItems: 'center', marginBottom: 12 }]}>
          <Text style={[s.sub, { flex: 1 }]}>Her ayın</Text>
          <NumberStepper value={dueDay} onChange={setDueDay} min={1} max={28} format={(v) => `${v}. günü`} />
        </View>
      )}
      <Field label="Not (isteğe bağlı)" value={note} onChangeText={setNote} placeholder="ör. Otomatik ödeme talimatı var" />
      <Btn title="Kaydet" onPress={save} />
      {onDelete && <DeleteLink onPress={onDelete} label="Aboneliği ve faturalarını sil" />}
    </Sheet>
  );
}

function BillForm({ initial, onSave, onClose, onDelete }) {
  const [y0, m0] = initial.month.split('-').map(Number);
  const [ym, setYm] = useState({ y: y0, m: m0 - 1 });
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount) : '');
  const [paid, setPaid] = useState(!!initial.paid);
  const [photos, setPhotos] = useState(initial.photos || []);
  const save = () => {
    const a = parseNumber(amount);
    if (!a) return Alert.alert('Eksik bilgi', 'Fatura tutarını yaz.');
    onSave({ id: initial.id || newId(), subId: initial.subId, month: monthKey(ym.y, ym.m), amount: a, paid, photos });
  };
  return (
    <Sheet title={initial.id ? 'Fatura' : 'Yeni fatura'} onClose={onClose}>
      <Text style={s.label}>Hangi ayın faturası?</Text>
      <MonthStepper value={ym} onChange={setYm} />
      <Field label="Tutar (₺)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      <View style={[s.row, { alignItems: 'center', marginBottom: 12 }]}>
        <Text style={[s.itemTitle, { flex: 1 }]}>Ödendi</Text>
        <Switch value={paid} onValueChange={setPaid} trackColor={{ true: C.primary }} />
      </View>
      <Text style={s.label}>Fatura fotoğrafı (isteğe bağlı)</Text>
      <PhotoGallery compact photos={photos} folder="fatura"
        onAdd={(u) => setPhotos((p) => [...p, ...u])} onDelete={(u) => setPhotos((p) => p.filter((x) => x !== u))} />
      <Btn title="Kaydet" onPress={save} style={{ marginTop: 14 }} />
      {onDelete && <DeleteLink onPress={onDelete} />}
    </Sheet>
  );
}
