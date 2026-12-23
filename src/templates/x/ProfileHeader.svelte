<script lang="ts">
  import type { Profile } from "../../lib/content/schema";
  import { calm } from "../../lib/motion";
  import Icon from "./Icon.svelte";
  import InkPicture from "../../lib/components/InkPicture.svelte";
  import MiniAvatar from "./MiniAvatar.svelte";
  import Settings from "./Settings.svelte";

  interface Props {
    profile: Profile;
    count: string;
  }

  let { profile, count }: Props = $props();
  let bar: HTMLElement;
  let solid = $state(false);
  let past = $state(false);

  function watchExit(onchange: (gone: boolean) => void) {
    return (el: HTMLElement) => {
      const watch = new IntersectionObserver(
        (entries) => onchange(entries.at(-1)?.isIntersecting === false),
        { rootMargin: `-${bar.offsetHeight}px 0px 1000%` },
      );
      watch.observe(el);
      return () => watch.disconnect();
    };
  }

  function goToTop() {
    window.scrollTo({ top: 0, behavior: $calm ? "instant" : "smooth" });
  }
</script>

<header bind:this={bar} class={["bar", { solid, past, calm: $calm }]}>
  <button class="top notched" type="button" aria-label="Back to top" onclick={goToTop}>
    <MiniAvatar src={profile.avatar.src} />
  </button>
  <div class="who">
    <p class="name">{profile.name}</p>
    <p class="muted count" aria-live="polite">{count}</p>
  </div>
  <Settings />
</header>
<div class="banner" {@attach watchExit((gone) => { solid = gone; })}>
  <InkPicture picture={profile.banner} toggle="Show banner in full colour" eager />
</div>
<section class="profile" aria-labelledby="profile-name">
  <div class="avatar notched" {@attach watchExit((gone) => { past = gone; })}>
    <InkPicture picture={profile.avatar} toggle="Show profile picture in full colour" eager />
  </div>
  <a class="follow notched" href={profile.url} rel="external" aria-label="Follow on GitHub">Follow</a>
  <h1 id="profile-name">{profile.name}</h1>
  <p class="muted">@{profile.handle}</p>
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
</section>

<style>
  .bar {
    position: sticky;
    inset-block-start: 0;
    z-index: 3;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    block-size: var(--space-name-bar);
    margin-block-end: calc(-1 * var(--space-name-bar));
    padding-inline: var(--space-3) var(--space-2);
    pointer-events: none;
  }

  .bar::before {
    position: absolute;
    z-index: -1;
    inset: 0;
    background: var(--color-page);
    content: "";
    opacity: 0;
  }

  .bar.solid::before {
    opacity: 1;
  }

  .bar.solid,
  .bar :global(button) {
    pointer-events: auto;
  }

  .top {
    position: relative;
    flex: none;
    display: grid;
    place-items: center;
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
  }

  .who {
    flex: 1;
    min-inline-size: 0;
  }

  .top,
  .who {
    visibility: hidden;
    opacity: 0;
    transform: translateY(50%);
  }

  .past :is(.top, .who) {
    visibility: visible;
    opacity: 1;
    transform: none;
  }

  .bar:not(.calm)::before {
    transition: opacity var(--motion-quick) var(--ease-settle);
  }

  .bar:not(.calm) :is(.top, .who) {
    /* stylelint-disable-next-line plugin/no-low-performance-animation-properties -- visibility switches once per https://developer.mozilla.org/en-US/docs/Web/CSS/visibility */
    transition-property: opacity, transform, visibility;
    transition-duration: var(--motion-base);
    transition-timing-function: var(--ease-settle);
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font: 600 var(--font-name-bar)/1.1 var(--font-pixel);
  }

  .count {
    line-height: 1;
  }

  .banner {
    aspect-ratio: 3 / 1;
  }

  .profile {
    position: relative;
    padding: var(--space-3) var(--space-4) var(--space-4);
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
    margin-block-start: var(--space-3);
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
