import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Choice, ErrorText, Field, FormScreen, Loading, Notice, Txt } from '@/components/ui';
import { api, messageOf } from '@/lib/api';
import { CATEGORIES, categoryOf } from '@/lib/categories';
import { color } from '@/lib/theme';
import type { User, VendorDetail } from '@/lib/types';
import { useSession } from '@/state/session';

export default function StallForm() {
  const { user, setUser } = useSession();
  const editing = !!user?.vendorId;
  const [form, setForm] = useState({ name: '', category: '', description: '', phone: '' });
  const [loading, setLoading] = useState(editing);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((old) => ({ ...old, ...patch }));

  // Hanya isi awal; setelah menyimpan, layar ini ditutup.
  useEffect(() => {
    if (!user?.vendorId) return;
    api<VendorDetail>('GET', `/vendors/${user.vendorId}`)
      .then(({ name, category, description, phone }) => setForm({ name, category, description, phone }))
      .catch((e) => setLoadError(messageOf(e)))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <Loading />;
  if (loadError) return <Notice title="Data lapak belum bisa dimuat" text={loadError} />;

  const submit = async () => {
    const phone = form.phone.replace(/[\s-]/g, '');
    if (!form.name.trim()) return setError('Tulis nama lapakmu dulu.');
    if (!form.category) return setError('Pilih jenis jualanmu dulu.');
    if (phone && !/^\+?\d{8,15}$/.test(phone)) return setError('Nomor WhatsApp belum benar. Contoh: 081234567890.');
    setBusy(true);
    setError(null);
    try {
      setUser(await api<User>('PUT', '/me/vendor', { ...form, phone }));
      if (editing && router.canGoBack()) router.back();
      else router.dismissTo('/jualan');
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormScreen>
      <Txt as="title" accessibilityRole="header">
        {editing ? 'Ubah lapak' : 'Buka lapak'}
      </Txt>
      <Field
        label="Nama lapak"
        value={form.name}
        onChangeText={(name) => set({ name })}
        placeholder="Bakso Pak Min"
        maxLength={60}
      />
      <View style={{ gap: 8 }}>
        <Txt as="bold">Jualan apa?</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {CATEGORIES.map((c) => (
            <Choice key={c.id} label={c.label} selected={form.category === c.id} onPress={() => set({ category: c.id })} />
          ))}
        </View>
        {form.category ? (
          <Txt as="small">
            Di peta kamu tampil dengan bunyi{' '}
            <Txt as="bold" style={{ fontSize: 13, color: color.navy }}>
              {categoryOf(form.category).sound}
            </Txt>
            .
          </Txt>
        ) : null}
      </View>
      <Field
        label="Tentang jualanmu (opsional)"
        value={form.description}
        onChangeText={(description) => set({ description })}
        multiline
        maxLength={300}
      />
      <Field
        label="Nomor WhatsApp (opsional)"
        value={form.phone}
        onChangeText={(phone) => set({ phone })}
        keyboardType="phone-pad"
        autoComplete="tel"
        hint="Semua orang yang membuka lapakmu bisa melihat nomor ini."
      />
      <ErrorText>{error}</ErrorText>
      <Button label={editing ? 'Simpan perubahan' : 'Buka lapak'} onPress={submit} busy={busy} />
    </FormScreen>
  );
}
