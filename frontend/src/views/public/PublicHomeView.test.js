import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import PublicHomeView from './PublicHomeView.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ hash: '' }) }));
vi.mock('../../api/public', () => ({
  listQuotas: vi.fn().mockResolvedValue({ items: [] }),
  listPublicDivisions: vi.fn().mockResolvedValue([]),
}));
vi.mock('../../stores/company', () => ({ useCompanyStore: () => ({ profile: { name: 'PT Contoh' } }) }));

const RouterLink = { props: ['to'], template: '<a :data-hash="to.hash" :data-to="to.name"><slot /></a>' };

async function render() {
  const wrapper = mount(PublicHomeView, { global: { stubs: { RouterLink, SectionPhoto: true, QuotaCarousel: true } } });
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
