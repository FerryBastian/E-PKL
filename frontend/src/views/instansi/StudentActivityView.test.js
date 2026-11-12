import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { getParticipantActivity } from '../../api/attendance';
import { getStudentActivity } from '../../api/my';
import { useFilePreviewStore } from '../../stores/file-preview';
import StudentActivityView from './StudentActivityView.vue';

const route = reactive({ name: 'monitoring-siswa-detail', params: { id: '7' }, query: {} });
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../../api/attendance');
vi.mock('../../api/my');

const activity = {
  available: true,
  bulan: '2026-10',
  months: ['2026-09', '2026-10'],
  fetchedAt: '2026-11-05T01:00:00.000Z',
  student: {
    id: 7, nama: 'Nabila', kodePeserta: 'PKL-2026-0007', status: 'aktif', tanggalMasuk: '2026-09-01', tanggalSelesai: '2026-12-01',
    division: { name: 'Produksi' }, workshop: null, major: { name: 'Mesin' }, school: { name: 'SMK Contoh' },
  },
  summary: { persentaseKehadiran: 90, hadir: 2, hariKerja: 3, terlambat: 1, pulangAwal: 0, izin: 0, sakit: 0, kegiatanSekolah: 0, cuti: 0, alfa: 0, totalMenit: 100, worktimeMenit: 120, lostTimeMenit: 20 },
  attendance: [
    { tanggal: '2026-10-13', status: 'hadir', jamMasuk: '07:46', jamPulang: '16:19', lostTimeMenit: 0 },
    { tanggal: '2026-10-14', status: 'terlambat', jamMasuk: '08:25', jamPulang: '16:10', lostTimeMenit: 85 },
    { tanggal: '2026-10-15', status: 'izin', jamMasuk: null, jamPulang: null, lostTimeMenit: 420 },
  ],
  leaves: [],
  scores: { evaluations: [] },
  nilaiAkhir: null,
  progress: { hariKe: 30, totalHari: 90 },
};
const open = async () => {
  setActivePinia(createPinia());
  const wrapper = mount(StudentActivityView, { global: { stubs: { RouterLink: true } } });
  await flushPromises();
  return wrapper;
};
const day = (wrapper, n) => wrapper.findAll('table button').find((b) => b.find('[aria-hidden="true"] span').text() === String(n));
const card = (wrapper) => wrapper.find('section[aria-labelledby="judul-absensi"]');
const tile = (wrapper, label) => wrapper.findAll('section[aria-labelledby="judul-rekap"] button').find((b) => b.text().startsWith(label));

beforeEach(() => {
  vi.clearAllMocks();
  route.name = 'monitoring-siswa-detail';
  route.params = { id: '7' };
  route.query = {};
  getStudentActivity.mockResolvedValue(activity);
  getParticipantActivity.mockResolvedValue(activity);
});

describe('absensi harian lewat kalender', () => {
  it('sebelum tanggal ditekan, tidak ada rincian hari yang tampil', async () => {
    const text = card(await open()).text();
    expect(text).toContain('Tekan tanggal di kalender');
    expect(text).not.toContain('07.46');
    expect(text).not.toContain('08.25');
  });

  it('menekan tanggal menampilkan rincian hari itu saja', async () => {
    const wrapper = await open();
    await day(wrapper, 14).trigger('click');
    const text = card(wrapper).text();
    expect(text).toContain('14 Oktober');
    expect(text).toContain('Terlambat');
    expect(text).toContain('08.25');
    expect(text).toContain('16.10');
    expect(text).toContain('1 jam 25 menit');
    expect(text).not.toContain('07.46');
    expect(text).not.toContain('Tekan tanggal di kalender');
  });

  it('tanggal terpilih ditandai dan tanggal lain tidak', async () => {
    const wrapper = await open();
    await day(wrapper, 14).trigger('click');
    expect(day(wrapper, 14).attributes('aria-pressed')).toBe('true');
    expect(day(wrapper, 13).attributes('aria-pressed')).toBe('false');
  });

  it('menekan tanggal yang sama menutup rinciannya', async () => {
    const wrapper = await open();
    await day(wrapper, 14).trigger('click');
    await day(wrapper, 14).trigger('click');
    expect(card(wrapper).text()).toContain('Tekan tanggal di kalender');
  });

  it('tanggal tanpa catatan menjelaskan sebabnya', async () => {
    const wrapper = await open();
    await day(wrapper, 18).trigger('click');
    expect(card(wrapper).text()).toContain('18 Oktober');
    expect(card(wrapper).text()).toContain('Libur');
  });

  it('pilihan dilepas saat pindah bulan atau pindah siswa', async () => {
    const wrapper = await open();
    await day(wrapper, 14).trigger('click');
    route.query = { bulan: '2026-09' };
    await flushPromises();
    expect(card(wrapper).text()).toContain('Tekan tanggal di kalender');

    await day(wrapper, 14).trigger('click');
    route.params = { id: '8' };
    await flushPromises();
    expect(card(wrapper).text()).toContain('Tekan tanggal di kalender');
  });

  it('rincian dibawa ke layar saat tanggal ditekan, karena kartunya bisa berada di bawah batas layar', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const wrapper = await open();
    await day(wrapper, 14).trigger('click');
    await flushPromises();
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll.mock.contexts[0]).toBe(card(wrapper).element);

    await day(wrapper, 14).trigger('click');
    await flushPromises();
    expect(scroll).toHaveBeenCalledTimes(1);
    delete Element.prototype.scrollIntoView;
  });

  it('akun staf memakai cara yang sama', async () => {
    route.name = 'absensi-detail';
    const wrapper = await open();
    expect(getParticipantActivity).toHaveBeenCalled();
    expect(card(wrapper).text()).toContain('Tekan tanggal di kalender');
  });
});

describe('kartu rekap bisa ditekan', () => {
  it('keenam kartu berupa tombol yang belum terpilih', async () => {
    const buttons = (await open()).findAll('section[aria-labelledby="judul-rekap"] button');
    expect(buttons).toHaveLength(6);
    expect(buttons.every((b) => b.attributes('aria-pressed') === 'false')).toBe(true);
  });

  it.each([
    ['Kehadiran', ['13 Oktober', '14 Oktober'], ['15 Oktober']],
    ['Hadir tepat waktu', ['13 Oktober'], ['14 Oktober', '15 Oktober']],
    ['Terlambat, pulang awal', ['14 Oktober'], ['13 Oktober', '15 Oktober']],
    ['Izin, sakit, kegiatan', ['15 Oktober'], ['13 Oktober', '14 Oktober']],
    ['Worktime', ['14 Oktober', '15 Oktober'], ['13 Oktober']],
  ])('%s menampilkan hari yang dihitungnya saja', async (label, shown, hidden) => {
    const wrapper = await open();
    await tile(wrapper, label).trigger('click');
    const text = card(wrapper).text();
    for (const date of shown) expect(text).toContain(date);
    for (const date of hidden) expect(text).not.toContain(date);
    expect(text).toContain(`${shown.length} hari`);
  });

  it('daftar hari memuat jam masuk, jam pulang, dan lost time', async () => {
    const wrapper = await open();
    await tile(wrapper, 'Terlambat').trigger('click');
    const text = card(wrapper).text();
    expect(text).toContain('08.25');
    expect(text).toContain('16.10');
    expect(text).toContain('1 jam 25 menit');
  });

  it('kartu tanpa hari menjelaskan bahwa kosong', async () => {
    const wrapper = await open();
    await tile(wrapper, 'Alfa').trigger('click');
    expect(card(wrapper).text()).toContain('Alfa: 0 hari');
    expect(card(wrapper).text()).toContain('Tidak ada hari dalam kategori ini di bulan ini.');
  });

  it('menekan kartu yang sama menutup daftarnya', async () => {
    const wrapper = await open();
    await tile(wrapper, 'Alfa').trigger('click');
    expect(tile(wrapper, 'Alfa').attributes('aria-pressed')).toBe('true');
    await tile(wrapper, 'Alfa').trigger('click');
    expect(tile(wrapper, 'Alfa').attributes('aria-pressed')).toBe('false');
    expect(card(wrapper).text()).toContain('Tekan tanggal di kalender');
  });

  it('kartu dan tanggal saling menggantikan', async () => {
    const wrapper = await open();
    await tile(wrapper, 'Terlambat').trigger('click');
    await day(wrapper, 13).trigger('click');
    expect(tile(wrapper, 'Terlambat').attributes('aria-pressed')).toBe('false');
    expect(card(wrapper).text()).toContain('13 Oktober');
    expect(card(wrapper).text()).not.toContain('14 Oktober');

    await tile(wrapper, 'Terlambat').trigger('click');
    expect(day(wrapper, 13).attributes('aria-pressed')).toBe('false');
    expect(card(wrapper).text()).toContain('14 Oktober');
  });

  it('pilihan kartu dilepas saat pindah bulan', async () => {
    const wrapper = await open();
    await tile(wrapper, 'Terlambat').trigger('click');
    route.query = { bulan: '2026-09' };
    await flushPromises();
    expect(tile(wrapper, 'Terlambat').attributes('aria-pressed')).toBe('false');
    expect(card(wrapper).text()).toContain('Tekan tanggal di kalender');
  });

  it('kalender dibawa ke layar saat kartu ditekan, karena tanggalnya yang ingin dilihat', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const wrapper = await open();
    await tile(wrapper, 'Terlambat').trigger('click');
    await flushPromises();
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll.mock.contexts[0]).toBe(wrapper.find('section[aria-labelledby="judul-kalender"]').element);
    delete Element.prototype.scrollIntoView;
  });

  it.each([
    ['Izin, sakit, kegiatan', [15]],
    ['Terlambat, pulang awal', [14]],
    ['Kehadiran', [13, 14]],
    ['Worktime', [14, 15]],
    ['Alfa', []],
  ])('%s ikut menandai tanggalnya di kalender', async (label, dates) => {
    const wrapper = await open();
    await tile(wrapper, label).trigger('click');
    for (const n of [13, 14, 15, 16]) {
      const pressed = dates.includes(n);
      expect(day(wrapper, n).attributes('aria-pressed'), `tanggal ${n}`).toBe(String(pressed));
      expect(day(wrapper, n).classes().includes('ring-teks'), `tanggal ${n}`).toBe(pressed);
    }
  });

  it('menutup kartu melepas tanda di kalender', async () => {
    const wrapper = await open();
    await tile(wrapper, 'Terlambat').trigger('click');
    await tile(wrapper, 'Terlambat').trigger('click');
    expect(day(wrapper, 14).attributes('aria-pressed')).toBe('false');
  });

  it('menekan tanggal yang tertandai membuka rincian hari itu saja', async () => {
    const wrapper = await open();
    await tile(wrapper, 'Worktime').trigger('click');
    await day(wrapper, 14).trigger('click');
    expect(day(wrapper, 14).attributes('aria-pressed')).toBe('true');
    expect(day(wrapper, 15).attributes('aria-pressed')).toBe('false');
    expect(card(wrapper).text()).toContain('14 Oktober');
    expect(card(wrapper).text()).not.toContain('15 Oktober');
  });
});

describe('nurturing di Monitoring siswa', () => {
  const section = (wrapper) => wrapper.find('section[aria-labelledby="judul-nurturing"]');

  it('instansi melihat tanggal, kategori, hasil, dan catatan HRD', async () => {
    getStudentActivity.mockResolvedValue({
      ...activity,
      nurturing: [{ id: 3, tanggal: '2026-10-20', kategori: 'absensi', hasil: 'sp1', catatan: 'Siswa berjanji hadir tepat waktu.' }],
    });
    const text = section(await open()).text();
    expect(text).toContain('20 Okt 2026');
    expect(text).toContain('Absensi');
    expect(text).toContain('SP 1');
    expect(text).toContain('Siswa berjanji hadir tepat waktu.');
  });

  it('tanpa riwayat menampilkan keterangan; respons untuk staf tidak memuat bagian ini', async () => {
    getStudentActivity.mockResolvedValue({ ...activity, nurturing: [] });
    expect(section(await open()).text()).toContain('Belum ada hasil nurturing untuk siswa ini. Yang tampil di sini hanya nurturing yang sudah selesai');
    getStudentActivity.mockResolvedValue(activity);
    expect(section(await open()).exists()).toBe(false);
  });
});

describe('surat siswa di Monitoring siswa', () => {
  const section = (wrapper) => wrapper.find('section[aria-labelledby="judul-surat-siswa"]');

  it('instansi melihat surat yang sudah dikirim dan membukanya di pratinjau', async () => {
    getStudentActivity.mockResolvedValue({
      ...activity,
      surat: [{ id: 4, type: 'perpanjangan', nomor: '001/PPJ/PKL-HRD/XI/2026', tanggal: '2026-11-09', file: { id: 12, originalName: 'Surat-perpanjangan.pdf' } }],
    });
    const wrapper = await open();
    const text = section(wrapper).text();
    expect(text).toContain('Perpanjangan');
    expect(text).toContain('001/PPJ/PKL-HRD/XI/2026, 9 Nov 2026');
    await section(wrapper).find('button').trigger('click');
    expect(useFilePreviewStore().target).toMatchObject({ key: 12, name: 'Surat-perpanjangan.pdf' });
  });

  it('tanpa surat menampilkan keterangan; respons untuk staf tidak memuat bagian ini', async () => {
    getStudentActivity.mockResolvedValue({ ...activity, surat: [] });
    expect(section(await open()).text()).toContain('Belum ada surat untuk siswa ini.');
    getStudentActivity.mockResolvedValue(activity);
    expect(section(await open()).exists()).toBe(false);
  });
});

// Siswa yang berhenti lebih awal (2026-11-12): kepala detail menyebut cara dan tanggal berhenti serta hari terakhirnya.
describe('siswa yang berhenti di Monitoring siswa', () => {
  it('kepala detail menyebut cara berhenti, tanggalnya, dan hari ke- terakhir', async () => {
    getStudentActivity.mockResolvedValue({
      ...activity, progress: { hariKe: 41, totalHari: 92 },
      student: { ...activity.student, status: 'dikembalikan', berakhir: { tanggal: '2026-10-11', jenis: 'pelanggaran', kategori: 'k3' } },
    });
    const text = (await open()).text();
    expect(text).toContain('Dikembalikan karena pelanggaran keselamatan kerja (K3), 11 Okt 2026');
    expect(text).toContain('Hari ke-41 dari 92');
  });
});
