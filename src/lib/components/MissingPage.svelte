<script lang="ts">
  import "#styles/missing/page.css";

  interface Props {
    title: string;
    message?: string | undefined;
    href: string;
    label: string;
  }

  let { title, message, href, label }: Props = $props();
</script>

<main class="missing-page">
  <div class="missing-art" aria-hidden="true"></div>
  <div class="missing-copy">
    <h1 class="missing-title">{title}</h1>
    {#if message !== undefined}
      <p class="missing-message">{message}</p>
    {/if}
    <a class="missing-action" {href} rel="external">
      {label}
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M4 12h16m-6-6 6 6-6 6"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </a>
  </div>
</main>
