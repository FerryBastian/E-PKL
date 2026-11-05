import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { participantStages } from '../../api/participants';
import DivisionParticipantsView from './DivisionParticipantsView.vue';

const route = reactive({ name: 'peserta-divisi', query: {} });
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../../api/participants');

const Stage = { props: ['stage', 'defaultOpen'], template: '<i :data-stage="stage" :data-open="defaultOpen" />' };
const openStages = async () => {
  const wrapper = mount(DivisionParticipantsView, { global: { stubs: { DivisionStage: Stage, DetailOutlet: true, ListToolbar: true } } });
  await flushPromises();
  return wrapper.findAll('[data-stage]').filter((s) => s.attributes('data-open') === 'true').map((s) => s.attributes('data-stage'));
};

describe('kelompok yang terbuka di Peserta divisi', () => {
  beforeEach(() => {
    route.query = {};
    participantStages.mockResolvedValue({ segera_selesai: 1, berjalan: 2, akan_masuk: 3, selesai: 4 });
  });

  it('bawaannya hanya yang sedang berjalan', async () => {
    expect(await openStages()).toEqual(['segera_selesai', 'berjalan']);
  });

  it('tautan dari beranda ikut membuka kelompok tujuannya', async () => {
    route.query = { tahap: 'akan_masuk' };
    expect(await openStages()).toEqual(['segera_selesai', 'berjalan', 'akan_masuk']);
  });
});
