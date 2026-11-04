import { describe, expect, it, vi } from 'vitest';
import { openRow } from './row-link';

function click(html, selector) {
  document.body.innerHTML = `<table><tr>${html}</tr></table>`;
  return { target: document.querySelector(selector) };
}

describe('openRow', () => {
  it('klik di sel biasa membuka baris', () => {
    const go = vi.fn();
    openRow(click('<td>Budi</td>', 'td'), go);
    expect(go).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['tautan', '<td><a href="#"><span>Budi</span></a></td>', 'span'],
    ['tombol', '<td><button>Tolak</button></td>', 'button'],
    ['kotak centang', '<td><input type="checkbox"></td>', 'input'],
    ['label', '<td><label>Pilih</label></td>', 'label'],
  ])('klik di %s tidak membuka baris', (_, html, selector) => {
    const go = vi.fn();
    openRow(click(html, selector), go);
    expect(go).not.toHaveBeenCalled();
  });

  it('menyorot teks tidak membuka baris', () => {
    const go = vi.fn();
    const spy = vi.spyOn(window, 'getSelection').mockReturnValue({ toString: () => 'Budi' });
    openRow(click('<td>Budi</td>', 'td'), go);
    expect(go).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
