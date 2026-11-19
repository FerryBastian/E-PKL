import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import QuotaCard from './QuotaCard.vue';

const auth = vi.hoisted(() => ({ hasRole: vi.fn() }));
vi.mock('../stores/auth', () => ({ useAuthStore: () => auth }));

const quota = {
  id: 7, division: { name: 'Produksi' }, workshop: { name: 'WS Perakitan' }, majors: [{ id: 1, name: 'Teknik Mesin' }],
  jumlah: 3, sisa: 2, periodeMulai: '2026-12-01', periodeSelesai: '2027-03-01', batasPendaftaran: '2026-11-20',
};
const RouterLink = { props: ['to'], template: '<a :data-to="to.name"><slot /></a>' };
const render = (q = quota) => mount(QuotaCard, { props: { quota: q }, global: { stubs: { RouterLink } } });
const actions = (wrapper) => wrapper.findAll('.border-t a, .border-t button');

describe('QuotaCard', () => {
  beforeEach(() => { auth.hasRole.mockReset(); auth.user = null; });

  it('pengunjung hanya melihat detail, tanpa ajakan mendaftar', () => {
    auth.hasRole.mockReturnValue(false);
    expect(actions(render()).map((el) => el.text())).toEqual(['Lihat detail']);
  });

  const as = (role) => auth.hasRole.mockImplementation((...roles) => roles.includes(role));

  it('instansi yang sudah masuk mendapat Daftar sebagai aksi utama', async () => {
    as('pemohon');
    const wrapper = render();
    expect(actions(wrapper).map((el) => el.text())).toEqual(['Daftar', 'Lihat detail']);
    await actions(wrapper)[0].trigger('click');
    expect(wrapper.emitted('apply')[0]).toEqual([quota]);
  });

  // Jalur mahasiswa (2026-11-11): tombol Lamar, dan sasaran kuota tampil bila bukan untuk semua.
  it('mahasiswa mendapat Lamar; kuota bersasaran menyebut untuk siapa', async () => {
    as('mahasiswa');
    const wrapper = render({ ...quota, sasaran: 'mahasiswa' });
    expect(actions(wrapper).map((el) => el.text())).toEqual(['Lamar', 'Lihat detail']);
    expect(wrapper.find('dl').text()).toContain('Untuk Mahasiswa');
    as('pemohon');
    expect(render({ ...quota, sasaran: 'semua' }).text()).not.toContain('Untuk');
  });

  it('mahasiswa yang lamarannya masih diproses tidak mendapat Lamar; Lihat detail menjadi aksi utama', () => {
    as('mahasiswa');
    auth.user = { role: 'mahasiswa', lamaranAktif: { noRegistrasi: 'REG-2026-0016' } };
    expect(actions(render({ ...quota, sasaran: 'mahasiswa' })).map((el) => el.text())).toEqual(['Lihat detail']);
  });

  it('mahasiswa yang jurusannya tidak dibuka mendapat alasannya, bukan tombol Lamar (audit 2026-11-19)', () => {
    as('mahasiswa');
    auth.user = { role: 'mahasiswa', jurusanId: 9 };
    const wrapper = render();
    expect(actions(wrapper).map((el) => el.text())).toEqual(['Lihat detail']);
    expect(wrapper.text()).toContain('Jurusan Anda tidak dibuka di program ini. Jurusan yang dibuka: Teknik Mesin.');
    auth.user = { role: 'mahasiswa', jurusanId: 1 };
    expect(actions(render()).map((el) => el.text())).toEqual(['Lamar', 'Lihat detail']);
  });
});
