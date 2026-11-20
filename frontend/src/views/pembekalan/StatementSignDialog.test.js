import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAttendeeStatement, getAttendeeStatementPdf, signAttendeeStatement } from '../../api/orientations';
import SignaturePad from '../../components/SignaturePad.vue';
import StatementSignDialog from './StatementSignDialog.vue';

vi.mock('../../api/orientations');
vi.mock('../../stores/toast', () => ({ useToastStore: () => ({ success: vi.fn() }) }));

const content = (patch = {}) => ({
  judul: 'SURAT PERNYATAAN', pembuka: 'Yang bertanda tangan dibawah ini :', kesadaran: 'Dengan sungguh-sungguh dan penuh kesadaran :',
  menyatakan: 'MENYATAKAN', pengantar: 'Bahwa selama mengikuti Praktik Kerja Lapangan :', poin: ['Butir satu.', 'Butir dua.'],
  sanksi: 'Kalimat sanksi.', penutup: 'Kalimat penutup.', uangSaku: 'Kalimat uang saku', penanda: 'Yang membuat pernyataan',
  kota: 'Salatiga', tanggal: '20 November 2026', identitas: [{ label: 'Nama', value: 'Sapi' }, { label: 'Nama Orang tua', value: 'Siti' }],
  butuhUangSaku: true, alasanUangSaku: '', nama: 'Sapi', suratPernyataan: null, kehadiran: 'hadir', ...patch,
});
const attendee = { id: 1, kehadiran: 'hadir', participant: { id: 7, nama: 'Sapi' } };
const TTD = 'data:image/png;base64,iVBORw0KGgo=';

async function open(data = content()) {
  getAttendeeStatement.mockResolvedValue(data);
  getAttendeeStatementPdf.mockResolvedValue(new Blob(['%PDF-'], { type: 'application/pdf' }));
  const wrapper = mount(StatementSignDialog, {
    props: { open: true, sessionId: 6, attendee },
    global: { stubs: { BaseDialog: { template: '<div><slot /><slot name="footer" /></div>' } } },
  });
  await flushPromises();
  return wrapper;
}
const signButton = (wrapper) => wrapper.findAll('button').find((b) => b.text() === 'Bubuhkan tanda tangan');

beforeEach(() => {
  vi.clearAllMocks();
  globalThis.URL.createObjectURL = vi.fn(() => 'blob:surat');
  globalThis.URL.revokeObjectURL = vi.fn();
});

// Peserta membaca surat dulu; tanda tangan dibubuhkan di bagian paling bawah (permintaan klien 2026-11-20).
describe('tanda tangan surat pernyataan di pembekalan', () => {
  // Surat tampil sebagai PDF di penampil yang sama dengan dokumen lain, bukan tiruan dari kode (permintaan pengguna).
  it('PDF surat tampil di penampil, lalu kotak tanda tangan dan tombolnya di bawahnya', async () => {
    const wrapper = await open();
    expect(getAttendeeStatement).toHaveBeenCalledWith(6, 7);
    expect(getAttendeeStatementPdf).toHaveBeenCalledWith(6, 7);
    const frame = wrapper.find('iframe');
    expect(frame.attributes()).toMatchObject({ src: 'blob:surat', title: 'Surat pernyataan Sapi' });
    const html = wrapper.html();
    expect(html.indexOf('<iframe')).toBeLessThan(html.indexOf('Tanda tangan peserta'));
    expect(wrapper.text()).toContain('bertanggal 20 November 2026');
  });

  it('tanpa tanda tangan tidak terkirim; setelah ditandatangani surat disimpan dan sesi diperbarui', async () => {
    signAttendeeStatement.mockResolvedValue({ id: 6, attendees: [] });
    const wrapper = await open();
    await signButton(wrapper).trigger('click');
    expect(signAttendeeStatement).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('Bubuhkan tanda tangan di kotak dulu.');
    wrapper.findComponent(SignaturePad).vm.$emit('update:modelValue', TTD);
    await signButton(wrapper).trigger('click');
    await flushPromises();
    expect(signAttendeeStatement).toHaveBeenCalledWith(6, 7, TTD);
    expect(wrapper.emitted('signed')[0]).toEqual([{ id: 6, attendees: [] }]);
  });

  it('peserta yang belum hadir belum bisa menandatangani', async () => {
    const wrapper = await open(content({ kehadiran: 'diundang' }));
    expect(signButton(wrapper).attributes('disabled')).toBeDefined();
    expect(wrapper.text()).toContain('Catat peserta hadir dulu sebelum menandatangani surat pernyataan.');
  });
});
