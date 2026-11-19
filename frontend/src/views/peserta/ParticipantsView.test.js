import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { exportParticipants, listDataDiri, listParticipants } from '../../api/participants';
import { listDivisions, listMajors } from '../../api/references';
import { listSchools } from '../../api/schools';
import { useAuthStore } from '../../stores/auth';
import ParticipantsView from './ParticipantsView.vue';

const route = reactive({ name: 'peserta', query: {}, matched: [{ name: 'peserta' }] });
const push = vi.fn();
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push, replace: push }) }));
vi.mock('../../api/participants');
vi.mock('../../api/references');
vi.mock('../../api/schools');

async function open(props = {}) {
  setActivePinia(createPinia());
  useAuthStore().user = { id: 1, role: 'hrd', company: { kode: 'bmi', namaSingkat: 'BMI' }, companies: [] };
  const wrapper = mount(ParticipantsView, { props, global: { stubs: { RouterLink: { name: 'RouterLink', props: ['to'], template: '<a><slot /></a>' }, DetailOutlet: true, ParticipantRows: true, DataDiriRows: true } } });
  await flushPromises();
  return wrapper;
}
const exportButton = (wrapper) => wrapper.findAll('button').find((b) => b.text() === 'Unduh Excel');
const none = { periode: '', status: '', divisionId: '', area: '', schoolId: '', majorId: '', masukDari: '', masukSampai: '', asal: '', dokumen: '', search: '' };

beforeEach(() => {
  vi.clearAllMocks();
  route.query = {};
  listParticipants.mockResolvedValue({ items: [], meta: { total: 0, statusCounts: {} } });
  listDataDiri.mockResolvedValue({ items: [], meta: { total: 0, statusCounts: {} } });
  listDivisions.mockResolvedValue({
    items: [
      { id: 3, name: 'Produksi', workshops: [{ id: 7, name: 'WORKSHOP BENER' }, { id: 8, name: 'WORKSHOP NOBOREJO' }] },
      { id: 4, name: 'Maintenance', workshops: [{ id: 9, name: 'WORKSHOP BENER' }] },
      { id: 6, name: 'Design', workshops: [{ id: 10, name: 'KANTOR CANDEN' }] },
    ],
  });
  listMajors.mockResolvedValue({ items: [{ id: 5, name: 'Teknik Mesin' }] });
  listSchools.mockResolvedValue({ items: [] });
  exportParticipants.mockResolvedValue();
});

describe('unduh Excel PKL Berjalan', () => {
  it('tanpa filter mengunduh kolom PKL Berjalan untuk peserta Aktif dan Siap Mulai', async () => {
    const wrapper = await open();
    await exportButton(wrapper).trigger('click');
    expect(exportParticipants).toHaveBeenCalledWith(
      { ...none, lingkup: 'berjalan' },
      expect.stringMatching(/^pkl-berjalan-bmi-\d{4}-\d{2}-\d{2}\.xlsx$/),
    );
  });

  it('mengikuti status, filter, dan pencarian yang sedang dipakai; urutan tabel tidak ikut', async () => {
    route.query = { status: 'menunggu_data', divisi: '3', area: 'WORKSHOP BENER', 'masuk-dari': '2026-11-01', 'masuk-sampai': '2026-11-30', asal: 'impor', cari: 'andi', urut: '-nama' };
    const wrapper = await open();
    await exportButton(wrapper).trigger('click');
    expect(exportParticipants.mock.calls[0][0]).toEqual({
      ...none, lingkup: 'berjalan', status: 'menunggu_data', divisionId: '3', area: 'WORKSHOP BENER', masukDari: '2026-11-01', masukSampai: '2026-11-30', asal: 'impor', search: 'andi',
    });
  });

  it('galat unduhan tampil di halaman', async () => {
    exportParticipants.mockRejectedValue(new Error('Sesi berakhir. Masuk lagi.'));
    const wrapper = await open();
    await exportButton(wrapper).trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Sesi berakhir. Masuk lagi.');
  });
});

describe('panel filter Master Data', () => {
  it('chip filter aktif menyebut area, divisi, rentang masuk, dan asal data; chip masuk menghapus kedua tanggal', async () => {
    route.query = { divisi: '3', area: 'WORKSHOP BENER', 'masuk-dari': '2026-11-01', 'masuk-sampai': '2026-11-30', asal: 'impor' };
    const wrapper = await open();
    const text = wrapper.text();
    for (const label of ['Produksi', 'WORKSHOP BENER', 'Masuk 1 Nov 2026 sampai 30 Nov 2026', 'Data impor sheet']) expect(text).toContain(label);
    const chip = wrapper.findAll('button').find((b) => (b.attributes('aria-label') ?? '').includes('Masuk 1 Nov 2026'));
    await chip.trigger('click');
    expect(push).toHaveBeenLastCalledWith(expect.objectContaining({ query: expect.not.objectContaining({ 'masuk-dari': expect.anything() }) }));
    expect(push.mock.lastCall[0].query).not.toHaveProperty('masuk-sampai');
  });

  const optionsOf = async (wrapper, placeholder) => {
    const input = wrapper.find(`input[placeholder="${placeholder}"]`);
    await input.trigger('focus');
    return wrapper.findAll(`#${input.attributes('aria-controls')} [role="option"]`).map((o) => o.text());
  };

  it('Area workshop berisi nama unik tanpa nama divisi, dikirim sebagai nama area', async () => {
    const wrapper = await open();
    expect(await optionsOf(wrapper, 'Semua area')).toEqual(['Semua area', 'KANTOR CANDEN', 'WORKSHOP BENER', 'WORKSHOP NOBOREJO']);
    const area = wrapper.find('input[placeholder="Semua area"]');
    await area.setValue('bener');
    await area.trigger('keydown', { key: 'Enter' });
    expect(push.mock.lastCall[0].query).toEqual({ area: 'WORKSHOP BENER' });
    route.query = { area: 'WORKSHOP BENER' };
    await open();
    expect(listParticipants).toHaveBeenLastCalledWith(expect.objectContaining({ area: 'WORKSHOP BENER' }));
  });

  it('area dan divisi saling mempersempit', async () => {
    route.query = { area: 'WORKSHOP BENER' };
    const wrapper = await open();
    expect(await optionsOf(wrapper, 'Semua divisi')).toEqual(['Semua divisi', 'Maintenance', 'Produksi']);
    route.query = { divisi: '3' };
    const byDivision = await open();
    expect(await optionsOf(byDivision, 'Semua area')).toEqual(['Semua area', 'WORKSHOP BENER', 'WORKSHOP NOBOREJO']);
    route.query = { divisi: '3', area: 'WORKSHOP NOBOREJO' };
    const both = await open();
    expect(await optionsOf(both, 'Semua divisi')).toEqual(['Semua divisi', 'Produksi']);
    route.query = { divisi: '4' };
    const maint = await open();
    expect(await optionsOf(maint, 'Semua area')).toEqual(['Semua area', 'WORKSHOP BENER']);
    const areaInput = maint.find('input[placeholder="Semua area"]');
    await areaInput.setValue('bener');
    await areaInput.trigger('keydown', { key: 'Enter' });
    expect(push.mock.lastCall[0].query).toEqual({ divisi: '4', area: 'WORKSHOP BENER' });
  });

  it('asal data dan dokumen menunggu verifikasi berupa tombol pilih', async () => {
    const wrapper = await open();
    await wrapper.findAll('[aria-labelledby="filter-asal"] button').find((b) => b.text() === 'Pengajuan').trigger('click');
    expect(push.mock.lastCall[0].query).toMatchObject({ asal: 'pengajuan' });
    await wrapper.findAll('button').find((b) => b.text() === 'Menunggu verifikasi').trigger('click');
    expect(push.mock.lastCall[0].query).toMatchObject({ dokumen: 'menunggu' });
  });
});

describe('tabel Master Data seperti spreadsheet klien', () => {
  it('bawaan urut tanggal mulai; urutan dari kepala kolom tersimpan di alamat', async () => {
    await open();
    expect(listParticipants).toHaveBeenCalledWith(expect.objectContaining({ sort: 'tanggalMasuk', page: 1 }));
    route.query = { urut: '-nama' };
    await open();
    expect(listParticipants).toHaveBeenLastCalledWith(expect.objectContaining({ sort: '-nama' }));
    route.query = { urut: 'sembarang' };
    await open();
    expect(listParticipants).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'tanggalMasuk' }));
  });
});

describe('periode PKL (pengganti halaman Data PKL)', () => {
  const kindButton = (wrapper, label) => wrapper.findAll('[aria-label="Jenis periode"] button').find((b) => b.text().startsWith(label));

  it('memilih Tahunan atau Cut-off mengisi periode yang sedang berjalan; Semua melepasnya', async () => {
    const wrapper = await open();
    expect(kindButton(wrapper, 'Semua').attributes('aria-pressed')).toBe('true');
    await kindButton(wrapper, 'Tahunan').trigger('click');
    expect(push.mock.lastCall[0].query.periode).toMatch(/^\d{4}$/);
    await kindButton(wrapper, 'Cut-off').trigger('click');
    expect(push.mock.lastCall[0].query.periode).toMatch(/^\d{4}-\d{2}$/);
    route.query = { periode: '2026' };
    const set = await open();
    await kindButton(set, 'Semua').trigger('click');
    expect(push.mock.lastCall[0].query).not.toHaveProperty('periode');
  });

  it('PKL Kunci: rentang dari server, tombol sebelum/sesudah, chip, dan nama berkas unduhan', async () => {
    route.query = { periode: '2026-10', status: 'aktif' };
    listParticipants.mockResolvedValue({ items: [], meta: { total: 0, statusCounts: {}, periode: { jenis: 'cutoff', start: '2026-09-26', end: '2026-10-25', judul: 'PKL Kunci periode Oktober 2026' } } });
    const wrapper = await open();
    expect(listParticipants).toHaveBeenCalledWith(expect.objectContaining({ periode: '2026-10', status: 'aktif' }));
    expect(kindButton(wrapper, 'Cut-off').attributes('aria-pressed')).toBe('true');
    expect(wrapper.text()).toContain('26 Sep 2026 sampai 25 Okt 2026');
    expect(wrapper.text()).toContain('PKL Kunci periode Oktober 2026');
    await wrapper.find('[aria-label="periode cut-off sebelumnya"]').trigger('click');
    expect(push.mock.lastCall[0].query).toMatchObject({ periode: '2026-09', status: 'aktif' });
    await exportButton(wrapper).trigger('click');
    expect(exportParticipants).toHaveBeenCalledWith(
      expect.objectContaining({ periode: '2026-10', status: 'aktif' }),
      expect.stringMatching(/^pkl-berjalan-bmi-pkl-kunci-2026-10-\d{4}-\d{2}-\d{2}\.xlsx$/),
    );
  });

  it('tahun berikutnya lewat tombol; periode yang salah bentuk di alamat diabaikan', async () => {
    route.query = { periode: '2025' };
    const wrapper = await open();
    expect(wrapper.text()).toContain('PKL Berjalan 2025');
    await wrapper.find('[aria-label="tahun berikutnya"]').trigger('click');
    expect(push.mock.lastCall[0].query).toMatchObject({ periode: '2026' });
    route.query = { periode: 'kemarin' };
    await open();
    expect(listParticipants).toHaveBeenLastCalledWith(expect.objectContaining({ periode: '' }));
  });
});

describe('dua menu dari Master Data', () => {
  // Koreksi klien 2026-11-11: isi PKL Berjalan berbeda dari Data Diri PKL.
  it('PKL Berjalan hanya Aktif dan Siap Mulai, tanpa tombol bagian Data Diri', async () => {
    listParticipants.mockResolvedValue({ items: [], meta: { total: 0, statusCounts: { aktif: 66, siap_mulai: 40 } } });
    const berjalan = await open();
    expect(listParticipants).toHaveBeenCalledWith(expect.objectContaining({ lingkup: 'berjalan' }));
    expect(berjalan.find('nav[aria-label="Bagian data diri"]').exists()).toBe(false);
    const tabs = berjalan.find('[aria-label="Saring menurut status"]').findAll('button').map((b) => b.text().replace(/\s+/g, ' '));
    expect(tabs).toEqual(['Semua 106', 'Aktif 66', 'Siap Mulai 40']);
    const diri = await open({ mode: 'data-diri' });
    expect(listDataDiri).toHaveBeenCalledWith(expect.not.objectContaining({ lingkup: 'berjalan' }));
    expect(diri.find('nav[aria-label="Bagian data diri"]').exists()).toBe(true);
    expect(diri.find('[aria-label="Saring menurut status"]').findAll('button')).toHaveLength(8);
  });

  it('PKL Berjalan memakai daftar peserta; Data Diri PKL memakai daftar data diri dengan saringan yang sama', async () => {
    route.query = { area: 'WORKSHOP BENER', periode: '2026' };
    const berjalan = await open();
    expect(listParticipants).toHaveBeenCalledWith(expect.objectContaining({ area: 'WORKSHOP BENER', periode: '2026' }));
    expect(berjalan.find('section').attributes('aria-label')).toBe('PKL Berjalan');
    vi.clearAllMocks();
    listDataDiri.mockResolvedValue({ items: [{ id: 1 }], meta: { total: 1, statusCounts: {} } });
    const diri = await open({ mode: 'data-diri' });
    expect(listParticipants).not.toHaveBeenCalled();
    expect(listDataDiri).toHaveBeenCalledWith(expect.objectContaining({ area: 'WORKSHOP BENER', periode: '2026', limit: 100 }));
    expect(diri.find('section').attributes('aria-label')).toBe('Data Diri PKL');
    expect(diri.findComponent({ name: 'DataDiriRows' }).exists()).toBe(true);
  });

  it('Data Diri: tab kategori berupa tautan yang membawa saringan; unduhan mengikuti tab yang dibuka', async () => {
    route.query = { area: 'WORKSHOP BENER', kategori: 'bpjs', halaman: '2' };
    const diri = await open({ mode: 'data-diri' });
    const links = diri.find('nav[aria-label="Bagian data diri"]').findAllComponents({ name: 'RouterLink' });
    expect(links).toHaveLength(4);
    expect(links.map((l) => l.attributes('aria-current') ?? null)).toEqual([null, 'page', null, null]);
    // Tab bawaan (Uang saku) tanpa query kategori; saringan ikut, halaman kembali ke 1. Tautan selalu ke halaman daftar,
    // bukan relatif ke detail yang terbuka di modal (audit 2026-11-19: dulu penghitung modal selalu "1 dari 15").
    const list = (query) => ({ name: 'peserta-data-diri', query: { area: 'WORKSHOP BENER', bagian: undefined, halaman: undefined, ...query } });
    expect(links[0].props('to')).toEqual(list({ kategori: undefined }));
    expect(links[3].props('to')).toEqual(list({ kategori: 'dokumen' }));
    // Tombol bagian menyebut bagiannya; Unduh semua data mengunduh semua kolom dalam satu sheet (2026-11-13).
    const buttons = diri.findAll('button');
    await buttons.find((b) => b.text() === 'Unduh BPJS').trigger('click');
    expect(exportParticipants).toHaveBeenCalledWith(
      expect.objectContaining({ area: 'WORKSHOP BENER', kategori: 'bpjs' }),
      expect.stringMatching(/^data-diri-pkl-bpjs-bmi-\d{4}-\d{2}-\d{2}\.xlsx$/),
    );
    await flushPromises();
    await buttons.find((b) => b.text() === 'Unduh semua data').trigger('click');
    expect(exportParticipants).toHaveBeenLastCalledWith(
      expect.objectContaining({ area: 'WORKSHOP BENER', kategori: 'semua' }),
      expect.stringMatching(/^data-diri-pkl-semua-bmi-\d{4}-\d{2}-\d{2}\.xlsx$/),
    );
    // Hapus filter tidak melepas tab yang sedang dibuka.
    await diri.findAll('button').find((b) => b.text() === 'Hapus filter').trigger('click');
    expect(push.mock.lastCall[0].query).toEqual({ kategori: 'bpjs' });
  });
});
