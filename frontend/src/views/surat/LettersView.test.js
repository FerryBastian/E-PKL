import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { listLetters, reprintLetter } from '../../api/letters';
import LettersView from './LettersView.vue';

const route = reactive({ name: 'surat', query: {}, matched: [{ name: 'surat' }] });
const push = vi.fn();
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push, replace: push }) }));
vi.mock('../../api/letters');
vi.mock('../../api/requests');
vi.mock('../../api/schools');

const letter = (id, type, extra) => ({
  id, type, nomor: `00${id}/SRT`, tanggal: '2026-11-05', status: 'terkirim', deliveries: [], file: { id },
  school: { id: 1, name: 'SMK Contoh' }, participant: null, application: null, penerima: null,
  pembuat: { id: 7, name: 'Rina HRD' }, penyetuju: { id: 8, name: 'Dodi Kepala HRD' }, ...extra,
});
const rows = [
  letter(1, 'balasan', { application: { id: 9, noRegistrasi: 'REG-2026-0002' }, participant: { id: 4, nama: 'Yoga', kodePeserta: 'PKL-2026-0001' } }),
  letter(2, 'perpanjangan', { participant: { id: 4, nama: 'Yoga', kodePeserta: 'PKL-2026-0001' } }),
  letter(3, 'pengembalian'),
  letter(4, 'keterangan_pkl'),
  letter(5, 'permohonan', { pembuat: null }),
];
async function open() {
  setActivePinia(createPinia());
  const wrapper = mount(LettersView, { global: { stubs: { RouterLink: { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' }, BaseDialog: true, PageIntro: true } } });
  await flushPromises();
  return wrapper;
}
const asal = (wrapper) => wrapper.findAll('[data-asal]').map((el) => el.text());

beforeEach(() => {
  vi.clearAllMocks();
  route.query = {};
  listLetters.mockResolvedValue({
    items: rows,
    meta: { total: 5, statusCounts: { terkirim: 5 }, typeCounts: { balasan: 17, perpanjangan: 1, pengembalian: 1, keterangan_pkl: 3, permohonan: 2 } },
  });
});

describe('urutan surat', () => {
  it('surat yang perlu ditindak diminta di atas', async () => {
    await open();
    expect(listLetters).toHaveBeenCalledWith(expect.objectContaining({ sort: 'antrean' }));
  });
});

describe('asal surat', () => {
  // Asal dari prosesnya beserta pembuat dan penyetuju (workflow bagian 12, 2026-11-18). Balasan dan perpanjangan dibuat
  // otomatis tanpa persetujuan, jadi tidak menyebut penyetuju.
  it('setiap surat menyebut asal, pembuat, dan penyetujunya', async () => {
    expect(asal(await open())).toEqual([
      'Otomatis saat Rina HRD menerima calon peserta PKL, pengajuan REG-2026-0002',
      'Otomatis saat Rina HRD menyetujui perpanjangan',
      'Otomatis saat Rina HRD mencatat peserta ditarik instansinya, disetujui Dodi Kepala HRD',
      'Dibuat Rina HRD dari detail peserta, disetujui Dodi Kepala HRD',
      'Dibuat HRD lewat Buat surat permohonan, disetujui Dodi Kepala HRD',
    ]);
  });

  // Jenis surat berupa deretan tombol pilih yang selalu terlihat (2026-11-12), menggantikan dropdown asal surat.
  const chips = (wrapper) => wrapper.findAll('[aria-label="Saring menurut jenis surat"] button');

  it('tombol jenis surat menampilkan jumlah per jenis dan totalnya, tanpa jenis yang kosong; Semua jenis aktif tanpa saringan', async () => {
    const wrapper = await open();
    expect(chips(wrapper).map((b) => b.text().replace(/\s+/g, ' '))).toEqual([
      'Semua jenis 24', 'Balasan 17', 'Perpanjangan 1', 'Pengembalian 1', 'Keterangan PKL 3', 'Permohonan 2',
    ]);
    expect(chips(wrapper)[0].attributes('aria-pressed')).toBe('true');
    expect(wrapper.findAll('select').some((sel) => sel.text().includes('Semua asal surat'))).toBe(false);
  });

  it('menekan jenis surat menyaring daftar', async () => {
    const wrapper = await open();
    await chips(wrapper).find((b) => b.text().startsWith('Balasan')).trigger('click');
    expect(push.mock.calls.at(-1)[0].query).toMatchObject({ jenis: 'balasan' });
  });
});

// Draft yang isinya tidak pas dicetak ulang dari data terbaru (2026-11-13); surat lain tidak punya tombolnya.
describe('cetak ulang draft', () => {
  it('tombol Cetak ulang hanya di surat Draft dan memuat ulang daftar', async () => {
    listLetters.mockResolvedValue({ items: [letter(3, 'pengembalian', { status: 'draft' }), letter(4, 'keterangan_pkl')], meta: { total: 2, statusCounts: {}, typeCounts: {} } });
    reprintLetter.mockResolvedValue({});
    const wrapper = await open();
    const buttons = wrapper.findAll('button').filter((b) => b.text() === 'Cetak ulang');
    expect(buttons).toHaveLength(1);
    expect(buttons[0].attributes('aria-label')).toBe('Cetak ulang surat 003/SRT dari data terbaru');
    await buttons[0].trigger('click');
    await flushPromises();
    expect(reprintLetter).toHaveBeenCalledWith(3);
    expect(listLetters).toHaveBeenCalledTimes(2);
  });
});

// Halaman Surat untuk memantau surat yang belum sampai ke penerimanya (2026-11-18): status dinamai menurut pekerjaannya
// dan setiap surat menyebut email tujuannya, menggantikan "N dari M email terkirim".
describe('penerima dan status surat', () => {
  const penerima = (wrapper) => wrapper.findAll('[data-penerima]').map((el) => el.text().replace(/\s+/g, ' '));
  const chipText = (wrapper) => wrapper.findAll('li span.rounded-full').map((el) => el.text());

  it('tab status memakai nama pekerjaannya', async () => {
    const wrapper = await open();
    const tabs = wrapper.find('[aria-label="Saring menurut status"]').text().replace(/\s+/g, ' ');
    expect(tabs).toContain('Perlu disetujui');
    expect(tabs).toContain('Belum dikirim');
    expect(tabs).toContain('Terkirim');
    expect(tabs).not.toContain('Draft');
  });

  it('menyebut tujuan sebelum dikirim, hasil per email sesudahnya, dan meminta email sekolah bila belum ada', async () => {
    listLetters.mockResolvedValue({
      items: [
        letter(1, 'keterangan_pkl', { status: 'draft', penerima: ['siswa@uji.test', 'bkk@smk.test'] }),
        letter(2, 'keterangan_pkl', { status: 'disetujui', penerima: [] }),
        letter(3, 'balasan', { deliveries: [{ id: 1, recipient: 'bkk@smk.test', status: 'sent', sentAt: '2026-11-05T02:00:00Z' }] }),
        letter(4, 'balasan', { deliveries: [{ id: 2, recipient: 'salah@smk.test', status: 'failed' }, { id: 3, recipient: 'siswa@uji.test', status: 'sent' }] }),
      ],
      meta: { total: 4, statusCounts: {}, typeCounts: {} },
    });
    const wrapper = await open();
    expect(penerima(wrapper)).toEqual([
      'Akan dikirim ke siswa@uji.test, bkk@smk.test',
      'Belum ada email tujuan. Isi email kontak SMK Contoh',
      'Terkirim ke bkk@smk.test, 5 Nov 2026, 09.00 WIB',
      'Gagal terkirim ke salah@smk.test; Terkirim ke siswa@uji.test Kirim ulang di Pesan keluar',
    ]);
    expect(chipText(wrapper)).toEqual(['Perlu disetujui', 'Belum dikirim', 'Terkirim', 'Gagal terkirim']);
    expect(wrapper.text()).not.toContain('email terkirim');
    expect(JSON.parse(wrapper.find('[data-penerima] a').attributes('data-to'))).toEqual({ name: 'sekolah-detail', params: { id: 1 } });
    // Surat tanpa email tujuan tidak punya tombol Kirim; yang perlu dilakukan adalah melengkapi email sekolah.
    expect(wrapper.findAll('button').filter((b) => b.text() === 'Kirim')).toHaveLength(0);
    expect(JSON.parse(wrapper.findAll('[data-penerima] a').at(-1).attributes('data-to'))).toEqual({ name: 'pesan-keluar', query: { status: 'failed', cari: '004/SRT' } });
    // Hanya surat yang punya email tujuan yang bisa dicentang untuk Setujui dan kirim.
    expect(wrapper.findAll('input[type="checkbox"][aria-label^="Pilih surat"]').map((c) => c.attributes('aria-label'))).toEqual(['Pilih surat 001/SRT']);
  });
});

// Pengiriman email dan WhatsApp dimatikan sementara (MESSAGING_PAUSED, 2026-11-18): surat yang emailnya ditahan tidak
// boleh tampil seolah sedang dikirim.
describe('surat yang emailnya ditahan', () => {
  it('menyebut ditahan, bukan sedang dikirim', async () => {
    listLetters.mockResolvedValue({
      items: [letter(1, 'balasan', { deliveries: [{ id: 1, recipient: 'bkk@smk.test', status: 'ditahan' }] })],
      meta: { total: 1, statusCounts: {}, typeCounts: {} },
    });
    const wrapper = await open();
    expect(wrapper.find('[data-penerima]').text()).toBe('Ditahan, belum dikirim ke bkk@smk.test');
    expect(wrapper.find('li span.rounded-full').text()).toBe('Ditahan');
  });
});
