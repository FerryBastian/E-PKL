import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getEvaluation, submitEvaluation } from '../../api/evaluations';
import { CLOSE_DETAIL } from '../../lib/detail-modal';
import { useAuthStore } from '../../stores/auth';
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
    expect(wrapper.text()).toContain('Aspek khusus workshop WS CNC.');
    await input(wrapper, 'Mengoperasikan CNC Milling').setValue('90');
    await input(wrapper, 'Finishing').setValue('80');
    await input(wrapper, 'Disiplin').setValue('70');
    expect(wrapper.text()).toContain('Nilai akhir (rata-rata kedua kelompok)–');
    await input(wrapper, 'Komunikasi').setValue('70');
    // (85 + 70) / 2 = 77,5 dibulatkan 78.
    expect(wrapper.text()).toContain('Nilai akhir (rata-rata kedua kelompok)78');
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(submitEvaluation).toHaveBeenCalledWith(5, {
      aspek: [
        { nama: 'Mengoperasikan CNC Milling', kelompok: 'kompetensi', nilai: 90 }, { nama: 'Finishing', kelompok: 'kompetensi', nilai: 80 },
        { nama: 'Disiplin', kelompok: 'kepribadian', nilai: 70 }, { nama: 'Komunikasi', kelompok: 'kepribadian', nilai: 70 },
      ],
      catatan: '',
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
  }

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
