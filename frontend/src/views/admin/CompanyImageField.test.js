import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiBlob } from '../../api/client';
import { removeCompanyImage, uploadCompanyImage } from '../../api/companies';
import CompanyImageField from './CompanyImageField.vue';

vi.mock('../../api/client');
vi.mock('../../api/companies');

beforeEach(() => {
  vi.clearAllMocks();
  apiBlob.mockResolvedValue(new Blob(['x'], { type: 'image/png' }));
  URL.createObjectURL = vi.fn(() => 'blob:pratinjau');
  URL.revokeObjectURL = vi.fn();
});

describe('gambar sertifikat di Identitas', () => {
  it('tanpa gambar menampilkan keterangan; memilih file mengunggahnya lalu memberi tahu induk', async () => {
    uploadCompanyImage.mockResolvedValue({ capFileId: 9 });
    const wrapper = mount(CompanyImageField, { props: { jenis: 'cap', label: 'Cap perusahaan', fileId: null } });
    expect(wrapper.text()).toContain('Belum diunggah');
    expect(wrapper.findAll('button').map((b) => b.text())).toEqual(['Unggah']);
    const file = new File(['png'], 'cap.png', { type: 'image/png' });
    const input = wrapper.find('input[type="file"]');
    Object.defineProperty(input.element, 'files', { value: [file] });
    await input.trigger('change');
    await flushPromises();
    expect(uploadCompanyImage).toHaveBeenCalledWith('cap', file);
    expect(wrapper.emitted('saved')).toEqual([[{ capFileId: 9 }]]);
  });

  it('gambar yang ada tampil sebagai pratinjau dan bisa dihapus; galat tampil di tempat', async () => {
    removeCompanyImage.mockRejectedValue(new Error('Koneksi terputus.'));
    const wrapper = mount(CompanyImageField, { props: { jenis: 'logo', label: 'Logo', fileId: 4 } });
    await flushPromises();
    expect(apiBlob).toHaveBeenCalledWith('/files/4');
    expect(wrapper.find('img').attributes('src')).toBe('blob:pratinjau');
    await wrapper.findAll('button').find((b) => b.text() === 'Hapus').trigger('click');
    await flushPromises();
    expect(removeCompanyImage).toHaveBeenCalledWith('logo');
    expect(wrapper.find('[role="alert"]').text()).toBe('Koneksi terputus.');
  });
});
