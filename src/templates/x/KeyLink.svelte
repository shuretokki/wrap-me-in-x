<script lang="ts">
  import { playOnEnter, rippleWhileIdle } from "./play";
  import RollText from "./RollText.svelte";

  interface Props {
    href: string;
    text: string;
    label?: string;
  }

  let { href, text, label }: Props = $props();
</script>

<a
  class="key"
  {href}
  rel="external"
  aria-label={label}
  {@attach playOnEnter}
  {@attach rippleWhileIdle}
>
  <span class="face notched">
    <span class="ink"></span>
    <span class="words"><RollText {text} /></span>
  </span>
</a>
