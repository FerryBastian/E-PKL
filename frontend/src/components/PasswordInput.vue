<script setup>
import { ref } from 'vue';
import View from '@carbon/icons/es/view/20';
import ViewOff from '@carbon/icons/es/view--off/20';
import AppIcon from './AppIcon';
import TextInput from './TextInput.vue';

// Isian kata sandi dengan tombol mata. Ikon mata bawaan Edge disembunyikan supaya tidak dobel.
defineProps({
  id: { type: String, required: true },
  autocomplete: { type: String, required: true },
  invalid: { type: Boolean, default: false },
  describedBy: { type: String, default: undefined },
});
const model = defineModel({ type: String, default: '' });
const shown = ref(false);
</script>

<template>
  <div class="relative">
    <TextInput
      :id="id"
      v-model="model"
      :type="shown ? 'text' : 'password'"
      :autocomplete="autocomplete"
      :invalid="invalid"
      :described-by="describedBy"
      class="pr-11 [&::-ms-reveal]:hidden"
    />
    <button
      type="button"
      class="absolute right-0 top-0 inline-flex size-11 items-center justify-center rounded-md text-teks-lembut transition-colors duration-150 hover:text-teks"
      :aria-label="shown ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
      :aria-pressed="shown ? 'true' : 'false'"
      @click="shown = !shown"
    >
      <AppIcon :icon="shown ? ViewOff : View" />
    </button>
  </div>
</template>
