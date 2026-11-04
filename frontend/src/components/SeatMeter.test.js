import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import SeatMeter from './SeatMeter.vue';

const filledBoxes = (wrapper) => wrapper.findAll('span').filter((s) => s.classes('bg-tautan')).length;

describe('SeatMeter', () => {
  it('kotak berwarna menandai kursi yang sudah terisi; lowongan baru tampil kosong', () => {
    expect(filledBoxes(mount(SeatMeter, { props: { sisa: 2, jumlah: 2 } }))).toBe(0);
    expect(filledBoxes(mount(SeatMeter, { props: { sisa: 1, jumlah: 3 } }))).toBe(2);
    expect(filledBoxes(mount(SeatMeter, { props: { sisa: 0, jumlah: 4 } }))).toBe(4);
  });

  it('di atas 12 kursi memakai satu batang selebar porsi kursi terisi', () => {
    const bar = mount(SeatMeter, { props: { sisa: 15, jumlah: 20 } }).find('.bg-tautan');
    expect(bar.attributes('style')).toContain('width: 25%');
  });
});
