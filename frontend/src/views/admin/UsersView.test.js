import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { listDivisions, listWorkshops } from '../../api/references';
import { deleteUser, listUsers, updateUser } from '../../api/users';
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

// Satu penempatan (divisi dan workshop) hanya punya satu PIC Divisi aktif (keputusan pengguna 2026-11-14).
describe('akun Divisi: satu PIC per divisi dan workshop', () => {
  const pic = { id: 5, name: 'PIC Perakitan', email: 'pic@test', role: 'divisi', divisionId: 1, workshopId: 10, isActive: true, division: { id: 1, name: 'Produksi' }, workshop: { id: 10, name: 'WS Perakitan' } };

  beforeEach(() => {
    listUsers.mockResolvedValue({ items: [...users, pic], meta: { total: 3 } });
    listDivisions.mockResolvedValue({ items: [{ id: 1, name: 'Produksi' }] });
    listWorkshops.mockResolvedValue({ items: [{ id: 10, name: 'WS Perakitan', divisionId: 1 }, { id: 11, name: 'WS Las', divisionId: 1 }] });
  });

  it('petunjuk workshop menyebut satu PIC per penempatan dan PIC tingkat divisi', async () => {
    const wrapper = await open();
    await editRow(wrapper, 'pic@test');
    expect(wrapper.text()).toContain('hanya punya satu PIC aktif');
    expect(wrapper.text()).toContain('Tidak terikat workshop (PIC tingkat divisi)');
    wrapper.unmount();
  });

  it('penolakan karena penempatan sudah dipegang PIC lain tampil di isian workshop dan dialog tetap terbuka', async () => {
    updateUser.mockRejectedValue(Object.assign(new Error('Sudah ada PIC aktif'), {
      details: [{ field: 'workshopId', message: 'Sudah ada PIC aktif untuk Divisi Produksi, workshop WS Las: PIC Las (las@test).' }],
    }));
    const wrapper = await open();
    await editRow(wrapper, 'pic@test');
    await button(wrapper, 'Simpan akun').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Sudah ada PIC aktif untuk Divisi Produksi, workshop WS Las: PIC Las (las@test).');
    expect(wrapper.find('dialog[open]').exists()).toBe(true);
    wrapper.unmount();
  });
});

// Kolom seperti Kelola Akun E-PROC (permintaan pengguna 2026-11-18).
describe('kolom daftar pengguna', () => {
  const karyawan = [
    { id: 21, name: 'Maya Lestari', email: 'maya.lestari@karyawan.test', role: 'hrd', isActive: true, lastLoginAt: '2026-11-10T01:00:00Z', dbisId: 'DT-1001', dbisUsername: 'maya.hrd', dbisDivisi: 'HRD', jabatan: 'Staff HRD' },
    { id: 22, name: 'Tanpa Email', email: 'dt-1009@karyawan.invalid', role: 'divisi', isActive: false, lastLoginAt: null, dbisId: 'DT-1009', dbisUsername: null, dbisDivisi: 'WELDING', jabatan: 'Supervisor', division: { name: 'WELDING' }, workshop: { name: 'WORKSHOP BENER' } },
    { id: 23, name: 'Admin Manual', email: 'admin.manual@uji.test', role: 'admin', isActive: true, lastLoginAt: null },
  ];
  const rowOf = (wrapper, name) => wrapper.findAll('tbody tr').find((tr) => tr.text().includes(name));
  // Teks tiap sel: elemen anak dipisah spasi, karena di layar nama dan username tampil di baris terpisah.
  const cellText = (td) => (td.element.children.length ? [...td.element.children].map((el) => el.textContent.replace(/\s+/g, ' ').trim()).join(' ') : td.text().replace(/\s+/g, ' ').trim());

  it('nama dengan username DBIS atau email, peran, divisi atau instansi, terakhir masuk, dan status', async () => {
    listUsers.mockResolvedValue({ items: karyawan, meta: { total: 3 } });
    const wrapper = await open();
    expect(wrapper.findAll('thead th').map((th) => th.text().replace(', urutkan', '').trim()))
      .toEqual(['No', 'Nama', 'Peran', 'Divisi atau instansi', 'Terakhir masuk', 'Status', 'Aksi']);
    const maya = rowOf(wrapper, 'Maya Lestari').findAll('td').map((td) => cellText(td));
    expect(maya[1]).toBe('Maya Lestari maya.hrd');
    expect(maya[2]).toContain('Karyawan DBIS, Staff HRD');
    expect(maya[3]).toBe('HRD');
    expect(maya[4]).toBe('10 Nov 2026, 08.00 WIB');
    expect(maya[5]).toBe('Aktif');
    const tanpa = rowOf(wrapper, 'Tanpa Email').findAll('td').map((td) => cellText(td));
    expect(tanpa[1]).toBe('Tanpa Email');
    expect(tanpa[3]).toBe('WELDING, WORKSHOP BENER');
    expect(tanpa[4]).toBe('Belum pernah');
    expect(tanpa[5]).toBe('Nonaktif');
    const manual = rowOf(wrapper, 'Admin Manual').findAll('td').map((td) => cellText(td));
    expect(manual[1]).toBe('Admin Manual admin.manual@uji.test');
    expect(manual[3]).toBe('—Tidak ada');
    wrapper.unmount();
  });

  it('Nama dan Terakhir masuk bisa diurutkan lewat query urut; Terakhir masuk mulai dari yang terbaru', async () => {
    const wrapper = await open();
    expect(listUsers).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'name' }));
    const header = (label) => wrapper.findAll('thead th').find((th) => th.text().startsWith(label));
    expect(header('Nama').attributes('aria-sort')).toBe('ascending');
    expect(header('Terakhir masuk').attributes('aria-sort')).toBe('none');
    await header('Terakhir masuk').find('button').trigger('click');
    expect(push).toHaveBeenLastCalledWith({ query: { urut: '-lastLoginAt' } });
    await header('Nama').find('button').trigger('click');
    expect(push).toHaveBeenLastCalledWith({ query: { urut: '-name' } });
    wrapper.unmount();

    route.query = { urut: '-lastLoginAt' };
    const sorted = await open();
    expect(listUsers).toHaveBeenLastCalledWith(expect.objectContaining({ sort: '-lastLoginAt' }));
    const last = sorted.findAll('thead th').find((th) => th.text().startsWith('Terakhir masuk'));
    expect(last.attributes('aria-sort')).toBe('descending');
    await last.find('button').trigger('click');
    expect(push).toHaveBeenLastCalledWith({ query: { urut: 'lastLoginAt' } });
    sorted.unmount();
  });

  it('saringan status dikirim sebagai isActive', async () => {
    route.query = { status: 'nonaktif' };
    const wrapper = await open();
    expect(listUsers).toHaveBeenLastCalledWith(expect.objectContaining({ isActive: 'false' }));
    wrapper.unmount();
  });
});
