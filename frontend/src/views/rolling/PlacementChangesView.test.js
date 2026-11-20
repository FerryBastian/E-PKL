import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { createPlacementChange, dismissPlacementAnomaly, listPlacementAnomalies, listPlacementChanges, placementCandidates } from '../../api/placement-changes';
import { listDivisions } from '../../api/references';
import { useAuthStore } from '../../stores/auth';
import PlacementChangesView from './PlacementChangesView.vue';

const route = reactive({ name: 'rolling', query: {}, params: {}, matched: [{ name: 'rolling' }] });
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('../../api/placement-changes');
vi.mock('../../api/references');

const anomaly = {
  id: 4, penempatan: 'Assembly, Workshop Bener', lokasiNama: 'Workshop Noborejo', sejak: '2026-11-16', hari: 4,
  participant: { id: 9, nama: 'Rizky', kodePeserta: 'PKL-2026-0009', tanggalMasuk: '2026-08-01', tanggalSelesai: '2027-01-31', division: { name: 'Assembly' }, workshop: { name: 'Workshop Bener' } },
};

async function open(role = 'hrd') {
  setActivePinia(createPinia());
  useAuthStore().user = { id: 1, name: 'Bu HRD', role };
  const wrapper = mount(PlacementChangesView, {
    attachTo: document.body,
    global: { stubs: { RouterLink: RouterLinkStub, DetailOutlet: true, StatusTabs: true, ListPager: true, PageIntro: { template: '<div><slot /></div>' } } },
  });
  await flushPromises();
  return wrapper;
}
const button = (wrapper, text) => wrapper.findAll('button').find((b) => b.text() === text && !b.element.closest('dialog'));

beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = vi.fn(function show() { this.open = true; });
  HTMLDialogElement.prototype.close = vi.fn(function hide() { this.open = false; });
  listPlacementChanges.mockResolvedValue({ items: [], meta: { total: 0, statusCounts: {} } });
  listPlacementAnomalies.mockResolvedValue({ items: [anomaly], meta: { total: 1 } });
  listDivisions.mockResolvedValue({ items: [{ id: 3, name: 'Cutting', workshops: [{ id: 8, name: 'Workshop Noborejo' }] }] });
  placementCandidates.mockResolvedValue([{ id: 9, nama: 'Rizky', kodePeserta: 'PKL-2026-0009', tanggalMasuk: '2026-08-01', tanggalSelesai: '2027-01-31', division: { name: 'Assembly' }, workshop: { name: 'Workshop Bener' } }]);
});

// Rolling yang belum dicatat terdeteksi dari lokasi absen DBIS (permintaan klien 2026-11-20).
describe('penempatan tidak sesuai absensi', () => {
  it('HRD melihat temuan; Catat rolling koreksi membuka form terisi dan mengirim koreksi', async () => {
    createPlacementChange.mockResolvedValue({ id: 31 });
    const wrapper = await open();
    expect(wrapper.text()).toContain('Penempatan tidak sesuai absensi (1)');
    expect(wrapper.text()).toContain('Tercatat di Assembly, Workshop Bener, tetapi absen di Workshop Noborejo sejak 16 Nov 2026 (4 hari kerja).');
    await button(wrapper, 'Catat rolling koreksi').trigger('click');
    await flushPromises();
    const dialog = wrapper.find('dialog[open]');
    expect(dialog.find('input[type="checkbox"]').element.checked).toBe(true);
    expect(dialog.text()).toContain('Tanggal pindah sebenarnya');
    await dialog.find('select').setValue('3');
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(createPlacementChange).toHaveBeenCalledWith(expect.objectContaining({
      participantId: 9, jenis: 'rolling', toDivisionId: 3, tanggalMulai: '2026-11-16', koreksi: true, anomaliId: 4,
    }));
  });

  it('Abaikan meminta alasan lalu memuat ulang temuan', async () => {
    dismissPlacementAnomaly.mockResolvedValue({});
    const wrapper = await open();
    await button(wrapper, 'Abaikan').trigger('click');
    const dialog = wrapper.findAll('dialog').find((d) => d.text().includes('Abaikan temuan Rizky'));
    await dialog.find('textarea').setValue('Pelatihan tiga hari di Noborejo.');
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(dismissPlacementAnomaly).toHaveBeenCalledWith(4, 'Pelatihan tiga hari di Noborejo.');
    expect(listPlacementAnomalies).toHaveBeenCalledTimes(2);
  });

  it('akun Divisi tidak memuat temuan', async () => {
    const wrapper = await open('divisi');
    expect(listPlacementAnomalies).not.toHaveBeenCalled();
    expect(wrapper.text()).not.toContain('Penempatan tidak sesuai absensi');
  });
});
