import { h } from 'vue';

// Merender data ikon dari @carbon/icons (impor per ikon, mis. '@carbon/icons/es/home/20').
// Tanpa `label` ikon dianggap hiasan dan disembunyikan dari pembaca layar.
export default {
  name: 'AppIcon',
  props: {
    icon: { type: Object, required: true },
    label: { type: String, default: '' },
  },
  setup(props) {
    return () => h(
      'svg',
      {
        ...props.icon.attrs,
        focusable: 'false',
        'aria-hidden': props.label ? undefined : 'true',
        role: props.label ? 'img' : undefined,
        'aria-label': props.label || undefined,
        class: 'shrink-0',
      },
      props.icon.content.map((child) => h(child.elem, child.attrs)),
    );
  },
};
