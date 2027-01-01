// Abang keliling dikenali dari bunyinya sebelum kelihatan gerobaknya,
// jadi bunyi itulah yang jadi penanda di peta dan katalog.
export const CATEGORIES = [
  { id: 'bakso', label: 'Bakso', sound: 'ting ting ting' },
  { id: 'nasgor', label: 'Nasi goreng & mie', sound: 'tek tek tek' },
  { id: 'sate', label: 'Sate', sound: 'teee satee' },
  { id: 'siomay', label: 'Siomay & batagor', sound: 'may siomaaay' },
  { id: 'sayur', label: 'Sayur', sound: 'yuuur sayuuur' },
  { id: 'roti', label: 'Roti', sound: 'tiii rotiii' },
  { id: 'putu', label: 'Kue putu', sound: 'tuuuuut' },
  { id: 'eskrim', label: 'Es krim', sound: 'nonong nonong' },
  { id: 'jamu', label: 'Jamu', sound: 'mu jamuuu' },
  { id: 'kopi', label: 'Kopi & minuman', sound: 'kring kring' },
  { id: 'tahu', label: 'Tahu & gorengan', sound: 'tahu bulaaat' },
  { id: 'lainnya', label: 'Lainnya', sound: 'permisiii' },
];

export const categoryOf = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
