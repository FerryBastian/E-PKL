import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { listDivisions, listWorkshops } from '../../api/references';
import { deleteUser, listUsers } from '../../api/users';
import { useAuthStore } from '../../stores/auth';
import UsersView from './UsersView.vue';

const route = reactive({ name: 'pengguna', query: {}, matched: [{ name: 'pengguna' }] });
const push = vi.fn();
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push, replace: push }) }));
vi.mock('../../api/references');
vi.mock('../../api/users');

const users = [
  { id: 1, name: 'Admin', email: 'admin@test', role: 'admin', isActive: true, lastLoginAt: '2026-11-10T01:00:00Z' },
  { id: 9, name: 'Salah Pilih', email: 'salah@gmail.com', role: 'mahasiswa', isActive: true, lastLoginAt: '2026-11-10T01:00:00Z' },
];

async function open() {
  setActivePinia(createPinia());
  useAuthStore().user = { id: 1, role: 'admin', company: { kode: 'dtech', namaSingkat: 'DTECH' }, companies: [] };
  const wrapper = mount(UsersView, { attachTo: document.body, global: { stubs: { RouterLink: { props: ['to'], template: '<a><slot /></a>' } } } });
  await flushPromises();
  return wrapper;
}
const button = (root, label) => root.findAll('button').find((b) => b.text() === label);
const editRow = async (wrapper, email) => {
  const row = wrapper.findAll('tr').find((tr) => tr.text().includes(email));
  await button(row, 'Ubah').trigger('click');
};

beforeEach(() => {
  vi.clearAllMocks();
  route.query = {};
  HTMLDialogElement.prototype.showModal = vi.fn(function show() { this.open = true; });
  HTMLDialogElement.prototype.close = vi.fn(function hide() { this.open = false; });
  listUsers.mockResolvedValue({ items: users, meta: { total: 2 } });
  listDivisions.mockResolvedValue({ items: [] });
  listWorkshops.mockResolvedValue({ items: [] });
});

// Hapus permanen (2026-11-11): hanya lewat dialog Ubah akun, tidak untuk akun sendiri, dan penolakan server ditampilkan.
describe('hapus akun permanen', () => {
  it('akun sendiri tidak punya tombol Hapus akun', async () => {
    const wrapper = await open();
    await editRow(wrapper, 'admin@test');
    expect(button(wrapper, 'Hapus akun')).toBeUndefined();
    wrapper.unmount();
  });

  it('konfirmasi menghapus akun lalu memuat ulang daftar', async () => {
    deleteUser.mockResolvedValue(null);
    const wrapper = await open();
    await editRow(wrapper, 'salah@gmail.com');
    await button(wrapper, 'Hapus akun').trigger('click');
    expect(wrapper.text()).toContain('mulai dari awal sebagai akun baru');
    await button(wrapper, 'Hapus permanen').trigger('click');
    await flushPromises();
    expect(deleteUser).toHaveBeenCalledWith(9);
    expect(listUsers).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });

  it('akun yang punya data PKL: pesan server tampil dan dialog tetap terbuka', async () => {
    deleteUser.mockRejectedValue(new Error('Akun ini tidak bisa dihapus karena sudah punya data chat. Nonaktifkan akun ini sebagai gantinya.'));
    const wrapper = await open();
    await editRow(wrapper, 'salah@gmail.com');
    await button(wrapper, 'Hapus akun').trigger('click');
    await button(wrapper, 'Hapus permanen').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Nonaktifkan akun ini sebagai gantinya.');
    expect(listUsers).toHaveBeenCalledTimes(1);
    wrapper.unmount();
  });
});
