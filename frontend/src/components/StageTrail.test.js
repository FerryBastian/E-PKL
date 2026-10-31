import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import StageTrail from './StageTrail.vue';

const steps = [
  { key: 'draft', label: 'Draft' },
  { key: 'diajukan', label: 'Diajukan' },
  { key: 'disetujui', label: 'Disetujui' },
  { key: 'dibuka', label: 'Dibuka' },
];

describe('StageTrail', () => {
  it('menandai tahap selesai, sekarang, dan berikutnya', () => {
    const wrapper = mount(StageTrail, { props: { steps, current: 'diajukan' } });
    const items = wrapper.findAll('li');
    expect(items).toHaveLength(4);
    expect(items[0].text()).toContain('(selesai)');
    expect(items[1].attributes('aria-current')).toBe('step');
    expect(items[1].text()).toContain('(tahap sekarang)');
    expect(items[3].text()).toContain('(belum)');
  });

  it('menampilkan cabang berhenti beserta alasannya', () => {
    const wrapper = mount(StageTrail, {
      props: { steps, current: 'diajukan', stopped: { label: 'Ditolak', reason: 'Kuota divisi sudah cukup.' } },
    });
    const items = wrapper.findAll('li');
    expect(items).toHaveLength(3);
    expect(items[2].text()).toContain('Ditolak');
    expect(items[2].text()).toContain('Kuota divisi sudah cukup.');
    expect(items[2].attributes('aria-current')).toBe('step');
  });
});
