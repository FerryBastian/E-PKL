import { h } from 'vue';

// Merender data ikon dari @carbon/icons (impor per ikon, mis. '@carbon/icons/es/home/20').
// Tanpa `label` ikon dianggap hiasan dan disembunyikan dari pembaca layar.
// Ukuran ikon Carbon (px) ditulis dalam rem supaya ikut skala tampilan (lib/display-scale.js).
const rem = (px) => `${px / 16}rem`;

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
        width: rem(props.icon.attrs.width),
        height: rem(props.icon.attrs.height),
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
