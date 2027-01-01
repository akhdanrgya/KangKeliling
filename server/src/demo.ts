// Pedagang contoh untuk pengembangan lokal. Akunnya memakai domain .test dan
// kata sandi acak, jadi tidak bisa dipakai masuk.
import { randomBytes } from 'node:crypto';
import { hashPassword } from './auth.ts';
import { pool } from './db.ts';
import { setPosition } from './live.ts';

type Menu = [name: string, price: number, description?: string];
// Posisi awal dalam meter dari titik tengah: [timur, utara].
type Demo = { name: string; category: string; about: string; at: [number, number]; menu: Menu[] };

const DEMO: Demo[] = [
  { name: 'Bakso Pak Min', category: 'bakso', about: 'Bakso urat kuah kaldu sapi, keliling dari sore.', at: [60, 80],
    menu: [['Bakso urat', 15000, 'Isi 5, mie atau bihun'], ['Bakso telur', 17000], ['Mie ayam bakso', 18000], ['Es teh', 4000]] },
  { name: 'Siomay Kang Ujang', category: 'siomay', about: 'Siomay ikan tenggiri, bumbu kacang kental.', at: [-90, 130],
    menu: [['Siomay campur', 12000, 'Siomay, tahu, kol, telur'], ['Siomay isi 10', 20000], ['Batagor', 12000]] },
  { name: 'Sate Madura Cak Dul', category: 'sate', about: 'Sate ayam dan kambing, dibakar di tempat.', at: [150, -40],
    menu: [['Sate ayam 10 tusuk', 20000], ['Sate kambing 10 tusuk', 35000], ['Lontong', 4000]] },
  { name: 'Nasgor Tek-Tek Mas Yanto', category: 'nasgor', about: 'Nasi goreng gerobak, pedasnya bisa diatur.', at: [20, -150],
    menu: [['Nasi goreng', 15000], ['Nasi goreng gila', 20000, 'Sosis, bakso, ayam, telur'], ['Mie tek-tek', 15000], ['Kwetiau', 16000]] },
  { name: 'Es Krim Keliling Bu Ratna', category: 'eskrim', about: 'Es krim cup dan cone.', at: [-60, -70],
    menu: [['Cone cokelat', 6000], ['Cup stroberi', 8000]] },
  { name: 'Kopi Starling Bang Jali', category: 'kopi', about: 'Kopi sepeda keliling, siap antar ke pos ronda.', at: [210, 120],
    menu: [['Kopi hitam', 4000], ['Kopi susu', 5000], ['Susu jahe', 6000]] },
  { name: 'Sayur Mpok Ida', category: 'sayur', about: 'Sayur segar dari Pasar Induk, lewat tiap pagi.', at: [-720, 510],
    menu: [['Kangkung seikat', 3000], ['Sayur sop paket', 10000], ['Tempe papan', 6000], ['Cabai rawit 1 ons', 8000]] },
  { name: 'Roti Keliling Mas Agus', category: 'roti', about: 'Roti hangat, datang dua kali sehari.', at: [-560, 620],
    menu: [['Roti cokelat', 5000], ['Roti sobek', 14000], ['Roti tawar', 16000]] },
  { name: 'Jamu Gendong Mbak Sri', category: 'jamu', about: 'Racikan sendiri, tanpa pemanis buatan.', at: [-640, 380],
    menu: [['Beras kencur', 5000], ['Kunyit asam', 5000], ['Temulawak', 6000]] },
  { name: 'Kue Putu Pak Karso', category: 'putu', about: 'Putu bambu gula merah, dikukus saat dipesan.', at: [780, -600],
    menu: [['Kue putu isi 5', 10000], ['Klepon isi 5', 8000]] },
  { name: 'Tahu Bulat Mang Dadan', category: 'tahu', about: 'Digoreng dadakan di mobil bak.', at: [690, -470],
    menu: [['Tahu bulat isi 10', 5000], ['Sotong', 5000]] },
  { name: 'Bakso Malang Cak Ri', category: 'bakso', about: 'Bakso Malang komplet dengan gorengan.', at: [1150, 700],
    menu: [['Bakso Malang komplet', 18000], ['Pangsit goreng', 3000]] },
];

const [LAT, LNG] = (process.env.DEMO_CENTER ?? '-6.2300,106.8530').split(',').map(Number);
const METERS_PER_DEGREE = 111_320;

async function seed() {
  for (const [index, demo] of DEMO.entries()) {
    const user = await pool.query(
      'INSERT INTO users (email, password_hash, name) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING id',
      [`demo${index + 1}@kangkeliling.test`, await hashPassword(randomBytes(24).toString('hex')), demo.name],
    );
    if (!user.rows[0]) continue; // Sudah pernah diisi.
    const vendor = await pool.query(
      'INSERT INTO vendors (user_id, name, category, description) VALUES ($1, $2, $3, $4) RETURNING id',
      [user.rows[0].id, demo.name, demo.category, demo.about],
    );
    for (const [name, price, description = ''] of demo.menu)
      await pool.query(
        'INSERT INTO products (vendor_id, name, price, description, created_at) VALUES ($1, $2, $3, $4, clock_timestamp())',
        [vendor.rows[0].id, name, price, description],
      );
  }
}

export async function startDemo() {
  await seed();
  const { rows } = await pool.query(
    `SELECT v.id, u.email FROM vendors v JOIN users u ON u.id = v.user_id WHERE u.email ~ '^demo[0-9]+@kangkeliling\\.test$'`,
  );
  const walkers = rows.flatMap((row) => {
    const demo = DEMO[Number(row.email.match(/\d+/)[0]) - 1];
    return demo ? [{ id: row.id as string, at: demo.at }] : [];
  });
  const started = Date.now();
  const step = () => {
    const minutes = (Date.now() - started) / 60_000;
    walkers.forEach(({ id, at: [x, y] }, i) => {
      // Tiap pedagang muter pelan di lingkaran 45 m, kira-kira kecepatan dorong gerobak.
      const angle = (minutes * 2 * Math.PI) / 8 + i;
      const north = y + 45 * Math.sin(angle);
      const east = x + 45 * Math.cos(angle);
      setPosition(
        id,
        LAT + north / METERS_PER_DEGREE,
        LNG + east / (METERS_PER_DEGREE * Math.cos((LAT * Math.PI) / 180)),
      );
    });
  };
  step();
  setInterval(step, 4_000);
}
