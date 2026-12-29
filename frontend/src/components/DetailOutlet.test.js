import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import BaseDialog from './BaseDialog.vue';
import DetailOutlet from './DetailOutlet.vue';

const route = { name: 'peserta-detail', fullPath: '/peserta/1', params: { id: '1' }, matched: [{ name: 'peserta' }, { name: 'peserta-detail' }] };
const push = vi.fn();
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push, replace: vi.fn(), go: vi.fn(), resolve: vi.fn() }) }));

describe('DetailOutlet', () => {
  it('permintaan menutup yang datang dua kali hanya memundurkan sekali', async () => {
    const detail = { meta: { modalSize: 'drawer' }, path: '/peserta/1' };
    const wrapper = mount(DetailOutlet, {
      props: { list: 'peserta' },
      global: { stubs: { BaseDialog: true, RouterView: { setup: (_, { slots }) => () => slots.default({ Component: { render: () => null }, route: detail }) } } },
    });
    const dialog = wrapper.findComponent(BaseDialog);
    dialog.vm.$emit('update:open', false);
    dialog.vm.$emit('update:open', false);
    expect(push).toHaveBeenCalledTimes(1);
  });
});
