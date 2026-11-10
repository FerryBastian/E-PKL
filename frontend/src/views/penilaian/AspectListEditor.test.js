import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { ref } from 'vue';
import AspectListEditor from './AspectListEditor.vue';

// Dipasang lewat induk dengan v-model sungguhan, karena fokus baris baru bergantung pada urutan pembaruan v-model.
function mountEditor(names) {
  const items = ref(names.map((nama, i) => ({ uid: `u${i}`, nama })));
  const Host = {
    components: { AspectListEditor },
    setup: () => ({ items }),
    template: '<AspectListEditor v-model="items" id-prefix="k" label="Kompetensi divisi Produksi" :fallback="[\'Umum A\']" fallback-label="kompetensi umum" />',
  };
  return { wrapper: mount(Host, { attachTo: document.body }), items };
}
const button = (wrapper, text) => wrapper.findAll('button').find((b) => b.text() === text);

describe('daftar kompetensi per baris', () => {
  it('Tambah kompetensi memfokuskan baris baru; hapus memfokuskan baris berikutnya', async () => {
    const { wrapper, items } = mountEditor(['Merakit', 'Mengelas']);
    await button(wrapper, 'Tambah kompetensi').trigger('click');
    await flushPromises();
    expect(items.value).toHaveLength(3);
    expect(document.activeElement.id).toBe('k-2');
    await wrapper.find('[aria-label="Hapus Merakit"]').trigger('click');
    await flushPromises();
    expect(items.value.map((x) => x.nama)).toEqual(['Mengelas', '']);
    expect(document.activeElement.id).toBe('k-0');
    wrapper.unmount();
  });

  it('urutan bisa diubah; tombol di ujung daftar nonaktif; batas 12 baris', async () => {
    const { wrapper, items } = mountEditor(['A1', 'B2', 'C3']);
    expect(wrapper.find('#k-naik-0').attributes('disabled')).toBeDefined();
    expect(wrapper.find('#k-turun-2').attributes('disabled')).toBeDefined();
    await wrapper.find('#k-turun-0').trigger('click');
    await flushPromises();
    expect(items.value.map((x) => x.nama)).toEqual(['B2', 'A1', 'C3']);
    expect(document.activeElement.id).toBe('k-turun-1');
    items.value = Array.from({ length: 12 }, (_, i) => ({ uid: `n${i}`, nama: `K${i}` }));
    await flushPromises();
    expect(button(wrapper, 'Tambah kompetensi').attributes('disabled')).toBeDefined();
    expect(wrapper.text()).toContain('12 dari 12');
    wrapper.unmount();
  });

  it('menghapus baris terakhir kembali ke keadaan kosong yang menyebut kompetensi yang berlaku', async () => {
    const { wrapper, items } = mountEditor(['Satu']);
    await wrapper.find('[aria-label="Hapus Satu"]').trigger('click');
    await flushPromises();
    expect(items.value).toEqual([]);
    expect(wrapper.text()).toContain('Saat ini peserta dinilai dengan kompetensi umum: Umum A.');
    expect(document.activeElement.id).toBe('k-tambah');
    wrapper.unmount();
  });
});
