export const rupiah = (value: number) => `Rp${String(value).replace(/\B(?=(\d{3})+$)/g, '.')}`;

export const meters = (value: number) =>
  value < 995 ? `${Math.max(10, Math.round(value / 10) * 10)} m` : `${(value / 1000).toFixed(1).replace('.', ',')} km`;

export function duration(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} menit`;
  return `${Math.floor(minutes / 60)} jam${minutes % 60 ? ` ${minutes % 60} menit` : ''}`;
}

/** "0812…" jadi "62812…" untuk tautan WhatsApp. */
export const waNumber = (phone: string) => phone.replace(/\D/g, '').replace(/^0/, '62');
