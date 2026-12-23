<script lang="ts">
  import type { Profile } from "../../lib/content/schema";
  import InkPicture from "../../lib/components/InkPicture.svelte";
  import Icon from "./Icon.svelte";

  interface Props {
    profile: Profile;
    onleave: (gone: boolean) => void;
  }

  let { profile, onleave }: Props = $props();

  function watchLeave(el: HTMLElement) {
    const watch = new IntersectionObserver(
      (entries) => onleave(entries.at(-1)?.isIntersecting === false),
      { rootMargin: "0px 0px 1000%" },
    );
    watch.observe(el);
    return () => watch.disconnect();
  }
</script>

<section aria-labelledby="profile-name">
<div class="curtain" {@attach watchLeave}>
<div class="banner">
  <InkPicture picture={profile.banner} toggle="Show banner in full colour" eager />
</div>
<div class="identity">
  <div class="avatar notched">
    <InkPicture picture={profile.avatar} toggle="Show profile picture in full colour" eager />
  </div>
  <a class="follow notched" href={profile.url} rel="external" aria-label="Follow on GitHub">Follow</a>
  <h1 id="profile-name">{profile.name}</h1>
  <p class="muted">@{profile.handle}</p>
</div>
</div>
<div class="about">
  <p class="bio">{profile.bio}</p>
  <ul class="facts">
    <li><Icon name="pin" />{profile.location}</li>
    <li><Icon name="link" /><a href={profile.url} rel="external">{new URL(profile.url).host}/{profile.handle}</a></li>
    <li><Icon name="calendar" />{profile.since}</li>
  </ul>
  <ul class="facts">
    <li><b>{profile.following}</b> Following</li>
    <li><b>{profile.followers}</b> Followers</li>
  </ul>
</div>
</section>

<style>
  .banner {
    aspect-ratio: 3 / 1;
  }

  .curtain {
    position: relative;
    z-index: 2;
    background: var(--color-page);
  }

  .identity {
    position: relative;
    padding: var(--space-3) var(--space-4);
  }

  .about {
    padding: 0 var(--space-4) var(--space-4);
  }

  .avatar {
    position: absolute;
    inset-inline-start: var(--space-4);
    inset-block-start: var(--space-avatar-rise);
    inline-size: var(--avatar-size);
    block-size: var(--avatar-size);
    padding: var(--space-1);
    background: var(--color-page);
  }

  .avatar > :global(.picture) {
    clip-path: var(--notch);
  }

  .follow {
    position: relative;
    display: block;
    inline-size: max-content;
    margin-inline-start: auto;
    padding: var(--space-2) var(--space-5);
    background: var(--color-ink);
    color: var(--color-page);
    font: 600 var(--font-action)/1.4 var(--font-pixel);
    text-decoration: none;
  }

  h1 {
    margin-block-start: var(--space-6);
    font: 600 var(--font-profile)/1.1 var(--font-pixel);
  }

  .bio {
    text-wrap: pretty;
  }

  .muted,
  .facts {
    color: var(--color-soft);
  }

  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-4);
    margin-block-start: var(--space-3);
  }

  .facts li {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }

  .facts a {
    color: var(--color-lapis);
    overflow-wrap: anywhere;
  }

  .facts b {
    color: var(--color-ink);
  }

  @media (width <= 26.25em) {
    .avatar {
      inset-block-start: var(--space-avatar-rise-small);
      inline-size: var(--avatar-size-small);
      block-size: var(--avatar-size-small);
    }

    h1 {
      margin-block-start: var(--space-3);
    }
  }

  @media (hover: hover) and (pointer: fine) {
    .follow:hover {
      background: var(--color-lapis);
      color: var(--color-on-lapis);
    }
  }
</style>
