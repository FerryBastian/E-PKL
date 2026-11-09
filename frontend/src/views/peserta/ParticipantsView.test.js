import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { exportParticipants, listParticipantGroups } from '../../api/participants';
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
  const wrapper = mount(ParticipantsView, { global: { stubs: { RouterLink: true, DetailOutlet: true, ParticipantCohort: true, ParticipantRows: true } } });
  await flushPromises();
  return wrapper;
}
const exportButton = (wrapper) => wrapper.findAll('button').find((b) => b.text() === 'Unduh Excel');
const none = { status: '', divisionId: '', workshopId: '', schoolId: '', majorId: '', masukDari: '', masukSampai: '', asal: '', dokumen: '', search: '' };

beforeEach(() => {
  vi.clearAllMocks();
  route.query = {};
  listParticipantGroups.mockResolvedValue({ items: [], meta: { total: 0, statusCounts: {} } });
  listDivisions.mockResolvedValue({
    items: [
      { id: 3, name: 'Produksi', workshops: [{ id: 7, name: 'WS Perakitan' }, { id: 8, name: 'WS Pengecatan' }] },
      { id: 4, name: 'Maintenance', workshops: [{ id: 9, name: 'WS Mekanik' }] },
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

  it('mengikuti status, filter, dan pencarian yang sedang dipakai; tampilan per angkatan tidak ikut', async () => {
    route.query = { status: 'menunggu_data', divisi: '3', workshop: '7', 'masuk-dari': '2026-11-01', 'masuk-sampai': '2026-11-30', asal: 'impor', cari: 'andi', tampilan: 'semua' };
    const wrapper = await open();
    await exportButton(wrapper).trigger('click');
    expect(exportParticipants.mock.calls[0][0]).toEqual({
      ...none, status: 'menunggu_data', divisionId: '3', workshopId: '7', masukDari: '2026-11-01', masukSampai: '2026-11-30', asal: 'impor', search: 'andi',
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
  it('chip filter aktif menyebut divisi, workshop, rentang masuk, dan asal data; chip masuk menghapus kedua tanggal', async () => {
    route.query = { divisi: '3', workshop: '7', 'masuk-dari': '2026-11-01', 'masuk-sampai': '2026-11-30', asal: 'impor' };
    const wrapper = await open();
    const text = wrapper.text();
    for (const label of ['Produksi', 'WS Perakitan', 'Masuk 1 Nov 2026 sampai 30 Nov 2026', 'Data impor sheet']) expect(text).toContain(label);
    const chip = wrapper.findAll('button').find((b) => (b.attributes('aria-label') ?? '').includes('Masuk 1 Nov 2026'));
    await chip.trigger('click');
    expect(push).toHaveBeenLastCalledWith(expect.objectContaining({ query: expect.not.objectContaining({ 'masuk-dari': expect.anything() }) }));
    expect(push.mock.lastCall[0].query).not.toHaveProperty('masuk-sampai');
  });

  it('pilihan Workshop mengikuti divisi terpilih; mengganti divisi melepas workshop yang bukan miliknya', async () => {
    route.query = { divisi: '3', workshop: '7' };
    const wrapper = await open();
    const workshop = wrapper.find('input[aria-controls$="-daftar"][placeholder="Semua workshop"]');
    await workshop.trigger('focus');
    const names = wrapper.findAll(`#${workshop.attributes('aria-controls')} [role="option"]`).map((o) => o.text());
    expect(names).toEqual(['Semua workshop', 'WS Pengecatan', 'WS Perakitan']);
    const division = wrapper.find('input[placeholder="Semua divisi"]');
    await division.setValue('maint');
    await division.trigger('keydown', { key: 'Enter' });
    expect(push.mock.lastCall[0].query).toMatchObject({ divisi: '4' });
    expect(push.mock.lastCall[0].query).not.toHaveProperty('workshop');
  });

  it('asal data dan dokumen menunggu verifikasi berupa tombol pilih', async () => {
    const wrapper = await open();
    await wrapper.findAll('[aria-labelledby="filter-asal"] button').find((b) => b.text() === 'Pengajuan').trigger('click');
    expect(push.mock.lastCall[0].query).toMatchObject({ asal: 'pengajuan' });
    await wrapper.findAll('button').find((b) => b.text() === 'Menunggu verifikasi').trigger('click');
    expect(push.mock.lastCall[0].query).toMatchObject({ dokumen: 'menunggu' });
  });
});
