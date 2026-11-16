import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ApplicationTabs from './ApplicationTabs.vue';

const RouterLink = { props: ['to'], template: '<a :data-to="to.name"><slot /></a>' };
const render = (current) => mount(ApplicationTabs, { props: { current }, global: { stubs: { RouterLink } } });

describe('ApplicationTabs', () => {
  it('menautkan dua tab ke daftar pengajuan dan daftar lowongan', () => {
    const links = render('pengajuan-saya').findAll('a');
    expect(links.map((a) => a.text())).toEqual(['Pengajuan', 'Program PKL dibuka']);
    expect(links.map((a) => a.attributes('data-to'))).toEqual(['pengajuan-saya', 'lowongan-siswa']);
  });

  it('hanya tab yang sedang dibuka bertanda aria-current', () => {
    const links = render('lowongan-siswa').findAll('a');
    expect(links[0].attributes('aria-current')).toBeUndefined();
    expect(links[1].attributes('aria-current')).toBe('page');
  });
});
