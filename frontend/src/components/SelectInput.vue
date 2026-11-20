<script setup>
defineProps({
  id: { type: String, required: true },
  options: { type: Array, required: true },
  placeholder: { type: String, default: '' },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
});
const model = defineModel({ type: [String, Number, null], default: '' });
</script>

<template>
  <select
    :id="id"
    v-model="model"
    :aria-invalid="invalid ? 'true' : undefined"
    :aria-describedby="describedBy"
    class="h-11 w-full rounded-md border border-garis-kuat bg-permukaan px-3 text-base text-teks transition-colors duration-150 disabled:bg-permukaan-2 aria-invalid:border-bahaya"
  >
    <option
      v-if="placeholder"
      :value="null"
      disabled
    >
      {{ placeholder }}
    </option>
    <!-- Opsi boleh berkelompok: `{ group, options }` menjadi optgroup (mis. jurusan utama program di atas jurusan lain). -->
    <template
      v-for="option in options"
      :key="option.group ?? option.value"
    >
      <optgroup
        v-if="option.options"
        :label="option.group"
      >
        <option
          v-for="child in option.options"
          :key="child.value"
          :value="child.value"
        >
          {{ child.label }}
        </option>
      </optgroup>
      <option
        v-else
        :value="option.value"
      >
        {{ option.label }}
      </option>
    </template>
  </select>
</template>
