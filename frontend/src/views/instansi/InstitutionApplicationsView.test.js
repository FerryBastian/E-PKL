import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { listApplications } from '../../api/applications';
import InstitutionApplicationsView from './InstitutionApplicationsView.vue';

const route = reactive({ name: 'pengajuan-saya', query: {}, matched: [{ name: 'pengajuan-saya' }] });
const push = vi.fn();
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push }) }));
vi.mock('../../api/applications');

const application = (id, patch) => ({
  id,
  noRegistrasi: `REG-2026-000${id}`,
  submittedAt: '2026-11-03T02:00:00.000Z',
  contactName: 'Bu Guru',
  request: { division: { name: 'Produksi' }, workshop: { name: 'WS Perakitan' } },
  students: [{ id: 1, status: 'interview' }, { id: 2, status: 'interview' }, { id: 3, status: 'diterima' }],
  ...patch,
});
const open = async () => {
  const wrapper = mount(InstitutionApplicationsView, { global: { stubs: { RouterLink: { props: ['to'], template: '<a><slot /></a>' }, DetailOutlet: true, ApplicationTabs: true, PageIntro: true } } });
  await flushPromises();
  return wrapper;
};
const cells = (row) => row.findAll('td').map((td) => td.text());

beforeEach(() => {
  vi.clearAllMocks();
  route.query = {};
  listApplications.mockResolvedValue({ items: [application(1), application(2, { request: { division: { name: 'Logistik' }, workshop: null } })], meta: { total: 22 } });
});

describe('tabel pengajuan instansi', () => {
  it('memakai kolom No di urutan pertama', async () => {
    const heads = (await open()).findAll('th').map((th) => th.text());
    expect(heads).toEqual(['No', 'Nomor', 'Penempatan', 'Siswa', 'Status siswa', 'Diajukan']);
  });

  it('setiap baris berisi nomor urut dan data pengajuan', async () => {
    const [no, nomor, penempatan, siswa, status, diajukan] = cells((await open()).find('tbody tr'));
    expect([no, nomor, penempatan, siswa]).toEqual(['1', 'REG-2026-0001', 'Produksi, WS Perakitan', '3']);
    expect(status).toContain('2');
    expect(status).toContain('Interview');
    expect(status).toContain('Diterima');
    expect(diajukan).toContain('3 Nov 2026');
    expect(diajukan).toContain('Bu Guru');
  });

  it('lamaran mahasiswa yang melamar sendiri ditandai Melamar sendiri', async () => {
    listApplications.mockResolvedValue({
      items: [application(1), application(2, { source: 'siswa', contactName: 'Rina', students: [{ id: 4, status: 'diterima' }] })], meta: { total: 2 },
    });
    const rows = (await open()).findAll('tbody tr');
    expect(cells(rows[0])[1]).toBe('REG-2026-0001');
    expect(cells(rows[1])[1]).toBe('REG-2026-0002Mendaftar sendiri');
  });

  it('nomor berlanjut di halaman berikutnya', async () => {
    route.query = { halaman: '2' };
    const rows = (await open()).findAll('tbody tr');
    expect(rows.map((r) => cells(r)[0])).toEqual(['21', '22']);
  });

  it('menekan baris membuka detail pengajuan', async () => {
    await (await open()).find('tbody tr').trigger('click');
    expect(push).toHaveBeenCalledWith({ name: 'pendaftaran-detail', params: { id: 1 } });
  });

  it('kartu di HP juga bernomor', async () => {
    const wrapper = await open();
    expect(wrapper.find('ul').findAll('span[aria-hidden="true"]').map((n) => n.text())).toEqual(['1', '2']);
  });
});
