import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { chatEmojis } from '../lib/chat-emoji';
import EmojiPicker from './EmojiPicker.vue';

const mounted = [];
function open(props = {}) {
  const wrapper = mount(EmojiPicker, { props, attachTo: document.body });
  mounted.push(wrapper);
  return wrapper;
}
const trigger = (wrapper) => wrapper.find('button[aria-label="Pilih emoji"]');
const panel = (wrapper) => wrapper.find('[data-emoji-panel]');
const emoji = (wrapper) => panel(wrapper).findAll('button');
afterEach(() => mounted.splice(0).forEach((wrapper) => wrapper.unmount()));

describe('chatEmojis', () => {
  it('setiap emoji punya nama untuk pembaca layar dan tidak ada yang ganda', () => {
    const all = chatEmojis.flatMap((group) => group.items);
    expect(all.every((item) => item.emoji && item.name)).toBe(true);
    expect(new Set(all.map((item) => item.emoji)).size).toBe(all.length);
  });
});

describe('EmojiPicker', () => {
  it('panel tertutup sebagai bawaan, dan tombolnya bukan tombol kirim formulir', () => {
    const wrapper = open();
    expect(panel(wrapper).exists()).toBe(false);
    expect(trigger(wrapper).attributes('type')).toBe('button');
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('false');
  });

  it('menekan tombol membuka panel berkelompok', async () => {
    const wrapper = open();
    await trigger(wrapper).trigger('click');
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('true');
    expect(panel(wrapper).text()).toContain('Wajah');
    expect(emoji(wrapper).length).toBe(chatEmojis.flatMap((group) => group.items).length);
  });

  it('memilih emoji mengirim karakternya dan panel tetap terbuka untuk memilih lagi', async () => {
    const wrapper = open();
    await trigger(wrapper).trigger('click');
    const thumbs = panel(wrapper).find('button[aria-label="Jempol"]');
    await thumbs.trigger('click');
    expect(wrapper.emitted('pick')[0][0]).toBe('👍');
    expect(panel(wrapper).exists()).toBe(true);
  });

  it('pilihan lewat keyboard ditandai, supaya fokus tidak dipindah dari panel', async () => {
    const wrapper = open();
    await trigger(wrapper).trigger('click');
    const press = (detail) => emoji(wrapper)[0].element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
    press(0);
    expect(wrapper.emitted('pick')[0][1]).toEqual({ keyboard: true });
    press(1);
    expect(wrapper.emitted('pick')[1][1]).toEqual({ keyboard: false });
  });

  it('Escape menutup panel dan mengembalikan fokus ke tombol', async () => {
    const wrapper = open();
    await trigger(wrapper).trigger('click');
    await emoji(wrapper)[0].trigger('keydown', { key: 'Escape' });
    expect(panel(wrapper).exists()).toBe(false);
    expect(document.activeElement).toBe(trigger(wrapper).element);
  });

  it('klik di luar menutup panel', async () => {
    const wrapper = open();
    await trigger(wrapper).trigger('click');
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(panel(wrapper).exists()).toBe(false);
  });

  it('tombol panah berpindah antaremoji: enam kolom per baris', async () => {
    const wrapper = open();
    await trigger(wrapper).trigger('click');
    await wrapper.vm.$nextTick();
    const buttons = emoji(wrapper);
    expect(document.activeElement).toBe(buttons[0].element);
    await buttons[0].trigger('keydown', { key: 'ArrowRight' });
    expect(document.activeElement).toBe(buttons[1].element);
    await buttons[1].trigger('keydown', { key: 'ArrowDown' });
    expect(document.activeElement).toBe(buttons[7].element);
    await buttons[7].trigger('keydown', { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(buttons[6].element);
    await buttons[6].trigger('keydown', { key: 'ArrowUp' });
    expect(document.activeElement).toBe(buttons[0].element);
  });

  it('nonaktif saat pesan sedang dikirim', () => {
    expect(trigger(open({ disabled: true })).attributes('disabled')).toBeDefined();
  });
});
