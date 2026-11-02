import { env } from '../../config/env.js';
import { AppError } from '../../utils/app-error.js';

// Pencarian data sekolah dan kampus untuk form identitas instansi. Dipanggil lewat backend supaya API key tidak
// sampai ke browser. Sumber:
// - API Indonesia (berbayar per permintaan, sekolah dan kampus) bila APIINDONESIA_API_KEY diisi;
// - API komunitas api-sekolah-indonesia (gratis, tidak resmi, sekolah saja) sebagai cadangan.
// Hasil disimpan sementara di memori supaya ketikan yang sama tidak menghabiskan kredit.
const APIINDONESIA = 'https://use.apiindonesia.id/api/v1';
const COMMUNITY = 'https://api-sekolah-indonesia.vercel.app';
const TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 500;

const cache = new Map();
function cached(key, load) {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = load().then((result) => {
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(key, { value: Promise.resolve(result), expires: Date.now() + CACHE_TTL_MS });
    return result;
  });
  // Permintaan yang gagal tidak disimpan supaya bisa dicoba lagi.
  value.catch(() => cache.delete(key));
  cache.set(key, { value, expires: Date.now() + CACHE_TTL_MS });
  return value;
}
export const clearLookupCache = () => cache.clear();

const unavailable = () => new AppError('Pencarian data sekolah sedang tidak tersedia. Isi identitas instansi secara manual.', 503, 'LOOKUP_UNAVAILABLE');

async function getJson(url, headers = {}) {
  let response;
  // Sambungan ke sumber data sesekali putus (timeout koneksi); dicoba ulang sekali sebelum menyerah.
  for (let attempt = 1; !response; attempt += 1) {
    try {
      response = await fetch(url, { headers: { Accept: 'application/json', ...headers }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch {
      if (attempt === 2) throw unavailable();
    }
  }
  if (response.status === 404) return null;
  if (!response.ok) throw unavailable();
  return response.json();
}

const apiIndonesia = (path) => getJson(`${APIINDONESIA}${path}`, { 'x-api-key': env.institutionLookup.apiIndonesiaKey });

// Nama wilayah dari sumber datang dalam berbagai bentuk ("Prov. Jawa Tengah", "KOTA BANDUNG"); disimpan apa adanya
// tanpa awalan "Prov." supaya rapi di surat dan daftar.
const clean = (value) => (typeof value === 'string' ? value.trim().replace(/^Prov\.\s*/i, '') || null : null);

const schoolType = (jenis) => ({ SMK: 'smk', SMA: 'sma', MA: 'sma', MAK: 'smk' })[String(jenis ?? '').toUpperCase().trim()] ?? 'lainnya';
const campusType = (jenis) => ({ universitas: 'universitas', politeknik: 'politeknik' })[String(jenis ?? '').toLowerCase().trim()] ?? 'lainnya';

// Bentuk seragam untuk frontend. `complete` false berarti alamat dan wilayah perlu diambil lewat detail().
const fromApiIndonesiaSchool = (row, complete = false) => ({
  kind: 'sekolah', id: row.npsn, npsn: row.npsn, kampusId: null, name: row.name, jenis: row.jenis ?? null, type: schoolType(row.jenis),
  status: row.status ?? null, address: row.address ?? null, city: clean(row.regency_name), province: clean(row.province_name), complete,
});
const fromApiIndonesiaCampus = (row) => ({
  kind: 'kampus', id: row.id, npsn: null, kampusId: row.id, name: row.name, shortName: row.short_name ?? null, jenis: row.jenis ?? null, type: campusType(row.jenis),
  status: row.kelompok ?? null, address: row.address ?? null, city: clean(row.regency_name), province: clean(row.province_name), complete: true,
});
const fromCommunitySchool = (row) => ({
  kind: 'sekolah', id: String(row.npsn).trim(), npsn: String(row.npsn).trim(), kampusId: null, name: row.sekolah?.trim(), jenis: row.bentuk ?? null,
  type: schoolType(row.bentuk), status: { N: 'Negeri', S: 'Swasta' }[row.status] ?? null, address: row.alamat_jalan?.trim() || null,
  city: clean(row.kabupaten_kota), province: clean(row.propinsi), complete: true,
});

export const lookupSources = () => ({
  sekolah: env.institutionLookup.apiIndonesiaKey ? 'apiindonesia' : env.institutionLookup.freeSchoolLookup ? 'komunitas' : null,
  kampus: env.institutionLookup.apiIndonesiaKey ? 'apiindonesia' : null,
});

// Data sumber menyingkat sekolah negeri ("SMKN 1 SALATIGA"), sedangkan pengguna sering mengetik "SMK Negeri 1".
const abbreviate = (q) => q.replace(/\b(smk|sma|smp|sd|man|mts)\s+negeri\b/gi, (_, jenjang) => `${jenjang}N`);

async function searchOnce(source, kind, q) {
  return cached(`${source}:${kind}:${q.toLowerCase()}`, async () => {
    const query = encodeURIComponent(q);
    if (source === 'apiindonesia' && kind === 'sekolah') {
      // /sekolah/search hanya mencari nama; NPSN (8 angka) dicari lewat daftar sekolah yang menerima NPSN persis.
      const path = /^\d{8}$/.test(q) ? `/sekolah?q=${query}&per_page=20` : `/sekolah/search?q=${query}`;
      return ((await apiIndonesia(path))?.data ?? []).map((row) => fromApiIndonesiaSchool(row));
    }
    // /kampus/search mengembalikan sampai 50 kandidat (nama atau singkatan); cukup untuk saran nama.
    if (source === 'apiindonesia') return ((await apiIndonesia(`/kampus/search?q=${query}`))?.data ?? []).map(fromApiIndonesiaCampus);
    return ((await getJson(`${COMMUNITY}/sekolah/s?sekolah=${query}&perPage=20`))?.dataSekolah ?? []).map(fromCommunitySchool);
  });
}

// Sumber mengurutkan hasil secara alfabetis, sehingga untuk ketikan pendek nama yang dicari bisa tenggelam. Urutan
// relevansi: nama diawali ketikan, ada kata yang diawali ketikan, singkatan cocok, lalu sisanya (urutan asli dipertahankan).
function rank(items, q) {
  const needle = q.toLowerCase();
  const score = (item) => {
    const name = (item.name ?? '').toLowerCase();
    if (name.startsWith(needle)) return 0;
    if (name.split(/[\s().,-]+/).some((word) => word.startsWith(needle))) return 1;
    if ((item.shortName ?? '').toLowerCase().startsWith(needle)) return 2;
    return 3;
  };
  return items.map((item, i) => ({ item, i, s: score(item) })).sort((a, b) => a.s - b.s || a.i - b.i).map((x) => x.item);
}

// Hasil: { source, items }. Tanpa sumber untuk jenis itu, items kosong dan frontend menampilkan isian manual.
export async function search(kind, rawQuery) {
  const q = rawQuery.trim().replace(/\s+/g, ' ');
  const source = lookupSources()[kind];
  if (!source) return { source: null, items: [] };
  const short = kind === 'sekolah' ? abbreviate(q) : q;
  let items = await searchOnce(source, kind, short);
  // Ketikan asli dicoba bila bentuk singkatnya tidak menemukan apa pun (sebagian data menulis "SMK NEGERI").
  if (!items.length && short !== q) items = await searchOnce(source, kind, q);
  return { source, items: rank(items, q).slice(0, 20) };
}

// Detail satu sekolah dari API Indonesia (pencarian tidak memuat alamat dan nama wilayah).
export async function detail(kind, id) {
  const source = lookupSources()[kind];
  if (source !== 'apiindonesia') return null;
  return cached(`${source}:${kind}:detail:${id}`, async () => {
    const row = (await apiIndonesia(`/${kind === 'sekolah' ? 'sekolah' : 'kampus'}/${encodeURIComponent(id)}`))?.data;
    if (!row) return null;
    return kind === 'sekolah' ? fromApiIndonesiaSchool(row, true) : fromApiIndonesiaCampus(row);
  });
}
