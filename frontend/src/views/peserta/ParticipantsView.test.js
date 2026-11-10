import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { exportParticipants, listParticipants } from '../../api/participants';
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

async function open() {
  setActivePinia(createPinia());
  useAuthStore().user = { id: 1, role: 'hrd', company: { kode: 'bmi', namaSingkat: 'BMI' }, companies: [] };
  const wrapper = mount(ParticipantsView, { global: { stubs: { RouterLink: true, DetailOutlet: true, ParticipantRows: true } } });
  await flushPromises();
  return wrapper;
}
const exportButton = (wrapper) => wrapper.findAll('button').find((b) => b.text() === 'Unduh Excel');
const none = { periode: '', status: '', divisionId: '', area: '', schoolId: '', majorId: '', masukDari: '', masukSampai: '', asal: '', dokumen: '', search: '' };

beforeEach(() => {
  vi.clearAllMocks();
  route.query = {};
  listParticipants.mockResolvedValue({ items: [], meta: { total: 0, statusCounts: {} } });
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

describe('unduh Excel Master Data', () => {
  it('tanpa filter mengunduh semua status', async () => {
    const wrapper = await open();
    await exportButton(wrapper).trigger('click');
    expect(exportParticipants).toHaveBeenCalledWith(
      none,
      expect.stringMatching(/^master-data-pkl-bmi-\d{4}-\d{2}-\d{2}\.xlsx$/),
    );
  });

  it('mengikuti status, filter, dan pencarian yang sedang dipakai; urutan tabel tidak ikut', async () => {
    route.query = { status: 'menunggu_data', divisi: '3', area: 'WORKSHOP BENER', 'masuk-dari': '2026-11-01', 'masuk-sampai': '2026-11-30', asal: 'impor', cari: 'andi', urut: '-nama' };
    const wrapper = await open();
    await exportButton(wrapper).trigger('click');
    expect(exportParticipants.mock.calls[0][0]).toEqual({
      ...none, status: 'menunggu_data', divisionId: '3', area: 'WORKSHOP BENER', masukDari: '2026-11-01', masukSampai: '2026-11-30', asal: 'impor', search: 'andi',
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
    expect(wrapper.text()).toContain('Hanya divisi di WORKSHOP BENER.');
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
      expect.stringMatching(/^master-data-pkl-bmi-pkl-kunci-2026-10-\d{4}-\d{2}-\d{2}\.xlsx$/),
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
