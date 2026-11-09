import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listParticipants } from '../../api/participants';
import ParticipantCohort from './ParticipantCohort.vue';

vi.mock('../../api/participants');

const group = { tanggalMasuk: '2026-11-02', total: 1, statusCounts: { aktif: 1 }, dokumenMenunggu: 0, belumSiap: 0 };
const filters = {
  status: 'aktif', divisionId: '3', workshopId: '7', schoolId: '2', majorId: '5', masukDari: '2026-11-01', masukSampai: '2026-11-30',
  asal: 'impor', dokumen: '', search: 'andi', view: '', page: 1,
};

beforeEach(() => {
  vi.clearAllMocks();
  listParticipants.mockResolvedValue({ items: [], meta: { total: 0 } });
});

describe('isi satu angkatan di Master Data', () => {
  it('memakai semua filter halaman, tanggal angkatan, dan 20 baris per halaman', async () => {
    mount(ParticipantCohort, { props: { group, filters, defaultOpen: true }, global: { stubs: { ParticipantRows: true, RouterLink: true } } });
    await flushPromises();
    expect(listParticipants).toHaveBeenCalledWith({
      status: 'aktif', divisionId: '3', workshopId: '7', schoolId: '2', majorId: '5', masukDari: '2026-11-01', masukSampai: '2026-11-30',
      asal: 'impor', dokumen: '', search: 'andi', tanggalMasuk: '2026-11-02', page: 1, limit: 20, sort: 'nama',
    });
  });
});
