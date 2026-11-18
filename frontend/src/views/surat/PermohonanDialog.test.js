import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { generateLetter } from '../../api/letters';
import { listRequests } from '../../api/requests';
import { listSchools } from '../../api/schools';
import PermohonanDialog from './PermohonanDialog.vue';

vi.mock('../../api/letters');
vi.mock('../../api/requests');
vi.mock('../../api/schools');

const quota = (id, nomor, division, workshop, extra = {}) => ({
  id, nomor, status: 'dibuka', jumlah: 2, division: { name: division }, workshop: workshop ? { name: workshop } : null,
  majors: [{ id: 1, name: 'Teknik Mesin' }], periodeMulai: '2026-12-01', periodeSelesai: '2027-03-31', ...extra,
});

async function open() {
  listSchools.mockResolvedValue({ items: [{ id: 7, name: 'SMK N 1 Kaliwungu' }] });
  listRequests.mockResolvedValue({
    items: [
      quota(1, 'REQ-2026-0008', 'ASSEMBLY PART', 'WORKSHOP NOBOREJO'),
      quota(2, 'REQ-2026-0015', 'OP CNC', 'WORKSHOP NOBOREJO', { status: 'disetujui', jumlah: 3, periodeMulai: '2026-11-20', periodeSelesai: '2027-02-28' }),
      quota(3, 'REQ-2026-0020', 'ANODIZE', null, { periodeSelesai: '2027-05-31' }),
      quota(5, 'REQ-2026-0022', 'ASSEMBLY PART', 'WORKSHOP BENER', { jumlah: 1 }),
      quota(4, 'REQ-2026-0021', 'PRODUKSI', null, { status: 'diajukan' }),
    ],
  });
  const wrapper = mount(PermohonanDialog, { props: { open: true }, attachTo: document.body });
  await flushPromises();
  return wrapper;
}

// Surat permohonan untuk beberapa kuota sekaligus (permintaan pengguna 2026-11-16).
describe('PermohonanDialog', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn(function show() { this.open = true; });
    HTMLDialogElement.prototype.close = vi.fn(function hide() { this.open = false; });
  });

  it('kuota tampil sebagai ceklis per divisi, hanya yang Disetujui atau Dibuka, urut menurut divisi lalu workshop', async () => {
    const wrapper = await open();
    expect(wrapper.findAll('[data-kuota] input[type="checkbox"]')).toHaveLength(4);
    expect(wrapper.findAll('[data-grup] [data-divisi]').map((el) => el.text())).toEqual(['ANODIZE', 'ASSEMBLY PART', 'OP CNC']);
    expect(wrapper.findAll('[data-grup]')[1].findAll('[data-kuota]').map((row) => row.text())).toEqual([
      expect.stringContaining('WORKSHOP BENER'), expect.stringContaining('WORKSHOP NOBOREJO'),
    ]);
    expect(wrapper.text()).not.toContain('REQ-2026-0021');
  });

  it('mencentang nama divisi memilih semua kuotanya, dan kotaknya setengah bila baru sebagian', async () => {
    const wrapper = await open();
    const assembly = wrapper.findAll('[data-grup]')[1];
    const head = assembly.find('label input');
    await head.setValue(true);
    expect(assembly.findAll('[data-kuota] input').map((i) => i.element.checked)).toEqual([true, true]);
    await assembly.findAll('[data-kuota] input')[0].setValue(false);
    expect(head.element.indeterminate).toBe(true);
    await head.trigger('change');
    expect(assembly.findAll('[data-kuota] input').map((i) => i.element.checked)).toEqual([true, true]);
  });

  it('pratinjau mengikuti kuota yang dicentang: baris per divisi, jumlah peserta, dan periode gabungan', async () => {
    const wrapper = await open();
    expect(wrapper.find('[data-pratinjau]').text()).toContain('Belum ada kebutuhan dipilih');
    const check = async (nomor) => {
      const row = wrapper.findAll('[data-kuota]').find((r) => r.text().includes(nomor));
      await row.find('input').setValue(true);
    };
    await check('REQ-2026-0008');
    await check('REQ-2026-0015');
    const preview = wrapper.find('[data-pratinjau]');
    const rows = preview.findAll('tbody tr').map((tr) => tr.findAll('td'));
    expect(rows.map((td) => [td[0].text(), ...td[1].findAll('span').map((x) => x.text()), td[2].text(), td[3].text()])).toEqual([
      ['1', 'ASSEMBLY PART', 'WORKSHOP NOBOREJO', '2 orang', 'Teknik Mesin'],
      ['2', 'OP CNC', 'WORKSHOP NOBOREJO', '3 orang', 'Teknik Mesin'],
    ]);
    expect(preview.text()).toContain('20 Nov 2026 sampai 31 Mar 2027');
    expect(wrapper.text()).toContain('2 kebutuhan, 5 peserta');
  });

  it('mengirim semua kuota yang dicentang dalam satu surat, urut seperti pratinjau', async () => {
    generateLetter.mockResolvedValue({ message: 'Surat dibuat sebagai draft.' });
    const wrapper = await open();
    wrapper.vm.form.schoolId = 7;
    for (const row of wrapper.findAll('[data-kuota]')) await row.find('input').setValue(true);
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(generateLetter).toHaveBeenCalledWith({ type: 'permohonan', schoolId: 7, requestIds: [3, 5, 1, 2] });
    expect(wrapper.emitted('created')).toHaveLength(1);
  });

  it('menolak dengan pesan bila sekolah atau kuota belum dipilih', async () => {
    const wrapper = await open();
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(generateLetter).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Pilih sekolah tujuan dan minimal satu kebutuhan PKL.');
  });
});
