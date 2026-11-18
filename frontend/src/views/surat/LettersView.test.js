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
  school: { id: 1, name: 'SMK Contoh' }, participant: null, application: null, ...extra,
});
const rows = [
  letter(1, 'balasan', { application: { id: 9, noRegistrasi: 'REG-2026-0002' }, participant: { id: 4, nama: 'Yoga', kodePeserta: 'PKL-2026-0001' } }),
  letter(2, 'perpanjangan', { participant: { id: 4, nama: 'Yoga', kodePeserta: 'PKL-2026-0001' } }),
  letter(3, 'pengembalian'),
  letter(4, 'keterangan_pkl'),
  letter(5, 'permohonan'),
];
async function open() {
  setActivePinia(createPinia());
  const wrapper = mount(LettersView, { global: { stubs: { RouterLink: true, BaseDialog: true, PageIntro: true } } });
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
  it('setiap surat menyebut dari mana asalnya', async () => {
    expect(asal(await open())).toEqual([
      'Asal: Pendaftaran REG-2026-0002, otomatis saat calon peserta PKL diterima',
      'Asal: Perpanjangan, otomatis saat perpanjangan disetujui',
      'Asal: Pengembalian (ditarik), draft otomatis saat peserta ditarik instansinya',
      'Asal: Detail peserta, dibuat HRD',
      'Asal: Permohonan HRD, dibuat HRD di halaman ini',
    ]);
  });

  // Jenis surat berupa deretan tombol pilih yang selalu terlihat (2026-11-12), menggantikan dropdown asal surat.
  const chips = (wrapper) => wrapper.findAll('[aria-label="Saring menurut jenis surat"] button');

  it('tombol jenis surat menampilkan jumlah per jenis dan totalnya; Semua jenis aktif tanpa saringan', async () => {
    const wrapper = await open();
    expect(chips(wrapper).map((b) => b.text().replace(/\s+/g, ' '))).toEqual([
      'Semua jenis 24', 'Balasan 17', 'Perpanjangan 1', 'Pengembalian 1', 'Pengembalian (pelanggaran) 0', 'Pemberhentian 0', 'Keterangan PKL 3', 'Permohonan 2',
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
