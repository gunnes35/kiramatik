// Ortak görünüm parçaları: renkler, stiller, form alanları, butonlar, fotoğraf galerisi.
import { useState } from 'react';
import { Alert, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { formatDate, AYLAR, addMonthsYM } from './logic';
import { pickPhotos, deletePhotoFile } from './photos';

export const C = {
  bg: '#F5FAFA', card: '#FFFFFF', text: '#16302E', sub: '#5E7472', line: '#DDEBEA',
  primary: '#0B6E69', soft: '#E3F3F2', ok: '#1E8E3E', okSoft: '#E8F5EC', warn: '#E8860C', warnSoft: '#FFF3E0',
  danger: '#B3261E', dangerSoft: '#FCE8E6',
};

export function Field({ label, ...props }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput style={s.input} placeholderTextColor="#9DB3B1" {...props} />
    </View>
  );
}

export function DateField({ label, value, onChange }) {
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

export function Segment({ value, onChange, options, small }) {
  return (
    <View style={[s.row, { marginBottom: 12, gap: 8, flexWrap: small ? 'wrap' : 'nowrap' }]}>
      {options.map(([k, label]) => (
        <Pressable key={k} onPress={() => onChange(k)}
          style={[small ? s.chip : s.seg, value === k && s.segOn]}>
          <Text style={[{ fontWeight: '600', color: C.text }, value === k && { color: '#fff' }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// ‹ Aralık 2026 › şeklinde ay seçici
export function MonthStepper({ value, onChange }) {
  return (
    <View style={[s.row, { alignItems: 'center', marginBottom: 12 }]}>
      <Pressable style={s.arrow} onPress={() => onChange(addMonthsYM(value.y, value.m, -1))}><Text style={s.arrowT}>‹</Text></Pressable>
      <Text style={[s.itemTitle, { flex: 1, textAlign: 'center' }]}>{AYLAR[value.m]} {value.y}</Text>
      <Pressable style={s.arrow} onPress={() => onChange(addMonthsYM(value.y, value.m, 1))}><Text style={s.arrowT}>›</Text></Pressable>
    </View>
  );
}

// Sayı seçici: ‹ 5 › (ör. ayın günü, saat)
export function NumberStepper({ value, onChange, min, max, format = (v) => String(v) }) {
  const step = (d) => {
    let v = value + d;
    if (v < min) v = max;
    if (v > max) v = min;
    onChange(v);
  };
  return (
    <View style={[s.row, { alignItems: 'center' }]}>
      <Pressable style={s.arrow} onPress={() => step(-1)}><Text style={s.arrowT}>‹</Text></Pressable>
      <Text style={[s.itemTitle, { minWidth: 70, textAlign: 'center' }]}>{format(value)}</Text>
      <Pressable style={s.arrow} onPress={() => step(1)}><Text style={s.arrowT}>›</Text></Pressable>
    </View>
  );
}

export function Row({ label, value }) {
  return (
    <View style={[s.row, { justifyContent: 'space-between', paddingVertical: 5 }]}>
      <Text style={s.sub}>{label}</Text>
      <Text style={{ fontWeight: '700', color: C.text }}>{value}</Text>
    </View>
  );
}

export function InfoRow({ icon, title, text }) {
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

export function Btn({ title, onPress, style }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.btn, pressed && { opacity: 0.85 }, style]}>
      <Text style={s.btnText}>{title}</Text>
    </Pressable>
  );
}

// Alttan açılan form penceresi
export function Sheet({ title, onClose, children }) {
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <View style={[s.row, { justifyContent: 'space-between', marginBottom: 8 }]}>
            <Text style={s.h2}>{title}</Text>
            <Pressable onPress={onClose}><Text style={{ fontSize: 22, color: C.sub }}>✕</Text></Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function DeleteLink({ onPress, label = 'Sil' }) {
  return (
    <Pressable onPress={() => Alert.alert('Silinsin mi?', 'Bu kayıt telefondan silinecek.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress },
    ])} style={{ padding: 14, alignItems: 'center' }}>
      <Text style={{ color: C.danger, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

// Fotoğraf galerisi: küçük resimler, çek / galeriden seç, tam ekran görüntüle ve sil
export function PhotoGallery({ photos, onAdd, onDelete, folder, emptyText, compact }) {
  const [view, setView] = useState(null);
  const add = async (src) => {
    const uris = await pickPhotos(src, folder);
    if (uris.length) onAdd(uris);
  };
  return (
    <View>
      {photos.length === 0 ? (
        emptyText ? <Text style={[s.sub, { marginBottom: 10 }]}>{emptyText}</Text> : null
      ) : (
        <View style={[s.row, { flexWrap: 'wrap', gap: 8, marginBottom: 10 }]}>
          {photos.map((u, i) => (
            <Pressable key={u} onPress={() => setView(u)}>
              <Image source={{ uri: u }} style={compact ? s.thumbSmall : s.thumb} />
              <Text style={s.thumbNo}>{i + 1}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <View style={[s.row, { gap: 8 }]}>
        <Btn title="📸 Çek" onPress={() => add('camera')} style={{ flex: 1, marginTop: 0 }} />
        <Btn title="🖼️ Galeriden" onPress={() => add('library')} style={{ flex: 1, marginTop: 0, backgroundColor: C.text }} />
      </View>
      {view && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setView(null)}>
          <View style={{ flex: 1, backgroundColor: '#000' }}>
            <Image source={{ uri: view }} style={{ flex: 1 }} resizeMode="contain" />
            <View style={[s.row, { padding: 16, gap: 8 }]}>
              <Btn title="Kapat" onPress={() => setView(null)} style={{ flex: 1, backgroundColor: '#333' }} />
              <Btn title="🗑️ Sil" style={{ flex: 1, backgroundColor: C.danger }} onPress={() =>
                Alert.alert('Fotoğrafı sil', 'Bu fotoğraf telefondan silinsin mi?', [
                  { text: 'Vazgeç', style: 'cancel' },
                  { text: 'Sil', style: 'destructive', onPress: () => { deletePhotoFile(view); onDelete(view); setView(null); } },
                ])} />
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

export const s = StyleSheet.create({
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
  chip: { paddingVertical: 9, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1, borderColor: C.line, backgroundColor: '#FBFEFE' },
  segOn: { backgroundColor: C.primary, borderColor: C.primary },
  note: { padding: 10, borderRadius: 10, marginBottom: 10, fontWeight: '600' },
  verdict: { padding: 12, borderRadius: 12, marginTop: 12 },
  link: { color: C.primary, fontWeight: '700' },
  btn: { backgroundColor: C.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 6 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  tabbar: { flexDirection: 'row', backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  tabText: { fontSize: 11, color: C.sub, marginTop: 2 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, maxHeight: '92%' },
  thumb: { width: 92, height: 120, borderRadius: 8, backgroundColor: C.line },
  thumbSmall: { width: 64, height: 80, borderRadius: 8, backgroundColor: C.line },
  thumbNo: { position: 'absolute', top: 4, left: 4, backgroundColor: 'rgba(0,0,0,0.55)', color: '#fff', fontSize: 11, paddingHorizontal: 6, borderRadius: 6, overflow: 'hidden' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: 'hidden', fontSize: 12, fontWeight: '700' },
});
