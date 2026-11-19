import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import ErrorSummary from './ErrorSummary.vue';

const nama = { id: 'i-nama', message: 'Nama: Wajib diisi.' };
const kota = { id: 'i-kota', message: 'Kota: Wajib diisi.' };

describe('ErrorSummary', () => {
  it('memindahkan fokus saat error baru muncul, tetapi tidak saat error berkurang karena sedang diperbaiki', async () => {
    const wrapper = mount(ErrorSummary, { props: { errors: [] }, attachTo: document.body });
    await wrapper.setProps({ errors: [nama, kota] });
    await nextTick();
    expect(document.activeElement).toBe(wrapper.element);

    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    await wrapper.setProps({ errors: [kota] });
    await nextTick();
    expect(document.activeElement).toBe(input);

    await wrapper.setProps({ errors: [kota, nama] });
    await nextTick();
    expect(document.activeElement).toBe(wrapper.element);
    wrapper.unmount();
    input.remove();
  });

  it('pesan umum diberi nama isian dari labelnya; pesan yang sudah menyebut labelnya dibiarkan (audit 2026-11-19)', () => {
    document.body.innerHTML = '<label for="f-hp">Nomor HP</label><input id="f-hp"><label for="f-nama">Nama lengkap</label><input id="f-nama">';
    const wrapper = mount(ErrorSummary, {
      props: { errors: [{ id: 'f-hp', message: 'Siswa 1: Wajib diisi.' }, { id: 'f-nama', message: 'Nama lengkap: Wajib diisi.' }, { id: 'tanpa-label', message: 'Unggah surat.' }] },
      attachTo: document.body,
    });
    expect(wrapper.findAll('li').map((li) => li.text())).toEqual(['Siswa 1, Nomor HP: Wajib diisi.', 'Nama lengkap: Wajib diisi.', 'Unggah surat.']);
    wrapper.unmount();
  });
});
