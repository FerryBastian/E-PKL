import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { dbisAdapter } from '../src/modules/dbis/dbis.adapter.js';
import { fetchActivity, toActivity } from '../src/modules/dbis/dbis.client.js';

// Klien API DBIS untuk absensi (2026-11-13): fetch diganti stub, tidak ada panggilan jaringan.
const original = { ...env.dbis };
const peserta = { kodePeserta: 'PKL-2026-0001' };
const range = { from: '2026-11-02', to: '2026-11-07' };
const reply = (body, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

beforeEach(() => { Object.assign(env.dbis, { mode: 'api', baseUrl: 'https://dbis.test/api/', apiKey: 'kunci-uji' }); });
afterEach(() => { Object.assign(env.dbis, original); vi.unstubAllGlobals(); });

describe('klien absensi DBIS', () => {
  it('meminta absensi per kode peserta dengan API key dan memetakan jawabannya', async () => {
    const stub = vi.fn(() => reply({
      data: {
        attendance: [
          { tanggal: '2026-11-04', status: 'terlambat', jamMasuk: '08:20:00', jamPulang: '16:05', worktimeMenit: 420, lostTimeMenit: 20, lokasi: { id: 77, nama: ' Workshop Bener ' } },
          { tanggal: '2026-11-02', status: 'hadir', jamMasuk: '07:50', jamPulang: '16:01' },
          { tanggal: '2026-10-30', status: 'hadir', jamMasuk: '07:50', jamPulang: '16:01' },
          { tanggal: '2026-11-03', status: 'sakit' },
        ],
        leaves: [{ id: 7, jenis: 'sakit', mulai: '2026-11-03', selesai: '2026-11-03', alasan: 'Demam', status: 'disetujui' }],
      },
    }));
    vi.stubGlobal('fetch', stub);

    const activity = await dbisAdapter().getActivity(peserta, range);

    const [url, options] = stub.mock.calls[0];
    expect(url.toString()).toBe('https://dbis.test/api/pkl/attendance?kodePeserta=PKL-2026-0001&from=2026-11-02&to=2026-11-07');
    expect(options.headers['X-API-Key']).toBe('kunci-uji');
    expect(activity.attendance).toEqual([
      // Lokasi absen opsional (2026-11-20): dirapikan menjadi { id teks, nama }, atau null bila tidak dikirim.
      { tanggal: '2026-11-02', status: 'hadir', jamMasuk: '07:50', jamPulang: '16:01', worktimeMenit: 420, lostTimeMenit: 0, lokasi: null },
      { tanggal: '2026-11-03', status: 'sakit', jamMasuk: null, jamPulang: null, worktimeMenit: 420, lostTimeMenit: 0, lokasi: null },
      { tanggal: '2026-11-04', status: 'terlambat', jamMasuk: '08:20', jamPulang: '16:05', worktimeMenit: 420, lostTimeMenit: 20, lokasi: { id: '77', nama: 'Workshop Bener' } },
    ]);
    expect(activity.leaves).toEqual([{ id: '7', jenis: 'sakit', mulai: '2026-11-03', selesai: '2026-11-03', alasan: 'Demam', status: 'disetujui' }]);
    expect(activity.scores).toEqual({ evaluations: [] });
  });

  it('worktime hari Sabtu yang tidak dikirim DBIS memakai jadwal 5 jam', () => {
    const { attendance } = toActivity({ attendance: [{ tanggal: '2026-11-07', status: 'hadir' }] }, range);
    expect(attendance[0].worktimeMenit).toBe(300);
  });

  it('memetakan penilaian bila DBIS mengirimnya', () => {
    const { scores } = toActivity({ attendance: [], scores: { evaluations: [{ periode: 'Bulan ke-1', tanggal: '2026-11-30', aspek: [{ nama: 'Kedisiplinan', nilai: '88' }] }] } }, range);
    expect(scores.evaluations).toEqual([{ periode: 'Bulan ke-1', tanggal: '2026-11-30', aspek: [{ nama: 'Kedisiplinan', nilai: 88 }] }]);
  });

  it.each([
    ['status tidak dikenal', { attendance: [{ tanggal: '2026-11-02', status: 'bolos' }] }, /status "bolos" tidak dikenal/],
    ['tanggal bukan YYYY-MM-DD', { attendance: [{ tanggal: '02/11/2026', status: 'hadir' }] }, /tanggal harus YYYY-MM-DD/],
    ['jam bukan HH:MM', { attendance: [{ tanggal: '2026-11-02', status: 'hadir', jamMasuk: '8 pagi' }] }, /jamMasuk harus HH:MM/],
    ['lost time bukan bilangan bulat', { attendance: [{ tanggal: '2026-11-02', status: 'hadir', lostTimeMenit: -5 }] }, /lostTimeMenit/],
    ['attendance bukan daftar', { attendance: 'kosong' }, /attendance harus berupa daftar/],
  ])('menolak jawaban dengan %s', async (_, data, pattern) => {
    vi.stubGlobal('fetch', () => reply({ data }));
    await expect(fetchActivity(peserta, range)).rejects.toThrow(pattern);
  });

  it('menyampaikan galat HTTP DBIS dengan alasannya', async () => {
    vi.stubGlobal('fetch', () => reply({ message: 'Peserta tidak ditemukan.' }, 404));
    await expect(fetchActivity(peserta, range)).rejects.toThrow('DBIS 404: Peserta tidak ditemukan.');
  });

  it('menolak jawaban tanpa isi data', async () => {
    vi.stubGlobal('fetch', () => reply({ ok: true }));
    await expect(fetchActivity(peserta, range)).rejects.toThrow('isi "data" tidak ada');
  });

  it('melaporkan DBIS yang tidak bisa dihubungi', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } })));
    await expect(fetchActivity(peserta, range)).rejects.toThrow('DBIS tidak bisa dihubungi (ECONNREFUSED)');
  });

  it('gagal jelas bila base URL atau API key belum diisi', async () => {
    env.dbis.apiKey = undefined;
    vi.stubGlobal('fetch', vi.fn());
    await expect(fetchActivity(peserta, range)).rejects.toThrow('DBIS_BASE_URL dan DBIS_API_KEY harus diisi');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('membatasi permintaan bersamaan ke DBIS', async () => {
    let active = 0;
    let peak = 0;
    vi.stubGlobal('fetch', async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active -= 1;
      return new Response(JSON.stringify({ data: { attendance: [] } }), { status: 200 });
    });
    await Promise.all(Array.from({ length: 20 }, () => fetchActivity(peserta, range)));
    expect(peak).toBe(5);
  });
});
