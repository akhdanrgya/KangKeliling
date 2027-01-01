import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Choice, ErrorText, Field, FormScreen, Loading, Notice, Txt } from '@/components/ui';
import { api, messageOf } from '@/lib/api';
import { rupiah } from '@/lib/format';
import type { VendorDetail } from '@/lib/types';
import { useSession } from '@/state/session';

export default function ProductForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user } = useSession();
  const [form, setForm] = useState({ name: '', description: '', price: '', available: true });
  const [loading, setLoading] = useState(!!id);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);
  const [confirming, setConfirming] = useState(false);
  const set = (patch: Partial<typeof form>) => setForm((old) => ({ ...old, ...patch }));

  useEffect(() => {
    if (!id) return;
    api<VendorDetail>('GET', `/vendors/${user?.vendorId}`)
      .then(({ products }) => {
        const product = products.find((p) => p.id === id);
        if (product)
          setForm({
            name: product.name,
            description: product.description,
            price: String(product.price),
            available: product.available,
          });
        else setLoadError('Menu ini sudah dihapus.');
      })
      .catch((e) => setLoadError(messageOf(e)))
      .finally(() => setLoading(false));
  }, [id, user?.vendorId]);

  if (loading) return <Loading />;
  if (loadError) return <Notice title="Menu belum bisa dibuka" text={loadError} />;

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/jualan'));
  const run = async (kind: 'save' | 'delete', work: () => Promise<unknown>) => {
    setBusy(kind);
    setError(null);
    try {
      await work();
      leave();
    } catch (e) {
      setError(messageOf(e));
      setBusy(null);
    }
  };
  const save = () => {
    const price = Number(form.price);
    if (!form.name.trim()) return setError('Tulis nama menunya dulu.');
    if (!form.price) return setError('Tulis harganya dulu.');
    if (price > 10_000_000) return setError('Harga paling tinggi Rp10.000.000.');
    run('save', () => api(id ? 'PUT' : 'POST', id ? `/me/products/${id}` : '/me/products', { ...form, price }));
  };

  return (
    <FormScreen>
      <Txt as="title" accessibilityRole="header">
        {id ? 'Ubah menu' : 'Tambah menu'}
      </Txt>
      <Field label="Nama menu" value={form.name} onChangeText={(name) => set({ name })} maxLength={60} />
      <Field
        label="Harga"
        value={form.price}
        onChangeText={(text) => set({ price: text.replace(/\D/g, '').replace(/^0+(?=\d)/, '') })}
        keyboardType="number-pad"
        placeholder="15000"
        hint={form.price ? rupiah(Number(form.price)) : undefined}
      />
      <Field
        label="Keterangan (opsional)"
        value={form.description}
        onChangeText={(description) => set({ description })}
        maxLength={200}
      />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Choice label="Tersedia" selected={form.available} onPress={() => set({ available: true })} />
        <Choice label="Habis" selected={!form.available} onPress={() => set({ available: false })} />
      </View>
      <ErrorText>{error}</ErrorText>
      <Button label={id ? 'Simpan perubahan' : 'Tambah menu'} onPress={save} busy={busy === 'save'} />
      {id ? (
        <Button
          kind="danger"
          label={confirming ? 'Ya, hapus menu ini' : 'Hapus menu'}
          busy={busy === 'delete'}
          onPress={() => (confirming ? run('delete', () => api('DELETE', `/me/products/${id}`)) : setConfirming(true))}
        />
      ) : null}
    </FormScreen>
  );
}
