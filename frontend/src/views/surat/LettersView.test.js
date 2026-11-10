import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { listLetters } from '../../api/letters';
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
      'Asal: Pendaftaran REG-2026-0002, otomatis saat pelamar diterima',
      'Asal: Perpanjangan, otomatis saat perpanjangan disetujui',
      'Asal: Pengembalian (ditarik), draft otomatis saat peserta ditarik instansinya',
      'Asal: Detail peserta, dibuat HRD',
      'Asal: Permohonan HRD, dibuat HRD di halaman ini',
    ]);
  });

  // Asal surat berupa dropdown di toolbar (dirender juga di panel Filter untuk HP); yang pertama milik layar lebar.
  const originSelect = (wrapper) => wrapper.findAll('select').find((sel) => sel.findAll('option').some((o) => o.text().startsWith('Semua asal surat')));

  it('filter asal menampilkan jumlah per asal dan totalnya', async () => {
    const options = originSelect(await open()).findAll('option').map((o) => o.text());
    expect(options).toEqual(['Semua asal surat (24)', 'Pendaftaran (17)', 'Perpanjangan (1)', 'Pengembalian (ditarik) (1)', 'Pengembalian (pelanggaran) (0)', 'Pemberhentian (0)', 'Detail peserta (3)', 'Permohonan HRD (2)']);
  });

  it('memilih asal menyaring menurut jenis surat', async () => {
    const wrapper = await open();
    await originSelect(wrapper).setValue('balasan');
    expect(push.mock.calls.at(-1)[0].query).toMatchObject({ jenis: 'balasan' });
  });

  it('dropdown jenis surat tidak lagi tampil, karena isinya sama dengan filter asal', async () => {
    expect((await open()).text()).not.toContain('Jenis surat');
  });
});
