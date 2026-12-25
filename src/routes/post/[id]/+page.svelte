<script lang="ts">
  import { resolve } from "$app/paths";
  import Thread from "#templates/x/Thread.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const path = $derived(
    resolve("/post/[id]", {
      id: encodeURIComponent(data.post.id),
    }),
  );
</script>

<Thread
  site={data.site}
  post={data.post}
  origin={data.origin}
  picture={data.picture}
  {path}
  back=""
/>
