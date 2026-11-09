import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { listQuotas } from '../../api/public';
import PublicHomeView from './PublicHomeView.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ hash: '' }) }));
vi.mock('../../api/public', () => ({
  listQuotas: vi.fn().mockResolvedValue({ items: [] }),
  listPublicDivisions: vi.fn().mockResolvedValue([]),
}));
vi.mock('../../stores/company', () => ({ useCompanyStore: () => ({ profile: { name: 'PT Contoh' } }) }));

const RouterLink = { props: ['to'], template: '<a :data-hash="to.hash" :data-to="to.name"><slot /></a>' };

async function render() {
  const wrapper = mount(PublicHomeView, { global: { stubs: { RouterLink, SectionPhoto: true, QuotaCarousel: true, QuotaList: { props: ['items'], template: '<ol data-daftar><li v-for="q in items" :key="q.id" /></ol>' } } } });
  await flushPromises();
  return wrapper;
}

describe('beranda publik', () => {
  it('menjelaskan siapa yang mendaftar tepat setelah hero', async () => {
    const ids = (await render()).findAll('section[id]').map((s) => s.attributes('id'));
    expect(ids).toEqual(['jalur', 'lowongan', 'divisi', 'alur', 'ketentuan', 'tanya']);
  });

  it('menegaskan hanya instansi yang bisa mendaftar', async () => {
    const wrapper = await render();
    expect(wrapper.find('#judul-jalur').text()).toBe('Hanya sekolah atau kampus yang bisa mendaftar');
    expect(wrapper.find('#judul-hero').element.parentElement.textContent).toContain('Pendaftaran dilakukan oleh sekolah atau kampus');
  });

  it('tidak mensyaratkan kerja sama, karena instansi tanpa MOU boleh mendaftar', async () => {
    expect((await render()).text()).not.toContain('sudah bekerja sama');
  });

  it('sisi siswa tidak mengajak melakukan pendaftaran', async () => {
    const wrapper = await render();
    expect(wrapper.find('#jalur').text()).not.toContain('Pilih lowongan dulu');
    expect(wrapper.find('#jalur a[data-to="masuk"]').text()).toBe('Masuk sebagai instansi');
  });

  it('tanya jawab dibuka dengan pertanyaan siswa soal mendaftar sendiri', async () => {
    expect((await render()).find('#tanya summary').text()).toBe('Saya siswa. Bisakah saya mendaftar sendiri?');
  });
});

describe('lowongan di HP', () => {
  const quotas = (n) => Array.from({ length: n }, (_, i) => ({
    id: i + 1, jumlah: 2, sisa: 1, majors: [{ id: 1, name: 'Teknik Mesin' }], division: { name: i % 2 ? 'Logistik' : 'Produksi' }, workshop: null,
    periodeMulai: '2027-01-01', periodeSelesai: '2027-06-01', batasPendaftaran: '2099-12-01',
  }));
  const asPhone = (matches) => { window.matchMedia = () => ({ matches, addEventListener() {}, removeEventListener() {} }); };
  afterEach(() => { delete window.matchMedia; });

  it('mengganti slider dengan daftar berisi tiga lowongan lebih dulu', async () => {
    asPhone(true);
    listQuotas.mockResolvedValueOnce({ items: quotas(6) });
    const wrapper = await render();
    expect(wrapper.find('[data-daftar]').exists()).toBe(true);
    expect(wrapper.find('quota-carousel-stub').exists()).toBe(false);
    expect(wrapper.findAll('[data-daftar] li')).toHaveLength(3);
  });

  it('menampilkan sisanya di tempat, lalu menawarkan halaman semua lowongan', async () => {
    asPhone(true);
    listQuotas.mockResolvedValueOnce({ items: quotas(6) });
    const wrapper = await render();
    const more = wrapper.findAll('#lowongan button').find((b) => b.text() === 'Tampilkan 3 lowongan lainnya');
    await more.trigger('click');
    expect(wrapper.findAll('[data-daftar] li')).toHaveLength(6);
    expect(wrapper.findAll('#lowongan button').some((b) => b.text().startsWith('Tampilkan'))).toBe(false);
  });

  it('tiga lowongan atau kurang tidak memunculkan tombol tampilkan', async () => {
    asPhone(true);
    listQuotas.mockResolvedValueOnce({ items: quotas(3) });
    const wrapper = await render();
    expect(wrapper.findAll('#lowongan button').some((b) => b.text().startsWith('Tampilkan'))).toBe(false);
  });

  it('di layar lebar slider tetap dipakai', async () => {
    asPhone(false);
    listQuotas.mockResolvedValueOnce({ items: quotas(6) });
    const wrapper = await render();
    expect(wrapper.find('quota-carousel-stub').exists()).toBe(true);
    expect(wrapper.find('[data-daftar]').exists()).toBe(false);
  });
});
