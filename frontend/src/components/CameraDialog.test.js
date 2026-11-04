import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CameraDialog from './CameraDialog.vue';

const BaseDialog = { props: ['open', 'title'], emits: ['update:open'], template: '<div v-if="open" data-dialog><slot /><slot name="footer" /></div>' };
const track = () => ({ stop: vi.fn() });
const stream = (t = track()) => ({ getTracks: () => [t], track: t });

let getUserMedia;
const mounted = [];
function open(props = { open: true }) {
  const wrapper = mount(CameraDialog, { props, global: { stubs: { BaseDialog } } });
  mounted.push(wrapper);
  return wrapper;
}
const button = (wrapper, name) => wrapper.findAll('button').find((b) => b.text() === name);

beforeEach(() => {
  getUserMedia = vi.fn();
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
  HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue();
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ drawImage: vi.fn() }));
  HTMLCanvasElement.prototype.toBlob = vi.fn((done) => done(new Blob(['foto'], { type: 'image/jpeg' })));
  URL.createObjectURL = vi.fn(() => 'blob:foto');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => mounted.splice(0).forEach((wrapper) => wrapper.unmount()));

describe('CameraDialog', () => {
  it('meminta kamera belakang tanpa mikrofon', async () => {
    getUserMedia.mockResolvedValue(stream());
    open();
    await flushPromises();
    const [constraints] = getUserMedia.mock.calls[0];
    expect(constraints.audio).toBe(false);
    expect(constraints.video.facingMode).toEqual({ ideal: 'environment' });
  });

  it('kamera dimatikan saat dialog ditutup', async () => {
    const s = stream();
    getUserMedia.mockResolvedValue(s);
    const wrapper = open();
    await flushPromises();
    await wrapper.setProps({ open: false });
    expect(s.track.stop).toHaveBeenCalled();
  });

  it('kamera dimatikan saat halaman ditinggalkan', async () => {
    const s = stream();
    getUserMedia.mockResolvedValue(s);
    const wrapper = open();
    await flushPromises();
    wrapper.unmount();
    mounted.length = 0;
    expect(s.track.stop).toHaveBeenCalled();
  });

  it('dialog yang ditutup sebelum izin dijawab tidak meninggalkan kamera menyala', async () => {
    let grant;
    getUserMedia.mockReturnValue(new Promise((resolve) => { grant = resolve; }));
    const wrapper = open();
    await flushPromises();
    await wrapper.setProps({ open: false });
    const s = stream();
    grant(s);
    await flushPromises();
    expect(s.track.stop).toHaveBeenCalled();
  });

  it('ambil foto, ulangi, lalu gunakan foto mengirim file JPEG', async () => {
    getUserMedia.mockResolvedValue(stream());
    const wrapper = open();
    await flushPromises();
    Object.defineProperty(wrapper.find('video').element, 'videoWidth', { value: 1280 });
    Object.defineProperty(wrapper.find('video').element, 'videoHeight', { value: 720 });

    await button(wrapper, 'Ambil foto').trigger('click');
    await flushPromises();
    expect(wrapper.find('img').attributes('src')).toBe('blob:foto');

    await button(wrapper, 'Ulangi').trigger('click');
    await flushPromises();
    expect(wrapper.find('img').exists()).toBe(false);

    await button(wrapper, 'Ambil foto').trigger('click');
    await flushPromises();
    await button(wrapper, 'Gunakan foto').trigger('click');
    await flushPromises();
    const [file] = wrapper.emitted('captured')[0];
    expect(file.type).toBe('image/jpeg');
    expect(file.name).toMatch(/^foto-\d{8}-\d{6}\.jpg$/);
    expect(wrapper.emitted('update:open').at(-1)).toEqual([false]);
  });

  it.each([
    ['NotAllowedError', 'Izin kamera ditolak'],
    ['NotFoundError', 'Kamera tidak ditemukan'],
    ['NotReadableError', 'dipakai aplikasi lain'],
  ])('%s memberi penjelasan dan jalan keluar', async (name, text) => {
    getUserMedia.mockRejectedValue(Object.assign(new Error('x'), { name }));
    const wrapper = open();
    await flushPromises();
    expect(wrapper.text()).toContain(text);
    expect(button(wrapper, 'Coba lagi')).toBeTruthy();
    await button(wrapper, 'Pilih file').trigger('click');
    expect(wrapper.emitted('pick-file')).toHaveLength(1);
  });

  it('browser tanpa akses kamera mendapat penjelasan, bukan layar kosong', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });
    const wrapper = open();
    await flushPromises();
    expect(wrapper.text()).toContain('https');
  });
});
