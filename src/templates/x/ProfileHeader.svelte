<script lang="ts">
  import type { profileNumbers } from "../../lib/content/counts";
  import type { Profile, Site } from "../../lib/content/schema";
  import InkPicture from "../../lib/components/InkPicture.svelte";
  import { scrollToTop } from "../../lib/scroll";
  import Bio from "./Bio.svelte";
  import { siteName } from "../../lib/content/site-name";
  import Experience from "./Experience.svelte";
  import Icon, { siteIcon } from "./Icon.svelte";
  import KeyLink from "./KeyLink.svelte";

  interface Props {
    profile: Profile;
    /** How both pictures are drawn. */
    effects: Pick<Site, "banner" | "avatar">;
    numbers: ReturnType<typeof profileNumbers>;
    count: string;
    travels: boolean;
    onarrive: (arrived: boolean) => void;
    onfit: (fits: boolean) => void;
  }

  let {
    profile,
    effects,
    numbers,
    count,
    travels,
    onarrive,
    onfit,
  }: Props = $props();
  const links = $derived(profile.links ?? []);
  let small = $state(false);

  function watchLeave(update: (gone: boolean) => void) {
    return (el: HTMLElement) => {
      const watch = new IntersectionObserver(
        (entries) => update(entries.at(-1)?.isIntersecting === false),
        { rootMargin: "0px 0px 1000%" },
      );
      watch.observe(el);
      return () => watch.disconnect();
    };
  }

  function watchLines(el: HTMLElement) {
    const line = Number.parseFloat(getComputedStyle(el).lineHeight);
    const watch = new ResizeObserver(() =>
      onfit(el.offsetHeight < line * 2),
    );
    watch.observe(el);
    return () => watch.disconnect();
  }

  const watchBanner = watchLeave((gone) => {
    small = gone;
  });
  const watchHandle = watchLeave((gone) => onarrive(gone));
</script>

<section class={{ travels }} aria-labelledby="profile-name">
  <div class="banner" {@attach watchBanner}>
    <InkPicture
      picture={profile.banner}
      effect={effects.banner}
      toggle="Show banner in full colour"
      eager
    />
  </div>
  <div class="face">
    <div class="avatar notched" inert={travels && small}>
      <InkPicture
        picture={profile.avatar}
        effect={effects.avatar}
        toggle="Show profile picture in full colour"
        eager
      />
    </div>
    {#if travels}
      <button
        class="mini notched"
        type="button"
        aria-label="Back to top"
        inert={!small}
        onclick={scrollToTop}
      ></button>
    {/if}
  </div>
  <div class="action">
    {#if profile.action?.hidden !== true}
      <KeyLink
        href={profile.action?.url ?? profile.url}
        text={profile.action?.text ?? "Follow"}
      />
    {/if}
  </div>
  <h1 id="profile-name" {@attach watchLines}>{profile.name}</h1>
  {#if travels}
    <p class="count" aria-hidden="true">{count}</p>
  {/if}
  <p class="handle" {@attach watchHandle}>@{profile.handle}</p>
  <div class="about">
    <Bio text={profile.bio} />
    <ul class="facts">
      {#if profile.location !== undefined}
        <li class="place"><Icon name="pin" />{profile.location}</li>
      {/if}
      <li class="site">
        <Icon name="link" /><a href={profile.url} rel="external">
          {new URL(profile.url).host}/{profile.handle}
        </a>
      </li>
      {#if profile.since !== undefined}
        <li class="since"><Icon name="calendar" />{profile.since}</li>
      {/if}
    </ul>
    {#if links.length > 0 || profile.cv !== undefined}
      <ul class="facts links">
        {#if profile.cv !== undefined}
          <li>
            <a
              href={profile.cv}
              rel="external"
              download={`${profile.name} CV.pdf`}
            >
              <Icon name="download" />CV
            </a>
          </li>
        {/if}
        {#each links as { url, label }, i (i)}
          <li>
            <a href={url} rel="external">
              <Icon name={siteIcon(siteName(url))} />{label ??
                siteName(url)}
            </a>
          </li>
        {/each}
      </ul>
    {/if}
    {#if numbers.length > 0}
      <ul class="facts numbers">
        {#each numbers as { label, val } (label)}
          <li><b>{val}</b> {label}</li>
        {/each}
      </ul>
    {/if}
  </div>
</section>
<Experience roles={profile.experience ?? []} />

<style>
  section {
    --space-lead: var(--space-6);
    --banner: calc(min(100vi, var(--space-profile-width)) / 3);
    --name-stop: calc(
      var(--banner) + var(--space-3) + var(--touch-size) +
        var(--space-lead) - var(--space-2)
    );
    --face-stop: calc(var(--name-stop) * 0.85);
    --shrunk: 0.3235;

    display: contents;
  }

  .banner {
    position: relative;
    z-index: 2;
    aspect-ratio: 3 / 1;
  }

  .face {
    inline-size: var(--space-face);
    block-size: var(--space-face);
    margin-block: calc(-1 * var(--space-rise))
      calc(var(--space-rise) - var(--space-face));
    margin-inline-start: var(--space-4);
    position: relative;
    z-index: 3;
    pointer-events: none;
  }

  .avatar {
    block-size: 100%;
    padding: var(--space-1);
    background: var(--color-page);
    transform-origin: 0 0;
    pointer-events: auto;
  }

  .avatar > :global(.picture) {
    clip-path: var(--notch);
  }

  /* this button only covers our picture once that has shrunk. */
  .mini {
    position: absolute;
    inset: 0 auto auto 0;
    inline-size: var(--touch-size);
    block-size: var(--touch-size);
    pointer-events: auto;
  }

  .action {
    min-block-size: var(--touch-size);
    position: relative;
    inline-size: max-content;
    margin-block-start: var(--space-3);
    margin-inline: auto var(--space-4);
  }

  h1 {
    position: relative;
    z-index: 3;
    inline-size: fit-content;
    margin-block-start: var(--space-lead);
    margin-inline-start: var(--space-4);
    font: 600 var(--font-profile)/1.1 var(--font-heading);
    transform-origin: 0 0;
  }

  .handle,
  .count,
  .facts {
    color: var(--color-soft);
  }

  .handle {
    margin-inline-start: var(--space-4);
  }

  .count {
    position: sticky;
    inset-block-start: calc(var(--space-6) + var(--space-2));
    z-index: 3;
    block-size: 0;
    margin-inline-start: calc(
      var(--space-10) + var(--space-6) + var(--space-1)
    );
    line-height: 1;
    opacity: 0;
    pointer-events: none;
  }

  .about {
    padding: var(--space-3) var(--space-4) var(--space-4);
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
    color: var(--color-accent);
    overflow-wrap: anywhere;
  }

  .links {
    gap: 0 var(--space-4);
    margin-block-start: var(--space-1);
  }

  .links a {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    min-block-size: var(--touch-size);
    color: var(--color-ink);
    text-underline-offset: var(--space-1);
  }

  .facts b {
    color: var(--color-ink);
  }

  @media (width <= 26.25em) {
    section {
      --space-lead: var(--space-3);
      --shrunk: 0.44;
    }

    .action :global(.face) {
      padding-inline: var(--space-3);
    }

    .face {
      inline-size: var(--space-face-small);
      block-size: var(--space-face-small);
      margin-block: var(--space-avatar-rise-small)
        calc(var(--space-rise-small) - var(--space-face-small));
    }
  }

  @supports (animation-timeline: scroll()) {
    .travels .face {
      position: sticky;
      inset-block-start: var(--space-1);
    }

    .travels .avatar,
    .travels h1,
    .travels .count {
      /* stylelint-disable-next-line defensive-css/require-prefers-reduced-motion -- reduced motion removes our travels class */
      animation: shrink 1ms linear both;
      animation-timeline: scroll(root);
    }

    .travels .avatar {
      animation-range: 0 var(--face-stop);
    }

    .travels h1 {
      position: sticky;
      inset-block-start: var(--space-2);
      animation-name: settle;
      animation-range: calc(
          var(--name-stop) - var(--space-profile-width) / 6
        )
        var(--name-stop);
    }

    .travels .count {
      animation-name: show;
      animation-range: var(--name-stop)
        calc(var(--name-stop) + var(--space-6));
    }
  }

  @keyframes shrink {
    100% {
      transform: scale(var(--shrunk));
    }
  }

  @keyframes settle {
    50% {
      transform: translateX(calc(var(--touch-size) + var(--space-2)))
        scale(0.84);
    }

    100% {
      transform: translateX(calc(var(--touch-size) + var(--space-2)))
        scale(0.68);
    }
  }

  @keyframes show {
    100% {
      opacity: 1;
    }
  }
</style>
