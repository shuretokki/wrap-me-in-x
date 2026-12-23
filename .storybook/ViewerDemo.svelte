<script lang="ts">
  import content from "virtual:site";
  import InkPicture from "../src/lib/components/InkPicture.svelte";
  import Post from "../src/templates/x/Post.svelte";
  import Viewer from "../src/templates/x/Viewer.svelte";

  if ("error" in content) throw new Error(content.error);
  const { profile, projects } = content.site;

  let viewer: ReturnType<typeof Viewer>;
  let idx = $state<number>();
  const posts: ReturnType<typeof Post>[] = [];
</script>

<div class="component-frame">
  {#each projects as project, i (project.url)}
    <Post
      bind:this={posts[i]}
      {project}
      author={profile}
      viewed={idx === i}
      onopen={() => viewer.open(i)}
    />
  {/each}
</div>

<Viewer
  bind:this={viewer}
  bind:idx
  length={projects.length}
  name={(i) => projects[i]?.name ?? ""}
  thumbnail={(i) => posts[i]?.pictureButton()}
  title={(i) => posts[i]?.title()}
  ceiling={() => 0}
>
  {#snippet picture(i, onready)}
    {const project = $derived(projects[i])}
    {#if project}
      {#key project.url}
        <InkPicture
          picture={project.picture}
          eager
          {onready}
          toggle={`Show ${project.name} in full colour`}
        />
      {/key}
    {/if}
  {/snippet}
  {#snippet details(i)}
    <p>{projects[i]?.text}</p>
  {/snippet}
</Viewer>
