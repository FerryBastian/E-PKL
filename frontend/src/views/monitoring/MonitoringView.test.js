import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { dashboardSummary } from '../../api/dashboard';
import MonitoringView from './MonitoringView.vue';

vi.mock('../../api/dashboard');

const RouterLink = { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' };
const rows = (pairs) => Object.entries(pairs).map(([status, total]) => ({ status, total }));
const place = (division, workshop) => ({ division: { name: division }, workshop: workshop ? { name: workshop } : null });
const unit = (extra) => ({ aktif: 0, siapMulai: 0, selesai: 0, akanSelesai: 0, kursiSisa: 0, pelamar: 0, ...extra });

const summary = (extra = {}) => ({
  tanggal: '2026-11-14',
  kuota: {
    pengajuan: 2, jumlah: 5, terisi: 1, sisa: 4,
    items: [
      { id: 1, nomor: 'REQ-2026-0011', jumlah: 3, terisi: 1, batasPendaftaran: '2026-11-17', ...place('Integrator Electrical', 'WORKSHOP NOBOREJO') },
      { id: 2, nomor: 'REQ-2026-0012', jumlah: 2, terisi: 0, batasPendaftaran: '2026-12-30', ...place('OP CNC', null) },
    ],
  },
  kebutuhan: rows({ draft: 0, diajukan: 1, perlu_revisi: 1, disetujui: 2, ditolak: 1, dibuka: 5, terpenuhi: 6 }),
  pelamar: rows({ pengajuan_masuk: 1, interview: 2, diterima: 18, ditolak: 5 }),
  peserta: rows({ menunggu_data: 4, data_lengkap: 3, siap_mulai: 39, aktif: 66, selesai: 3, mengundurkan_diri: 1, dikembalikan: 2 }),
  akanSelesai: { hari: 30, total: 17, items: [] },
  dokumen: { menungguVerifikasi: 2, belumUnggah: 3, ditolak: 1, menungguData: 4 },
  mou: { hari: 90, total: 2, items: [] },
  tanpaMou: { total: 22, items: [] },
  notifikasi: { gagal: 32, tertunda: 2, items: [] },
  penilaian: { belum_dinilai: 1, menunggu_verifikasi: 2, perlu_perbaikan: 0, siap_diunduh: 3 },
  absensi: {
    periodeBerjalan: { periode: '2026-11', dari: '2026-10-26', sampai: '2026-11-25', peserta: 40 },
    belumDivalidasi: { total: 2, items: [{ id: '2026-10', periode: '2026-10', dari: '2026-09-26', sampai: '2026-10-25', peserta: 38 }] },
    terakhirDivalidasi: { periode: '2026-09', validatedAt: '2026-10-27T03:00:00.000Z' },
  },
  perDivisi: [
    {
      id: 7, name: 'Integrator Electrical', ...unit({ aktif: 5, siapMulai: 1, selesai: 2, akanSelesai: 3, kursiSisa: 4, pelamar: 2 }),
      workshops: [
        { id: 11, name: 'WORKSHOP NOBOREJO', ...unit({ aktif: 3, siapMulai: 1, selesai: 2, akanSelesai: 1, kursiSisa: 4, pelamar: 2 }) },
        { id: null, name: 'Tanpa workshop', ...unit({ aktif: 2, akanSelesai: 2 }) },
      ],
    },
    { id: 8, name: 'OP CNC', ...unit({ aktif: 1 }), workshops: [{ id: 12, name: 'WORKSHOP BENER', ...unit({ aktif: 1 }) }] },
  ],
  ...extra,
});

async function open(data = summary()) {
  dashboardSummary.mockResolvedValue(data);
  const wrapper = mount(MonitoringView, { global: { stubs: { RouterLink } } });
  await flushPromises();
  return wrapper;
}
const links = (wrapper, selector) => wrapper.findAll(selector).map((a) => ({ text: a.text().replace(/\s+/g, ' '), to: JSON.parse(a.attributes('data-to')) }));
const flow = (wrapper, name) => links(wrapper, `ol[aria-label="Jumlah ${name} per tahap"] a`);
const text = (el) => el.text().replace(/\s+/g, ' ');

beforeEach(() => vi.resetAllMocks());

describe('kepala dan strip angka utama', () => {
  it('judul, tanggal keadaan, dan empat angka menaut ke daftarnya tanpa tile yang disorot', async () => {
    const wrapper = await open();
    expect(wrapper.find('h2#m-ringkasan').text()).toBe('Monitoring');
    expect(wrapper.text()).toContain('Keadaan per Sabtu, 14 November 2026');
    const strip = links(wrapper, 'ul[aria-label="Angka utama"] a');
    expect(strip).toHaveLength(4);
    expect(strip[0].text).toContain('Peserta aktif');
    expect(strip[0].text).toContain('66');
    expect(strip[0].to).toEqual({ name: 'peserta', query: { status: 'aktif' } });
    expect(strip[1]).toMatchObject({ to: { name: 'kebutuhan', query: { status: 'dibuka' } } });
    expect(strip[1].text).toContain('Kuota tersisa');
    expect(strip[1].text).toContain('dari 2 program PKL yang dibuka');
    expect(strip[1].text).toContain('4');
    expect(strip[2].text).toContain('Calon peserta PKL dalam proses');
    expect(strip[2].text).toContain('3');
    expect(strip[3].to).toEqual({ name: 'peserta', query: { dokumen: 'menunggu' } });
    expect(wrapper.find('ul[aria-label="Angka utama"]').html()).not.toContain('bg-nav');
    expect(wrapper.find('header').html()).not.toContain('bg-nav');
  });
});

describe('empat kartu angka utama: kepala berwarna menurut makna status (warna.md bagian 3), badan putih', () => {
  const cards = (wrapper) => wrapper.findAll('ul[aria-label="Angka utama"] > li');
  const head = (wrapper, i) => cards(wrapper)[i].find('[data-kepala]');
  const bg = (el) => el.classes().filter((c) => c.startsWith('bg-') && !c.includes(':'));

  it('empat kartu terpisah, masing-masing satu tautan dengan kepala dan badan', async () => {
    const wrapper = await open();
    expect(cards(wrapper)).toHaveLength(4);
    const ul = wrapper.find('ul[aria-label="Angka utama"]');
    expect(ul.classes()).toContain('gap-3');
    expect(ul.classes()).not.toContain('overflow-hidden');
    for (const li of cards(wrapper)) {
      const a = li.find('a');
      expect(a.classes()).toContain('rounded-lg');
      expect(a.classes()).toContain('border');
      expect(a.find('[data-kepala]').exists()).toBe(true);
      expect(a.find('[data-badan]').exists()).toBe(true);
    }
  });

  it('Peserta aktif info, Kuota tersisa netral, Pelamar dan Dokumen warn bila ada', async () => {
    const wrapper = await open();
    expect([0, 1, 2, 3].map((i) => bg(head(wrapper, i)))).toEqual([['bg-info-latar'], ['bg-permukaan-2'], ['bg-warn-latar'], ['bg-warn-latar']]);
  });

  it('angka nol kembali netral, supaya warna hanya muncul bila ada yang perlu dilihat', async () => {
    const wrapper = await open(summary({
      pelamar: rows({ pengajuan_masuk: 0, interview: 0, diterima: 18, ditolak: 5 }),
      dokumen: { menungguVerifikasi: 0, belumUnggah: 3, ditolak: 1, menungguData: 4 },
    }));
    for (const i of [2, 3]) expect(bg(head(wrapper, i))).toEqual(['bg-permukaan-2']);
  });

  it('warna hanya di kepala: angka selalu teks gelap di badan putih, tanpa hijau, merah, atau garis atas berwarna', async () => {
    const wrapper = await open();
    const html = wrapper.find('ul[aria-label="Angka utama"]').html();
    expect(html).not.toMatch(/sukses|bahaya/);
    expect(html).not.toContain('border-t-4');
    for (const li of cards(wrapper)) {
      expect(li.find('[data-nilai]').classes()).toContain('text-teks');
      expect(bg(li.find('[data-badan]'))).toEqual([]);
    }
  });

  it('tiap kepala punya ikon yang sama dengan menu tujuannya dan label di atas latar status', async () => {
    const wrapper = await open();
    for (const li of cards(wrapper)) {
      expect(li.find('[data-kepala] svg').exists()).toBe(true);
      expect(li.find('[data-kepala] [data-label]').classes()).toContain('text-teks');
      expect(li.find('[data-badan] [data-petunjuk]').classes()).toContain('text-teks-lembut');
    }
  });
});

describe('alur tahap untuk kebutuhan, pelamar, dan peserta', () => {
  it('tiap tahap satu blok berurutan dengan jumlahnya, menaut ke daftar tahapnya', async () => {
    const wrapper = await open();
    const kebutuhan = flow(wrapper, 'kebutuhan');
    expect(kebutuhan.map((s) => s.to.query.status)).toEqual(['diajukan', 'disetujui', 'dibuka', 'terpenuhi']);
    expect(kebutuhan[2].text).toContain('Dibuka');
    expect(kebutuhan[2].text).toContain('5');
    expect(kebutuhan[2].to.name).toBe('kebutuhan');
    expect(flow(wrapper, 'calon peserta PKL').map((s) => s.to.query.status)).toEqual(['pengajuan_masuk', 'interview', 'diterima']);
    expect(flow(wrapper, 'calon peserta PKL')[1].to.name).toBe('seleksi');
    const peserta = flow(wrapper, 'peserta');
    expect(peserta.map((s) => s.to.query.status)).toEqual(['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif', 'selesai']);
    expect(peserta[3].text).toContain('66');
  });

  it('tahap peserta yang tidak tampil di PKL Berjalan menaut ke Data Diri PKL', async () => {
    const peserta = flow(await open(), 'peserta');
    expect(peserta.map((s) => s.to.name)).toEqual(['peserta-data-diri', 'peserta-data-diri', 'peserta', 'peserta', 'peserta-data-diri']);
  });

  it('tanpa persen dan tanpa bilah: hanya angka di tiap blok', async () => {
    const wrapper = await open();
    const section = wrapper.find('section[aria-labelledby="m-proporsi"]');
    expect(section.text()).not.toMatch(/\d+%/);
    expect(section.find('[data-bilah]').exists()).toBe(false);
  });

  it('semua baris setara: tanpa warna latar, bentuk khusus, atau penanda tahap tuntas', async () => {
    const wrapper = await open();
    const section = wrapper.find('section[aria-labelledby="m-proporsi"]');
    const cells = section.findAll('ol[aria-label^="Jumlah"] a');
    expect(cells).toHaveLength(12);
    expect(cells.some((a) => a.classes().some((c) => c.startsWith('bg-nav') || c.includes('clip-path') || c === 'bg-permukaan-2'))).toBe(false);
    expect(section.find('[data-tuntas]').exists()).toBe(false);
    expect(section.text()).not.toContain('tuntas');
  });

  it('tiap alur satu kolom daftar: nama tahap di kiri dan angka rata kanan di baris yang sama', async () => {
    const wrapper = await open();
    const lists = wrapper.findAll('ol[aria-label^="Jumlah"]');
    expect(lists).toHaveLength(3);
    expect(lists.map((l) => l.findAll('li').length)).toEqual([4, 3, 5]);
    for (const a of wrapper.findAll('ol[aria-label^="Jumlah"] a')) {
      expect(a.classes()).toContain('justify-between');
      expect(a.findAll('span')).toHaveLength(2);
    }
    const first = wrapper.find('ol[aria-label="Jumlah peserta per tahap"] a');
    expect(first.findAll('span')[0].text()).toBe('Menunggu Data');
    expect(first.findAll('span')[1].text()).toBe('4');
    expect(first.findAll('span')[1].classes()).toContain('tabular-nums');
  });

  it('judul alur menyebut jumlah yang sedang berjalan, tanpa menghitung tahap tuntas', async () => {
    const section = text((await open()).find('section[aria-labelledby="m-proporsi"]'));
    expect(section).toContain('8 kebutuhan sedang berjalan');
    expect(section).toContain('3 calon peserta PKL sedang berjalan');
    expect(section).toContain('112 peserta sedang berjalan');
  });

  it('alur tanpa isi menampilkan nol, bukan NaN', async () => {
    const wrapper = await open(summary({ kebutuhan: rows({ draft: 0, diajukan: 0, perlu_revisi: 0, disetujui: 0, ditolak: 0, dibuka: 0, terpenuhi: 0 }) }));
    expect(flow(wrapper, 'kebutuhan').every((s) => s.text.includes('0'))).toBe(true);
    expect(wrapper.text()).not.toContain('NaN');
  });

  it('keadaan di luar alur (perlu revisi, ditolak, mengundurkan diri, dikembalikan) tampil terpisah dengan jumlahnya', async () => {
    const wrapper = await open();
    const outside = links(wrapper, '[data-cabang] a');
    expect(outside.map((b) => b.text)).toEqual(['Perlu Revisi 1', 'Ditolak 1', 'Ditolak 5', 'Mengundurkan Diri 1', 'Dikembalikan 2']);
    expect(outside[0].to.name).toBe('kebutuhan');
    expect(outside[0].to).toEqual({ name: 'kebutuhan', query: { status: 'perlu_revisi' } });
    expect(outside[2].to).toEqual({ name: 'seleksi', query: { status: 'ditolak' } });
    expect(outside[4].to).toEqual({ name: 'peserta-data-diri', query: { status: 'dikembalikan' } });
  });
});

describe('tabel per divisi dan workshop', () => {
  it('satu baris per penempatan (divisi dan workshop), semuanya berbentuk sama tanpa baris induk', async () => {
    const wrapper = await open();
    const trs = wrapper.findAll('section[aria-labelledby="m-divisi"] table tbody tr').map(text);
    expect(trs).toHaveLength(3);
    expect(trs[0]).toContain('Integrator Electrical');
    expect(trs[0]).toContain('WORKSHOP NOBOREJO');
    expect(trs[0]).toMatch(/3\s*1\s*1\s*2\s*4\s*2/);
    expect(trs[1]).toContain('Integrator Electrical');
    expect(trs[1]).toContain('Tanpa workshop');
    expect(trs[2]).toContain('OP CNC');
    expect(trs[2]).toContain('WORKSHOP BENER');
    const body = wrapper.find('section[aria-labelledby="m-divisi"] table tbody');
    expect(body.html()).not.toContain('pl-12');
    expect(body.html()).not.toContain('bg-permukaan-2/50');
  });

  it('divisi dengan dua workshop tampil dua baris berdekatan, workshop dengan peserta aktif terbanyak lebih dulu', async () => {
    const wrapper = await open(summary({
      perDivisi: [{
        id: 5, name: 'ASSEMBLY PART', ...unit({ aktif: 4 }),
        workshops: [{ id: 21, name: 'WORKSHOP BENER', ...unit({ aktif: 1 }) }, { id: 22, name: 'WORKSHOP NOBOREJO', ...unit({ aktif: 3 }) }],
      }],
    }));
    const trs = wrapper.findAll('section[aria-labelledby="m-divisi"] table tbody tr').map(text);
    expect(trs).toHaveLength(2);
    expect(trs[0]).toContain('WORKSHOP NOBOREJO');
    expect(trs[1]).toContain('WORKSHOP BENER');
    expect(trs.every((r) => r.includes('ASSEMBLY PART'))).toBe(true);
  });

  it('kepala kolom menyebut isi tiap angka', async () => {
    const wrapper = await open();
    const heads = wrapper.findAll('section[aria-labelledby="m-divisi"] table thead th').map(text);
    expect(heads).toEqual(['Divisi dan workshop', 'Aktif', 'Siap mulai', 'Selesai dalam 30 hari', 'Sudah selesai', 'Kuota tersisa', 'Calon peserta PKL diproses']);
  });

  it('tiap baris menaut ke PKL Berjalan penempatan itu; baris Tanpa workshop hanya menyaring divisinya', async () => {
    const wrapper = await open();
    const nav = links(wrapper, 'section[aria-labelledby="m-divisi"] table tbody a');
    expect(nav).toHaveLength(3);
    expect(nav[0].to).toEqual({ name: 'peserta', query: { status: 'aktif', divisi: '7', area: 'WORKSHOP NOBOREJO' } });
    expect(nav[1].to).toEqual({ name: 'peserta', query: { status: 'aktif', divisi: '7' } });
    expect(nav[2].to).toEqual({ name: 'peserta', query: { status: 'aktif', divisi: '8', area: 'WORKSHOP BENER' } });
  });

  it('di HP tiap divisi dan workshop menjadi daftar dengan label di samping angkanya', async () => {
    const wrapper = await open();
    const list = wrapper.find('section[aria-labelledby="m-divisi"] ul[data-divisi-hp]');
    expect(list.exists()).toBe(true);
    expect(text(list)).toContain('Integrator Electrical');
    expect(text(list)).toContain('Kuota tersisa');
    expect(text(list)).toContain('WORKSHOP BENER');
  });

  it('menampilkan 10 baris teratas dan tombol untuk membuka semuanya', async () => {
    const many = Array.from({ length: 12 }, (_, i) => ({ id: 100 + i, name: `Divisi ${i + 1}`, ...unit({ aktif: 20 - i }), workshops: [{ id: 200 + i, name: `WS ${i + 1}`, ...unit({ aktif: 20 - i }) }] }));
    const wrapper = await open(summary({ perDivisi: many }));
    const section = wrapper.find('section[aria-labelledby="m-divisi"]');
    expect(section.findAll('table tbody tr')).toHaveLength(10);
    expect(section.text()).toContain('10 dari 12 divisi dan workshop ditampilkan');
    await section.findAll('button').find((b) => b.text() === 'Tampilkan semua').trigger('click');
    expect(section.findAll('table tbody tr')).toHaveLength(12);
    expect(section.text()).not.toContain('dari 12 divisi dan workshop ditampilkan');
    await section.findAll('button').find((b) => b.text() === 'Tampilkan 10 teratas').trigger('click');
    expect(section.findAll('table tbody tr')).toHaveLength(10);
  });

  it('divisi yang sedikit tidak memunculkan tombol', async () => {
    const wrapper = await open();
    expect(wrapper.find('section[aria-labelledby="m-divisi"] button').exists()).toBe(false);
  });

  it('tanpa data penempatan menjelaskan artinya', async () => {
    const wrapper = await open(summary({ perDivisi: [] }));
    expect(wrapper.find('section[aria-labelledby="m-divisi"]').text()).toContain('Belum ada peserta, program PKL dibuka, atau calon peserta PKL');
    expect(wrapper.find('section[aria-labelledby="m-divisi"] table').exists()).toBe(false);
  });
});

describe('Perlu perhatian', () => {
  it('mengelompokkan tenggat, kelengkapan, penilaian, dan pesan keluar dengan tautan ke daftar tersaring', async () => {
    const wrapper = await open();
    const section = wrapper.find('section[aria-labelledby="m-perhatian"]');
    expect(section.findAll('h3').map(text)).toEqual(['Tenggat', 'Pesan keluar', 'Absensi', 'Kelengkapan', 'Penilaian dan sertifikat']);
    const all = links(wrapper, 'section[aria-labelledby="m-perhatian"] a');
    const by = (label) => all.find((a) => a.text.includes(label));
    expect(by('Selesai dalam 30 hari').text).toContain('17');
    expect(by('Selesai dalam 30 hari').to).toEqual({ name: 'peserta', query: { status: 'aktif', urut: 'tanggalSelesai' } });
    expect(by('MOU berakhir dalam 90 hari').to).toEqual({ name: 'sekolah', query: { mou: 'akan_berakhir' } });
    expect(by('Instansi tanpa MOU aktif').text).toContain('22');
    // Saringan tujuan sama dengan angkanya (audit 2026-11-19).
    expect(by('Instansi tanpa MOU aktif').to).toEqual({ name: 'sekolah', query: { mou: 'tidak_aktif', peserta: 'berjalan' } });
    expect(by('Belum mengunggah dokumen wajib').text).toContain('3');
    expect(by('Dokumen ditolak').to).toEqual({ name: 'peserta-data-diri', query: { dokumen: 'ditolak' } });
    expect(by('Belum dinilai Divisi').to).toEqual({ name: 'penilaian', query: { status: 'belum_dinilai' } });
    expect(by('Sertifikat siap diunduh').text).toContain('3');
    expect(by('Gagal terkirim').text).toContain('32');
    expect(by('Gagal terkirim').to).toEqual({ name: 'pesan-keluar', query: { status: 'failed' } });
    expect(by('Masih dalam antrean').to).toEqual({ name: 'pesan-keluar', query: { status: 'pending' } });
  });

  it('tiap kelompok adalah kartu sendiri, bukan satu kartu berisi banyak kelompok', async () => {
    const wrapper = await open();
    const cards = wrapper.findAll('section[aria-labelledby="m-perhatian"] [data-kartu]');
    expect(cards).toHaveLength(5);
    expect(cards.every((c) => c.classes().includes('border') && c.classes().includes('rounded-lg'))).toBe(true);
    const alur = wrapper.findAll('section[aria-labelledby="m-proporsi"] [data-kartu]');
    expect(alur.map((c) => c.find('h3').text())).toEqual(['Kebutuhan PKL', 'Calon peserta PKL', 'Peserta']);
    expect(wrapper.find('section[aria-labelledby="m-proporsi"] > h2, section[aria-labelledby="m-proporsi"] h2#m-proporsi').exists()).toBe(true);
  });

  it('kartu Absensi: periode cut-off berjalan, periode belum divalidasi, dan validasi terakhir, dengan tautan ke Rekap absensi', async () => {
    const wrapper = await open();
    const kartu = wrapper.findAll('section[aria-labelledby="m-perhatian"] [data-kartu]');
    expect(kartu[2].find('h3').text()).toBe('Absensi');
    const rowsOf = kartu[2].findAll('a').map((a) => ({ text: a.text().replace(/\s+/g, ' '), to: JSON.parse(a.attributes('data-to')) }));
    expect(rowsOf).toHaveLength(3);
    expect(rowsOf[0].text).toContain('November 2026');
    expect(rowsOf[0].text).toContain('40');
    expect(rowsOf[0].to).toEqual({ name: 'absensi', query: { periode: '2026-11' } });
    expect(rowsOf[1].text).toContain('Periode berakhir belum divalidasi');
    expect(rowsOf[1].text).toContain('2');
    expect(rowsOf[1].to).toEqual({ name: 'absensi' });
    expect(rowsOf[2].text).toContain('September 2026');
    expect(rowsOf[2].to).toEqual({ name: 'absensi', query: { periode: '2026-09' } });
  });

  it('periode belum divalidasi bertanda warn hanya bila ada; belum pernah validasi tertulis jelas', async () => {
    const warn = (wrapper) => wrapper.findAll('section[aria-labelledby="m-perhatian"] li').find((li) => li.text().includes('Periode berakhir belum divalidasi')).find('[data-angka]');
    expect(warn(await open()).classes()).toContain('text-warn');
    const bersih = await open(summary({ absensi: { periodeBerjalan: { periode: '2026-11', dari: '2026-10-26', sampai: '2026-11-25', peserta: 0 }, belumDivalidasi: { total: 0, items: [] }, terakhirDivalidasi: null } }));
    expect(warn(bersih).classes()).not.toContain('text-warn');
    expect(bersih.find('section[aria-labelledby="m-perhatian"]').text()).toContain('Belum pernah');
  });

  it('lima kartu perhatian: kartu ganjil terakhir melebar penuh, dan ada tautan dua arah ke Beranda', async () => {
    const wrapper = await open();
    const grid = wrapper.find('section[aria-labelledby="m-perhatian"] [data-kartu]').element.parentElement;
    expect(grid.className).toContain('last-child:nth-child(odd)');
    const beranda = links(wrapper, 'header a');
    expect(beranda).toHaveLength(1);
    expect(beranda[0].to).toEqual({ name: 'beranda' });
    expect(beranda[0].text).toContain('yang perlu dikerjakan');
  });

  it('pesan gagal bertanda bahaya hanya bila ada, angka nol redup', async () => {
    const wrapper = await open();
    const count = (label) => wrapper.findAll('section[aria-labelledby="m-perhatian"] li').find((li) => li.text().includes(label)).find('[data-angka]');
    expect(count('Gagal terkirim').classes()).toContain('text-bahaya');
    expect(count('Perlu perbaikan').classes()).toContain('text-teks-lembut');
    const sepi = await open(summary({ notifikasi: { gagal: 0, tertunda: 0, items: [] } }));
    const none = sepi.findAll('section[aria-labelledby="m-perhatian"] li').find((li) => li.text().includes('Gagal terkirim')).find('[data-angka]');
    expect(none.classes()).not.toContain('text-bahaya');
  });
});

describe('Kuota dibuka', () => {
  it('daftar baris dengan kuota terisi dan sisa hari ke batas pendaftaran', async () => {
    const wrapper = await open();
    const section = wrapper.find('section[aria-labelledby="m-kuota"]');
    const items = section.findAll('ul > li');
    expect(section.text()).toContain('2 program PKL, kuota 5 peserta: 1 terisi, 4 sisa.');
    expect(items).toHaveLength(2);
    expect(items[0].text()).toContain('Integrator Electrical, WORKSHOP NOBOREJO');
    expect(items[0].text()).toContain('REQ-2026-0011');
    expect(items[0].text()).toContain('1 dari 3 kuota terisi');
    expect(items[0].text()).toContain('3 hari lagi');
    expect(items[1].text()).toContain('OP CNC');
    expect(items[1].text()).toContain('46 hari lagi');
    expect(section.find('table').exists()).toBe(false);
  });

  it('batas pendaftaran dalam 7 hari ditandai warn, yang jauh tidak', async () => {
    const wrapper = await open();
    const accents = wrapper.findAll('section[aria-labelledby="m-kuota"] [data-batas]');
    expect(accents[0].classes()).toContain('text-warn');
    expect(accents[1].classes()).not.toContain('text-warn');
  });

  it('tanpa kuota dibuka menjelaskan kapan kuota muncul', async () => {
    const wrapper = await open(summary({ kuota: { pengajuan: 0, jumlah: 0, terisi: 0, sisa: 0, items: [] } }));
    expect(wrapper.find('section[aria-labelledby="m-kuota"]').text()).toContain('Tidak ada kebutuhan berstatus Dibuka');
  });
});

describe('keadaan halaman', () => {
  it('gagal dimuat menampilkan pesan dan Coba lagi memuat ulang', async () => {
    dashboardSummary.mockRejectedValueOnce(new Error('gagal')).mockResolvedValue(summary());
    const wrapper = mount(MonitoringView, { global: { stubs: { RouterLink } } });
    await flushPromises();
    expect(wrapper.text()).toContain('Ringkasan tidak dapat dimuat');
    await wrapper.findAll('button').find((b) => b.text() === 'Coba lagi').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('Peserta aktif');
  });

  it('Muat ulang mengambil ringkasan lagi', async () => {
    const wrapper = await open();
    await wrapper.findAll('button').find((b) => b.text() === 'Muat ulang').trigger('click');
    await flushPromises();
    expect(dashboardSummary).toHaveBeenCalledTimes(2);
  });
});
