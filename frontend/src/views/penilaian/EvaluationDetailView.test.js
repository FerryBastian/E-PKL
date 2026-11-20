import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { correctEvaluation, getEvaluation, previewCertificate, submitEvaluation } from '../../api/evaluations';
import { CLOSE_DETAIL } from '../../lib/detail-modal';
import { formatDate } from '../../lib/format';
import { today } from '../../lib/today';
import { useAuthStore } from '../../stores/auth';
import { useFilePreviewStore } from '../../stores/file-preview';
import SignaturePad from '../../components/SignaturePad.vue';
import AspectSettingsDialog from './AspectSettingsDialog.vue';
import EvaluationDetailView from './EvaluationDetailView.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ params: { participantId: '5' } }) }));
vi.mock('../../api/evaluations');

const base = {
  id: 5, kodePeserta: 'PKL-2026-0005', nama: 'Citra', status: 'selesai', tanggalMasuk: '2026-01-05', tanggalSelesai: '2026-07-05',
  school: { name: 'SMK Contoh' }, division: { name: 'Produksi' }, workshop: { name: 'WS CNC' },
  statusPenilaian: 'belum_dinilai', evaluation: null, bisaDinilai: true, hariSebelumSelesai: 30,
  aspekPenilaian: ['Mengoperasikan CNC Milling', 'Finishing'], aspekKepribadian: ['Disiplin', 'Komunikasi'],
  sumberAspek: 'workshop', kompetensiKeahlian: 'CNC Operator', predikat: null,
};

async function open(role = 'divisi', data = base, provide = {}) {
  setActivePinia(createPinia());
  useAuthStore().user = { id: 1, role, companies: [] };
  getEvaluation.mockResolvedValue(structuredClone(data));
  const wrapper = mount(EvaluationDetailView, { global: { stubs: { RouterLink: true, BaseDialog: true }, provide } });
  await flushPromises();
  return wrapper;
}
// Tanda tangan wajib saat mengirim nilai (2026-11-20). Kanvas tidak tersedia di jsdom, jadi hasilnya dipancarkan langsung.
const TTD = 'data:image/png;base64,iVBORw0KGgo=';
const sign = async (wrapper) => {
  wrapper.findComponent(SignaturePad).vm.$emit('update:modelValue', TTD);
  await flushPromises();
};
const input = (wrapper, label) => wrapper.find(`#${wrapper.findAll('label').find((l) => l.text() === label).attributes('for')}`);

beforeEach(() => {
  vi.clearAllMocks();
  submitEvaluation.mockResolvedValue({});
});

describe('formulir nilai dua kelompok seperti daftar nilai sertifikat', () => {
  it('Divisi mengisi kompetensi dan unsur kepribadian; nilai akhir rata-rata kedua kelompok', async () => {
    const wrapper = await open();
    const legends = wrapper.findAll('legend').map((l) => l.text());
    expect(legends).toEqual(['Kompetensi/sub kompetensi Kompetensi keahlian: CNC Operator', 'Unsur kepribadian']);
    expect(wrapper.text()).toContain('Kompetensi khusus workshop WS CNC.');
    await input(wrapper, 'Mengoperasikan CNC Milling').setValue('90');
    await input(wrapper, 'Finishing').setValue('80');
    await input(wrapper, 'Disiplin').setValue('70');
    expect(wrapper.text()).toContain('Nilai akhir (rata-rata kedua kelompok)–');
    await input(wrapper, 'Komunikasi').setValue('70');
    // (85 + 70) / 2 = 77,5 dibulatkan 78.
    expect(wrapper.text()).toContain('Nilai akhir (rata-rata kedua kelompok)78');
    await sign(wrapper);
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(submitEvaluation).toHaveBeenCalledWith(5, {
      aspek: [
        { nama: 'Mengoperasikan CNC Milling', kelompok: 'kompetensi', nilai: 90 }, { nama: 'Finishing', kelompok: 'kompetensi', nilai: 80 },
        { nama: 'Disiplin', kelompok: 'kepribadian', nilai: 70 }, { nama: 'Komunikasi', kelompok: 'kepribadian', nilai: 70 },
      ],
      catatan: '',
      tandaTangan: TTD,
    });
  });

  it('HRD melihat nilai per kelompok beserta predikat', async () => {
    const evaluation = {
      status: 'menunggu_verifikasi', nilaiAkhir: 78, catatan: null, evaluator: { name: 'PIC' },
      aspek: [{ nama: 'Finishing', kelompok: 'kompetensi', nilai: 85 }, { nama: 'Disiplin', kelompok: 'kepribadian', nilai: 70 }],
    };
    const wrapper = await open('hrd', { ...base, statusPenilaian: 'menunggu_verifikasi', evaluation, predikat: 'Cukup' });
    const sections = wrapper.findAll('section[aria-label]').filter((s) => ['Kompetensi/sub kompetensi', 'Unsur kepribadian'].includes(s.attributes('aria-label')));
    expect(sections.map((s) => s.find('h4').text())).toEqual(['Kompetensi/sub kompetensi', 'Unsur kepribadian']);
    expect(wrapper.text()).toContain('Cukup');
  });
});

describe('modal tertutup setelah nilai terkirim', () => {
  async function fillAll(wrapper) {
    for (const label of ['Mengoperasikan CNC Milling', 'Finishing', 'Disiplin', 'Komunikasi']) await input(wrapper, label).setValue('80');
    await sign(wrapper);
  }

  it('tanpa tanda tangan nilai tidak terkirim dan kotaknya ditandai', async () => {
    const wrapper = await open();
    for (const label of ['Mengoperasikan CNC Milling', 'Finishing', 'Disiplin', 'Komunikasi']) await input(wrapper, label).setValue('80');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(submitEvaluation).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Tanda tangani dulu sebelum mengirim nilai ke HRD.');
    expect(wrapper.findComponent(SignaturePad).props('invalid')).toBe(true);
    await sign(wrapper);
    expect(wrapper.text()).not.toContain('Tanda tangani dulu sebelum mengirim nilai ke HRD.');
  });

  it('Divisi mengirim nilai: modal ditutup tanpa memuat ulang detail', async () => {
    const close = vi.fn();
    const wrapper = await open('divisi', base, { [CLOSE_DETAIL]: close });
    await fillAll(wrapper);
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(close).toHaveBeenCalledTimes(1);
    expect(getEvaluation).toHaveBeenCalledTimes(1);
  });

  it('pengiriman gagal: modal tetap terbuka dengan pesan galat', async () => {
    const close = vi.fn();
    submitEvaluation.mockRejectedValue(Object.assign(new Error('Server sedang sibuk.'), { status: 500 }));
    const wrapper = await open('divisi', base, { [CLOSE_DETAIL]: close });
    await fillAll(wrapper);
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(close).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Server sedang sibuk.');
  });
});

describe('Divisi mengatur kompetensi dari form nilai', () => {
  it('Atur kompetensi membuka pengaturan divisinya; setelah disimpan, nilai yang sudah diketik untuk nama yang sama tetap', async () => {
    const wrapper = await open('divisi', { ...base, division: { id: 3, name: 'Produksi' } });
    await input(wrapper, 'Finishing').setValue('80');
    await input(wrapper, 'Disiplin').setValue('70');
    await wrapper.findAll('button').find((b) => b.text() === 'Atur kompetensi').trigger('click');
    const dialog = wrapper.findComponent(AspectSettingsDialog);
    expect(dialog.props()).toMatchObject({ open: true, divisionId: 3 });
    getEvaluation.mockResolvedValue({ ...structuredClone(base), aspekPenilaian: ['Finishing', 'Membaca gambar'], sumberAspek: 'divisi' });
    dialog.vm.$emit('saved');
    await flushPromises();
    expect(input(wrapper, 'Finishing').element.value).toBe('80');
    expect(input(wrapper, 'Membaca gambar').element.value).toBe('');
    expect(input(wrapper, 'Disiplin').element.value).toBe('70');
    expect(wrapper.text()).toContain('Kompetensi khusus divisi Produksi.');
  });

  it('HRD tidak mendapat tombol Atur kompetensi di form', async () => {
    const wrapper = await open('hrd');
    expect(wrapper.findAll('button').some((b) => b.text() === 'Atur kompetensi')).toBe(false);
  });
});

describe('HRD mengoreksi nilai saat finalisasi', () => {
  const evaluation = {
    status: 'menunggu_verifikasi', nilaiAkhir: 78, catatan: null, evaluator: { name: 'PIC' }, kompetensiKeahlian: 'CNC Operator', corrector: null,
    aspek: [
      { nama: 'Mengoperasikan CNC Milling', kelompok: 'kompetensi', nilai: 90 }, { nama: 'Finishing', kelompok: 'kompetensi', nilai: 80 },
      { nama: 'Disiplin', kelompok: 'kepribadian', nilai: 70 }, { nama: 'Komunikasi', kelompok: 'kepribadian', nilai: 70 },
    ],
  };
  const data = { ...base, statusPenilaian: 'menunggu_verifikasi', evaluation, predikat: 'Cukup' };
  const button = (wrapper, text) => wrapper.findAll('button').find((b) => b.text() === text);

  it('mengganti nama, menambah, mengurutkan, dan mengubah nilai; verifikasi tertahan selama koreksi', async () => {
    correctEvaluation.mockResolvedValue({});
    const wrapper = await open('hrd', data);
    expect(wrapper.text()).toContain('Kompetensi keahlian: CNC Operator');
    await button(wrapper, 'Koreksi nilai').trigger('click');
    expect(button(wrapper, 'Verifikasi dan terbitkan sertifikat').attributes('disabled')).toBeDefined();
    await wrapper.find('#koreksi-nama-1').setValue('Finishing permukaan');
    await button(wrapper, 'Tambah kompetensi').trigger('click');
    await wrapper.find('#koreksi-nama-2').setValue('Membaca gambar teknik');
    await wrapper.find('#koreksi-nilai-2').setValue('86');
    await wrapper.find('#koreksi-naik-2').trigger('click');
    await wrapper.find('#koreksi-pribadi-1').setValue('90');
    // (90 + 86 + 80) / 3 = 85,33; (70 + 90) / 2 = 80; (85,33 + 80) / 2 = 82,67 dibulatkan 83.
    expect(wrapper.text()).toContain('Nilai akhir setelah koreksi83');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(correctEvaluation).toHaveBeenCalledWith(5, {
      aspek: [
        { nama: 'Mengoperasikan CNC Milling', kelompok: 'kompetensi', nilai: 90 },
        { nama: 'Membaca gambar teknik', kelompok: 'kompetensi', nilai: 86 },
        { nama: 'Finishing permukaan', kelompok: 'kompetensi', nilai: 80 },
        { nama: 'Disiplin', kelompok: 'kepribadian', nilai: 70 },
        { nama: 'Komunikasi', kelompok: 'kepribadian', nilai: 90 },
      ],
      kompetensiKeahlian: 'CNC Operator',
    });
  });

  it('baris kosong atau nilai di luar 0–100 ditandai dan tidak dikirim; nama koreksi tampil di riwayat', async () => {
    const wrapper = await open('hrd', { ...data, evaluation: { ...evaluation, corrector: { name: 'HRD Uji' }, correctedAt: '2026-11-10T03:00:00Z' } });
    expect(wrapper.text()).toContain('Dikoreksi HRD');
    expect(wrapper.text()).toContain('HRD Uji');
    await button(wrapper, 'Koreksi nilai').trigger('click');
    await button(wrapper, 'Tambah kompetensi').trigger('click');
    await wrapper.find('#koreksi-nilai-0').setValue('101');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(correctEvaluation).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Nilai 0 sampai 100.');
    expect(wrapper.text()).toContain('Isi nama kompetensi, minimal 2 huruf.');
    await button(wrapper, 'Batal').trigger('click');
    expect(wrapper.find('#koreksi-nama-0').exists()).toBe(false);
  });

  it('Divisi tidak mendapat tombol koreksi', async () => {
    const wrapper = await open('divisi', { ...data, bisaDinilai: false });
    expect(button(wrapper, 'Koreksi nilai')).toBeUndefined();
  });
});

describe('pratinjau sertifikat untuk HRD sebelum terbit', () => {
  const evaluation = {
    status: 'menunggu_verifikasi', nilaiAkhir: 78, catatan: null, evaluator: { name: 'PIC' },
    aspek: [{ nama: 'Finishing', kelompok: 'kompetensi', nilai: 85 }, { nama: 'Disiplin', kelompok: 'kepribadian', nilai: 70 }],
  };
  const waiting = (tanggalSelesai) => ({ ...base, status: 'aktif', tanggalSelesai, statusPenilaian: 'menunggu_verifikasi', evaluation });
  const button = (wrapper, text) => wrapper.findAll('button').find((b) => b.text() === text);
  const isoAfter = (days) => {
    const date = new Date(`${today()}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  };

  it('PKL masih berjalan sampai hari ini: pratinjau terbuka, penerbitan menunggu hari berikutnya', async () => {
    previewCertificate.mockResolvedValue(new Blob(['%PDF-'], { type: 'application/pdf' }));
    const wrapper = await open('hrd', waiting(today()));
    expect(button(wrapper, 'Verifikasi dan terbitkan sertifikat').attributes('disabled')).toBeDefined();
    expect(wrapper.text()).toContain(`Sertifikat bisa diterbitkan mulai ${formatDate(isoAfter(1))}, setelah masa PKL habis.`);
    await button(wrapper, 'Pratinjau sertifikat').trigger('click');
    const preview = useFilePreviewStore();
    expect(preview.target).toMatchObject({ name: 'Pratinjau-sertifikat-PKL-2026-0005.pdf' });
    await preview.target.load();
    expect(previewCertificate).toHaveBeenCalledWith(5);
  });

  it('masa PKL sudah habis: sertifikat bisa diterbitkan', async () => {
    const wrapper = await open('hrd', waiting(isoAfter(-1)));
    expect(button(wrapper, 'Verifikasi dan terbitkan sertifikat').attributes('disabled')).toBeUndefined();
    expect(button(wrapper, 'Pratinjau sertifikat')).toBeDefined();
  });

  it('Divisi tidak mendapat tombol pratinjau', async () => {
    const wrapper = await open('divisi', waiting(today()));
    expect(button(wrapper, 'Pratinjau sertifikat')).toBeUndefined();
  });
});

describe('peserta rolling dinilai divisi yang paling lama diikuti (2026-11-20)', () => {
  it('menyebut penempatan sekarang bila berbeda dari divisi penilai', async () => {
    const wrapper = await open('divisi', { ...base, workshop: null, penempatanSekarang: { division: { name: 'Maintenance' }, workshop: null } });
    expect(wrapper.text()).toContain('Peserta ini dirolling dan sekarang di Maintenance. Nilai diisi Produksi karena paling lama diikuti peserta.');
  });

  it('tanpa rolling tidak ada kalimat tambahan', async () => {
    expect((await open()).text()).not.toContain('dirolling');
  });
});
