import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { listQuotas } from '../../api/public';
import PublicHomeView from './PublicHomeView.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ hash: '' }) }));
vi.mock('../../api/public', () => ({
  listQuotas: vi.fn().mockResolvedValue({ items: [] }),
  listPublicDivisions: vi.fn().mockResolvedValue([]),
}));
const DTECH = { kode: 'dtech', namaSingkat: 'DTECH' };
const BMI = { kode: 'bmi', namaSingkat: 'BMI' };
vi.mock('../../stores/company', () => ({
  useCompanyStore: () => ({
    companies: {
      state: 'ready',
      items: [
        { ...DTECH, nama: 'PT DTech Inovasi Indonesia', alamat: 'Jl Nusantara 18', mapsUrl: null, lowonganDibuka: 2 },
        { ...BMI, nama: 'PT Bakti Maju Inovasi', alamat: 'Jl. Hasanudin', mapsUrl: null, lowonganDibuka: 0 },
      ],
    },
    loadCompanies: () => Promise.resolve(),
  }),
}));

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

  // Sejak 2026-11-19 (permintaan klien) halaman publik menyebut nama lengkap perusahaan, bukan singkatan.
  it('satu beranda untuk semua perusahaan: judul menyebut nama lengkap keduanya, alamat hanya di detail lowongan', async () => {
    const wrapper = await render();
    expect(wrapper.find('#judul-hero').text().replace(/\u00a0/g, ' ')).toBe('Praktik Kerja Lapangan di PT DTech Inovasi Indonesia dan PT Bakti Maju Inovasi');
    expect(wrapper.text()).not.toContain('Jl. Hasanudin');
  });

  // Sejak 2026-11-11 mahasiswa aktif boleh melamar sendiri; siswa SMK/SMA tetap didaftarkan sekolahnya.
  it('menjelaskan dua jalur: siswa lewat sekolah, mahasiswa bisa melamar sendiri', async () => {
    const wrapper = await render();
    expect(wrapper.find('#judul-jalur').text()).toBe('Siapa yang bisa mendaftar');
    expect(wrapper.find('#judul-hero').element.parentElement.textContent).toContain('Siswa didaftarkan oleh sekolahnya, mahasiswa bisa mendaftar sendiri.');
    expect(wrapper.text()).not.toContain('Hanya sekolah atau kampus');
  });

  // Kalimat ringkasan hero dari pengguna (2026-11-16): "program PKL" dan "kuota peserta", bukan "lowongan" dan "kursi".
  it('ringkasan hero menyebut jumlah program PKL, kuota peserta yang terbuka, dan pendaftaran terdekat', async () => {
    const quota = (id, sisa, batasPendaftaran) => ({
      id, sisa, jumlah: sisa, batasPendaftaran, periodeMulai: '2026-12-01', periodeSelesai: '2027-03-01', company: DTECH,
      division: { name: 'Produksi' }, workshop: { name: 'WS Perakitan' }, majors: [{ id: 1, name: 'Teknik Mesin' }],
    });
    listQuotas.mockResolvedValueOnce({ items: [quota(1, 9, '2026-11-19'), quota(2, 5, '2026-11-20')] });
    const text = (await render()).find('#judul-hero').element.parentElement.textContent.replace(/\s+/g, ' ');
    expect(text).toContain('Saat ini tersedia 2 program PKL dengan total 14 kuota peserta yang masih terbuka.');
    expect(text).toContain('Periode pendaftaran terdekat akan ditutup pada Kamis, 19 November 2026.');
  });

  it('tidak mensyaratkan kerja sama, karena instansi tanpa MOU boleh mendaftar', async () => {
    expect((await render()).text()).not.toContain('sudah bekerja sama');
  });

  it('setiap jalur punya tombol masuknya sendiri, dengan bahasa umum', async () => {
    const wrapper = await render();
    expect(wrapper.findAll('#jalur a[data-to="masuk"]').map((a) => a.text())).toEqual(['Masuk sebagai sekolah/kampus', 'Masuk sebagai siswa atau mahasiswa']);
    expect(wrapper.find('#jalur').text()).not.toContain('instansi');
  });

  it('tanya jawab dibuka dengan pertanyaan siswa soal mendaftar sendiri', async () => {
    expect((await render()).find('#tanya summary').text()).toBe('Bisakah saya mendaftar sendiri?');
  });

  // Alur pendaftaran (permintaan klien 2026-11-16: tampilan lebih menarik): tujuh langkah dalam tiga fase, nomor tetap
  // bersambung 1 sampai 7, dan hanya fase pertama (yang dikerjakan pendaftar) berwarna penuh.
  it('alur pendaftaran: tiga fase berisi tujuh langkah bernomor bersambung, fase pertama disorot', async () => {
    const wrapper = await render();
    const phases = wrapper.findAll('#alur [data-fase]');
    expect(phases.map((p) => p.find('h3').text())).toEqual(['Mendaftar', 'Seleksi', 'Mulai PKL']);
    expect(phases.map((p) => p.findAll('h4').length)).toEqual([2, 2, 3]);
    expect(phases.map((p) => p.find('ol').attributes('start'))).toEqual(['1', '3', '5']);
    expect(wrapper.findAll('#alur h4').map((h) => h.text())).toEqual([
      'Ajukan pendaftaran', 'Nomor registrasi', 'Interview', 'Surat balasan', 'Lengkapi data diri', 'Pembekalan', 'PKL berjalan',
    ]);
    expect(phases.map((p) => p.classes().includes('bg-primer'))).toEqual([true, false, false]);
  });
});

describe('lowongan di HP', () => {
  const quotas = (n) => Array.from({ length: n }, (_, i) => ({
    id: i + 1, company: i % 2 ? BMI : DTECH, jumlah: 2, sisa: 1, majors: [{ id: 1, name: 'Teknik Mesin' }], division: { name: i % 2 ? 'Logistik' : 'Produksi' }, workshop: null,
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
    const more = wrapper.findAll('#lowongan button').find((b) => b.text() === 'Tampilkan 3 program PKL lainnya');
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

  it('pilihan Perusahaan hanya menyisakan lowongan perusahaan itu, dan setiap lowongan "Segera ditutup" bertanda perusahaannya', async () => {
    asPhone(true);
    listQuotas.mockResolvedValueOnce({ items: quotas(6) });
    const wrapper = await render();
    expect(wrapper.findAll('[aria-labelledby="judul-tenggat"] li').map((li) => li.find('a > span > span').text())).toEqual(['DTECH', 'BMI', 'DTECH']);
    const choices = wrapper.findAll('#lowongan [role="group"] button');
    expect(choices.map((c) => c.text())).toEqual(['Semua 6 program PKL', 'PT DTech Inovasi Indonesia 3 program PKL', 'PT Bakti Maju Inovasi 3 program PKL']);
    await choices[2].trigger('click');
    expect(wrapper.find('#lowongan [role="group"] [aria-pressed="true"]').text()).toBe('PT Bakti Maju Inovasi 3 program PKL');
    expect(wrapper.find('#lowongan [aria-live]').text()).toBe('3 dari 6 program PKL cocok dengan filter.');
  });
});
