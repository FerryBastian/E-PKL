import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import InstitutionAccountsSection from './InstitutionAccountsSection.vue';

// Persetujuan bergabung dengan instansi (2026-11-13).
const accounts = [
  { id: 2, name: 'Bu Rina', email: 'rina@sekolah.test', menunggu: true, disetujuiAt: null },
  { id: 1, name: 'Pak Budi', email: 'budi@sekolah.test', menunggu: false, disetujuiAt: '2026-11-01T02:00:00.000Z' },
];
async function render(decide = vi.fn()) {
  setActivePinia(createPinia());
  const wrapper = mount(InstitutionAccountsSection, { props: { load: vi.fn().mockResolvedValue(accounts), decide } });
  await flushPromises();
  return wrapper;
}

describe('InstitutionAccountsSection', () => {
  it('permintaan yang menunggu bertanda dan punya tombol Setujui dan Tolak; akun yang sudah bergabung tidak', async () => {
    const wrapper = await render();
    const rows = wrapper.findAll('li');
    expect(rows[0].text()).toContain('Menunggu persetujuan');
    expect(rows[0].findAll('button').map((b) => b.text())).toEqual(['Setujui', 'Tolak']);
    expect(rows[1].findAll('button')).toHaveLength(0);
    expect(rows[1].text()).toContain('bergabung');
  });

  it('keputusan dikirim dengan id akun dan daftarnya diganti hasil terbaru', async () => {
    const decide = vi.fn().mockResolvedValue([{ ...accounts[0], menunggu: false, disetujuiAt: '2026-11-13T02:00:00.000Z' }, accounts[1]]);
    const wrapper = await render(decide);
    await wrapper.find('button[aria-label="Setujui Bu Rina bergabung"]').trigger('click');
    await flushPromises();
    expect(decide).toHaveBeenCalledWith(2, true);
    expect(wrapper.text()).not.toContain('Menunggu persetujuan');
    expect(wrapper.emitted('decided')).toHaveLength(1);
  });
});
