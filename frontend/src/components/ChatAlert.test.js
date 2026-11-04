import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAuthStore } from '../stores/auth';
import { useChatInboxStore } from '../stores/chat-inbox';
import ChatAlert from './ChatAlert.vue';

const open = () => mount(ChatAlert, { global: { stubs: { RouterLink: { props: ['to'], template: '<a :data-to="to.name"><slot /></a>' } } } });

describe('ChatAlert', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('tidak tampil tanpa pesan belum dibaca', () => {
    useAuthStore().user = { id: 1, role: 'hrd' };
    expect(open().find('a').exists()).toBe(false);
  });

  it('HRD diarahkan ke Pesan instansi dan jumlahnya tertulis', () => {
    useAuthStore().user = { id: 1, role: 'hrd' };
    useChatInboxStore().count = 3;
    const link = open().find('a');
    expect(link.attributes('data-to')).toBe('pesan-instansi');
    expect(link.text()).toContain('3');
    expect(link.attributes('aria-label')).toBe('3 chat belum dibaca. Buka chat.');
  });

  it('instansi diarahkan ke Chat HRD', () => {
    useAuthStore().user = { id: 2, role: 'pemohon' };
    useChatInboxStore().count = 1;
    expect(open().find('a').attributes('data-to')).toBe('pesan-hrd');
  });

  it('jumlah besar diringkas menjadi 99+', () => {
    useAuthStore().user = { id: 1, role: 'hrd' };
    useChatInboxStore().count = 120;
    expect(open().find('a').text()).toContain('99+');
  });
});
