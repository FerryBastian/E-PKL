<script setup>
import { computed, onMounted, ref } from 'vue';
import { listRequests } from '../../api/requests';
import { listDivisions } from '../../api/references';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import DetailOutlet from '../../components/DetailOutlet.vue';
import FilterCombobox from '../../components/FilterCombobox.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import { requestTypeLabels, statusLabel } from '../../lib/status';
import { useUrlList } from '../../lib/use-url-list';
import RequestRows from './RequestRows.vue';
import { STAGES, stageOf } from './request-stage';

// Kebutuhan PKL untuk HRD dan admin: empat tab menurut tahap (permintaan pengguna 2026-12-29). Setiap tab punya pencarian,
// filter, dan halaman sendiri; yang tampil ada di alamat, milik tab lain diingat selama halaman ini terbuka.
const FILTERS = { search: '', divisionId: '', area: '', jenis: '', status: '' };
const { filters, perPage, pageSizes, setPerPage, list, pageCount, load, apply } = useUrlList(
  ({ stage, status, search, divisionId, area, jenis, page, limit, sort }) => {
    const current = stageOf({ stage, status });
    return listRequests({ tahap: current.value, status: statusIn(current, status), search, divisionId, area, jenis, page, limit, sort });
  },
  { params: { stage: 'tahap', status: 'status', search: 'cari', divisionId: 'divisi', area: 'area', jenis: 'jenis' }, sort: 'tahap' },
);
// Tab dengan satu status tidak punya filter status, dan status milik tab lain (alamat diketik tangan) diabaikan.
function statusIn(current, status) {
  return current.statuses.length > 1 && current.statuses.includes(status) ? status : '';
}
const stage = computed(() => stageOf(filters.value));
const status = computed(() => statusIn(stage.value, filters.value.status));
const filtered = computed(() => Boolean(status.value) || ['search', 'divisionId', 'area', 'jenis'].some((key) => filters.value[key]));

const remembered = {};
function openStage(value, next = remembered[value]) {
  if (value === stage.value.value) return;
  const { search, divisionId, area, jenis, page } = filters.value;
  remembered[stage.value.value] = { search, divisionId, area, jenis, status: status.value, page };
  apply({ ...FILTERS, ...next, stage: value === STAGES[0].value ? '' : value });
}
// Tab ditulis ulang di alamat, supaya mengganti filter status dari tautan `?status=` tidak ikut memindahkan tab.
const change = (next) => apply({ status: status.value, stage: stage.value === STAGES[0] ? '' : stage.value.value, ...next });
const clear = () => change(FILTERS);

const counts = computed(() => list.value.meta?.tahap?.jumlah ?? null);
const elsewhere = computed(() => (filters.value.search && list.value.state === 'ready'
  ? STAGES.filter((s) => s !== stage.value).map((s) => ({ ...s, count: list.value.meta?.tahap?.cocok?.[s.value] ?? 0 })).filter((s) => s.count)
  : []));

const divisions = ref([]);
onMounted(async () => {
  const { items } = await listDivisions().catch(() => ({ items: [] }));
  divisions.value = items.map((d) => ({ value: String(d.id), label: d.name, areas: (d.workshops ?? []).map((w) => w.name.trim()) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'id'));
});
// Satu workshop (mis. WORKSHOP BENER) tercatat terpisah di tiap divisi, jadi pilihannya nama unik. Divisi dan workshop
// saling mempersempit, dan pilihan yang tidak lagi cocok dilepas.
const hasArea = (d, area) => d.areas.some((name) => name.toLowerCase() === area.toLowerCase());
const areaOptions = computed(() => {
  const source = divisions.value.filter((d) => !filters.value.divisionId || d.value === filters.value.divisionId);
  const names = new Map(source.flatMap((d) => d.areas).map((name) => [name.toLowerCase(), name]));
  return [...names.values()].sort((a, b) => a.localeCompare(b, 'id')).map((name) => ({ value: name, label: name }));
});
const divisionOptions = computed(() => (filters.value.area ? divisions.value.filter((d) => hasArea(d, filters.value.area)) : divisions.value));
const mismatch = (divisionId, area) => {
  const division = divisions.value.find((d) => d.value === divisionId);
  return Boolean(area && division && !hasArea(division, area));
};
const chooseDivision = (value) => change({ divisionId: value, ...(mismatch(value, filters.value.area) && { area: '' }) });
const chooseArea = (value) => change({ area: value, ...(mismatch(filters.value.divisionId, value) && { divisionId: '' }) });

const jenisOptions = [{ value: '', label: 'Semua jenis' }, ...Object.entries(requestTypeLabels).map(([value, label]) => ({ value, label }))];
const statusOptions = computed(() => [{ value: '', label: 'Semua status' }, ...stage.value.statuses.map((value) => ({ value, label: statusLabel(value) }))]);
const active = computed(() => [
  filters.value.divisionId && { key: 'divisionId', label: `Divisi: ${divisions.value.find((d) => d.value === filters.value.divisionId)?.label ?? 'terpilih'}` },
  filters.value.area && { key: 'area', label: `Workshop: ${filters.value.area}` },
  filters.value.jenis && { key: 'jenis', label: `Jenis: ${requestTypeLabels[filters.value.jenis] ?? filters.value.jenis}` },
  status.value && { key: 'status', label: `Status: ${statusLabel(status.value)}` },
].filter(Boolean));
</script>

<template>
  <section
    aria-label="Daftar kebutuhan PKL"
    class="rounded-lg border border-garis bg-permukaan"
  >
    <StatusTabs
      :model-value="stage.value"
      :options="STAGES"
      :counts="counts"
      :include-all="false"
      label="Tahap kebutuhan"
      @update:model-value="openStage($event)"
    />
    <ListToolbar
      :key="stage.value"
      :search="filters.search"
      search-label="Cari nomor, divisi, atau workshop"
      :active="active"
      :inline-keys="['divisionId', 'area', 'jenis', 'status']"
      :total="list.state === 'ready' ? list.total : null"
      noun="kebutuhan"
      @update:search="change({ search: $event })"
      @remove="change({ [$event]: '' })"
      @clear="clear"
    >
      <template #inline>
        <BaseField
          v-slot="field"
          label="Divisi"
          hide-label
        >
          <FilterCombobox
            :id="field.id"
            :model-value="filters.divisionId"
            :options="divisionOptions"
            noun="divisi"
            @update:model-value="chooseDivision"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Workshop"
          hide-label
          class="md:[&_input]:w-52!"
        >
          <FilterCombobox
            :id="field.id"
            :model-value="filters.area"
            :options="areaOptions"
            noun="workshop"
            @update:model-value="chooseArea"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Jenis"
          hide-label
        >
          <SelectInput
            :id="field.id"
            :model-value="filters.jenis"
            :options="jenisOptions"
            @update:model-value="change({ jenis: $event })"
          />
        </BaseField>
        <BaseField
          v-if="stage.statuses.length > 1"
          v-slot="field"
          label="Status"
          hide-label
        >
          <SelectInput
            :id="field.id"
            :model-value="status"
            :options="statusOptions"
            @update:model-value="change({ status: $event })"
          />
        </BaseField>
      </template>
      <template
        v-if="filtered"
        #end
      >
        <BaseButton
          variant="text"
          class="max-md:hidden"
          @click="clear"
        >
          Hapus filter
        </BaseButton>
      </template>
    </ListToolbar>

    <StateMessage
      v-if="list.state === 'loading'"
      kind="loading"
      message="Memuat kebutuhan PKL…"
    />
    <StateMessage
      v-else-if="list.state === 'error'"
      kind="error"
      message="Daftar tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>
    <StateMessage
      v-else-if="!list.items.length"
      kind="empty"
      :message="filtered ? 'Tidak ada kebutuhan yang cocok di tab ini.' : stage.empty"
    >
      <BaseButton
        v-if="filtered"
        variant="secondary"
        @click="clear"
      >
        Hapus filter
      </BaseButton>
    </StateMessage>
    <RequestRows
      v-else
      :items="list.items"
    />
    <p
      v-if="elsewhere.length"
      class="flex flex-wrap items-center gap-2 border-t border-garis px-4 py-2 text-sm text-teks-lembut md:px-6"
    >
      Juga ditemukan di:
      <BaseButton
        v-for="s in elsewhere"
        :key="s.value"
        variant="text"
        compact
        @click="openStage(s.value, { search: filters.search })"
      >
        {{ s.label }} ({{ s.count }})
      </BaseButton>
    </p>
    <ListPager
      v-if="list.state === 'ready' && list.items.length"
      :page="filters.page"
      :page-count="pageCount"
      :per-page="perPage"
      :page-sizes="pageSizes"
      :total="list.total"
      noun="kebutuhan"
      always
      @go="change({ page: $event })"
      @size="setPerPage"
    />
  </section>
  <DetailOutlet
    list="kebutuhan"
    @closed="load({ quiet: true })"
  />
</template>
