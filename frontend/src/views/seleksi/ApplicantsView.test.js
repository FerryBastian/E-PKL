import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { listApplicantGroups, listApplicants } from '../../api/applicants';
import { listMajors } from '../../api/references';
import { listRequests } from '../../api/requests';
import { listSchools } from '../../api/schools';
import ApplicantGroup from './ApplicantGroup.vue';
import ApplicantsView from './ApplicantsView.vue';

const route = reactive({ name: 'seleksi', query: {}, params: {}, matched: [{ name: 'seleksi' }] });
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock('../../api/applicants');
vi.mock('../../api/references');
vi.mock('../../api/requests');
vi.mock('../../api/schools');

const stubs = { RouterLink: RouterLinkStub, DetailOutlet: true, ListToolbar: true, StatusTabs: true, ListPager: true, ViewToggle: true };

beforeEach(() => {
  vi.resetAllMocks();
  setActivePinia(createPinia());
  route.query = {};
  listApplicantGroups.mockResolvedValue({ items: [], meta: { total: 0, statusCounts: {} } });
  listApplicants.mockResolvedValue({ items: [], meta: { total: 0, statusCounts: {} } });
  listRequests.mockResolvedValue({ items: [] });
  listSchools.mockResolvedValue({ items: [] });
  listMajors.mockResolvedValue({ items: [] });
});

// Urutan Seleksi pelamar yang rapi (2026-11-14): yang masih diproses di atas, yang sudah diputuskan di bawah.
describe('urutan Seleksi pelamar', () => {
  it('daftar semua pelamar meminta urutan prioritas', async () => {
    route.query = { tampilan: 'semua' };
    mount(ApplicantsView, { global: { stubs } });
    await flushPromises();
    expect(listApplicants).toHaveBeenCalledWith(expect.objectContaining({ sort: 'prioritas' }));
    expect(listApplicantGroups).not.toHaveBeenCalled();
  });

  it('daftar per kuota meminta kelompoknya; urutan kelompok ditentukan server', async () => {
    mount(ApplicantsView, { global: { stubs } });
    await flushPromises();
    expect(listApplicantGroups).toHaveBeenCalled();
    expect(listApplicants).not.toHaveBeenCalled();
  });

  it('pelamar di dalam satu kelompok kuota juga diminta dengan urutan prioritas', async () => {
    const group = { request: { id: 7, nomor: 'REQ-1', jumlah: 4, terisi: 1, division: { name: 'Produksi' }, workshop: null, periodeMulai: '2026-12-01', periodeSelesai: '2027-05-01' }, statusCounts: {}, total: 0 };
    mount(ApplicantGroup, { props: { group, filters: {}, defaultOpen: true }, global: { stubs } });
    await flushPromises();
    expect(listApplicants).toHaveBeenCalledWith(expect.objectContaining({ requestId: 7, sort: 'prioritas' }));
  });
});
