import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { getInstitution } from '../api/my';
import { listQuotas } from '../api/public';
import { listMajors } from '../api/references';
import SchoolApplicationDialog from './SchoolApplicationDialog.vue';

vi.mock('../api/applications');
vi.mock('../api/my');
vi.mock('../api/public');
vi.mock('../api/references');
vi.mock('../stores/auth', () => ({ useAuthStore: () => ({ user: { name: 'Guru', email: 'guru@smk.test' } }) }));
vi.mock('../stores/toast', () => ({ useToastStore: () => ({ success: vi.fn() }) }));

const quota = {
  id: 7, division: { name: 'Produksi' }, workshop: null, majors: [{ id: 2, name: 'Teknik Mesin' }],
  jumlah: 3, sisa: 2, periodeMulai: '2026-12-01', periodeSelesai: '2027-03-01', batasPendaftaran: '2026-11-30',
};

async function open() {
  listQuotas.mockResolvedValue({ items: [quota] });
  getInstitution.mockResolvedValue({ school: { name: 'SMK Contoh', city: 'Karawang', mouAktif: true } });
  listMajors.mockResolvedValue({ items: [{ id: 1, name: 'Akuntansi' }, { id: 2, name: 'Teknik Mesin' }, { id: 3, name: 'Teknik Elektro' }] });
  const wrapper = mount(SchoolApplicationDialog, {
    props: { open: true },
    global: { stubs: { BaseDialog: { template: '<div><slot /><slot name="footer" /></div>' }, FileField: true } },
  });
  await flushPromises();
  return wrapper;
}
const majorSelect = (wrapper) => wrapper.find('#s-0-majorId select, select#s-0-majorId');

// Semua jurusan boleh didaftarkan ke semua program (permintaan klien 2026-11-20); jurusan utama di kelompok teratas.
describe('pilihan jurusan siswa', () => {
  it('sebelum program dipilih, semua jurusan tampil tanpa kelompok', async () => {
    const wrapper = await open();
    expect(majorSelect(wrapper).findAll('optgroup')).toHaveLength(0);
    expect(majorSelect(wrapper).findAll('option:not([disabled])').map((o) => o.text())).toEqual(['Akuntansi', 'Teknik Mesin', 'Teknik Elektro']);
  });

  it('setelah program dipilih, jurusan utama di atas dan jurusan lain tetap bisa dipilih', async () => {
    const wrapper = await open();
    await wrapper.findAll('select')[0].setValue(7);
    const groups = majorSelect(wrapper).findAll('optgroup');
    expect(groups.map((g) => [g.attributes('label'), g.findAll('option').map((o) => o.text())])).toEqual([
      ['Jurusan utama program ini', ['Teknik Mesin']],
      ['Jurusan lain', ['Akuntansi', 'Teknik Elektro']],
    ]);
    expect(wrapper.text()).toContain('Teknik Mesin. Jurusan lain tetap bisa didaftarkan.');
  });
});
