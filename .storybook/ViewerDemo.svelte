<script lang="ts">
  import content from "virtual:site";
  import InkPicture from "../src/lib/components/InkPicture.svelte";
  import Post from "../src/templates/x/Post.svelte";
  import Viewer from "../src/templates/x/Viewer.svelte";

  if ("error" in content) throw new Error(content.error);
  const { profile, work } = content.site;

  let viewer: ReturnType<typeof Viewer>;
  let idx = $state<number>();
  const posts: ReturnType<typeof Post>[] = [];
</script>

<div class="component-frame">
  {#each work as entry, i (entry.id)}
    <Post
      bind:this={posts[i]}
      {entry}
      author={profile}
      viewed={idx === i}
      onopen={() => viewer.open(i)}
    />
  {/each}
</div>

<Viewer
  bind:this={viewer}
  bind:idx
  length={work.length}
  name={(i) => work[i]?.title ?? ""}
  thumbnail={(i) => posts[i]?.pictureButton(0)}
  ratio={() => 1.5}
  title={(i) => posts[i]?.title()}
  ceiling={() => 0}
>
  {#snippet picture(i, onready)}
    {const entry = $derived(work[i])}
    {const first = $derived(entry?.pictures[0])}
    {#if entry && first}
      {#key entry.id}
        <InkPicture
          picture={first}
          eager
          {onready}
          toggle={`Show ${entry.title} in full colour`}
        />
      {/key}
    {/if}
  {/snippet}
  {#snippet details(i)}
    <p>{work[i]?.text}</p>
  {/snippet}
</Viewer>
