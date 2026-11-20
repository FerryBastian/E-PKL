import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addApplicantByHrd } from '../../api/requests';
import { listMajors } from '../../api/references';
import { listSchools } from '../../api/schools';
import AddApplicantDialog from './AddApplicantDialog.vue';

vi.mock('../../api/requests');
vi.mock('../../api/references');
vi.mock('../../api/schools');
vi.mock('../../stores/toast', () => ({ useToastStore: () => ({ success: vi.fn() }) }));

const request = { id: 4, jumlah: 5, majors: [{ id: 1, name: 'Teknik Mesin' }] };
async function open() {
  listMajors.mockResolvedValue({ items: [{ id: 1, name: 'Teknik Mesin' }, { id: 2, name: 'Akuntansi' }] });
  listSchools.mockResolvedValue({ items: [{ id: 9, name: 'SMK Asal', city: 'Salatiga' }] });
  const wrapper = mount(AddApplicantDialog, {
    props: { open: true, request },
    global: { stubs: { BaseDialog: { template: '<div><slot /><slot name="footer" /></div>' }, FileField: true, FilterCombobox: true } },
  });
  await flushPromises();
  return wrapper;
}

beforeEach(() => vi.clearAllMocks());

// HRD mendaftarkan pelamar di program yang sudah ditutup (persetujuan klien 2026-11-20).
describe('tambah peserta di program tertutup', () => {
  it('menjelaskan kuota bertambah satu, menonjolkan jurusan utama, dan mengirim isian', async () => {
    addApplicantByHrd.mockResolvedValue({ id: 30 });
    const wrapper = await open();
    expect(wrapper.text()).toContain('Kuotanya bertambah satu, dari 5 menjadi 6, khusus untuk pelamar ini.');
    expect(wrapper.findAll('optgroup').map((g) => g.attributes('label'))).toEqual(['Jurusan utama program ini', 'Jurusan lain']);
    const vm = wrapper.vm.$.setupState;
    Object.assign(vm.form, { nama: 'Dimas', schoolId: 9, majorId: 2, nisnNim: '0099887766', email: 'dimas@uji.test', phone: '0812', suratFileId: 5 });
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(addApplicantByHrd).toHaveBeenCalledWith(4, { nama: 'Dimas', schoolId: 9, majorId: 2, nisnNim: '0099887766', email: 'dimas@uji.test', phone: '0812', suratFileId: 5 });
    expect(wrapper.emitted('saved')).toHaveLength(1);
  });
});
