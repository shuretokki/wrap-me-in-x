<script lang="ts">
  import { onMount, tick } from "svelte";
  import { toSite } from "#lib/content/site.ts";
  import type { SiteDocuments } from "#lib/content/site.ts";
  import { parts } from "#templates/x/parts.ts";
  import { plainClick } from "#templates/x/play.ts";
  import type { View } from "#templates/x/Tabs.svelte";
  import Timeline from "#templates/x/Timeline.svelte";
  import type { FromPreview, Part, ToPreview } from "./messages";
  import PickedFrame from "./PickedFrame.svelte";

  const WORKING = '[role="tab"], [popovertarget], [popover]';
  let { calendarPath }: { calendarPath?: string | undefined } =
    $props();
  const sheet = new CSSStyleSheet();
  let docs = $state.raw<SiteDocuments>();
  let threadId = $state<string>();
  let asked: string | false | undefined = false;
  const thread = $derived(docs?.work.find(({ id }) => id === threadId));
  let editing = $state(true);
  let view = $state<View>("work");
  let github = false;
  let css: string | undefined;
  let picked = $state.raw<Element>();
  /** Theme our studio knows about. */
  let dark: boolean | undefined;
  const root = document.documentElement;

  const send = (msg: FromPreview) =>
    window.parent.postMessage(msg, location.origin);

  function reveal(el: Element | undefined) {
    const tall = (el?.clientHeight ?? 0) > window.innerHeight / 2;
    el?.scrollIntoView({
      block: tall ? "start" : "center",
      behavior: "smooth",
    });
  }

  function find(part: Part, idx: number) {
    const id = part === "work" ? docs?.work[idx]?.id : undefined;
    if (id !== undefined) {
      return (
        document.querySelector(`[data-work-id="${CSS.escape(id)}"]`) ??
        undefined
      );
    }
    const query = parts.find(([name]) => name === part)?.[1];
    return query === undefined
      ? undefined
      : document.querySelectorAll(query)[idx];
  }

  async function receive(e: MessageEvent<ToPreview>) {
    if (e.origin !== location.origin || e.source !== window.parent) {
      return;
    }
    const msg = e.data;
    if (msg.type === "clear") {
      picked = undefined;
      return;
    }
    if (msg.type === "mark") {
      await tick();
      const el = find(msg.part, msg.idx);
      picked = el;
      reveal(el);
      return;
    }
    const enter = !editing && msg.editing;
    if (enter || github !== msg.github) {
      github = msg.github;
      if (enter || github || view === "github") {
        view = github ? "github" : "work";
      }
    }
    const recolour = css !== msg.css;
    if (recolour) {
      css = msg.css;
      sheet.replaceSync(msg.css);
    }
    editing = msg.editing;
    if (!editing) {
      picked = undefined;
    }
    docs = msg.docs;
    // every edit sends this message, and a visitor may have moved on.
    if (enter || asked !== msg.thread) {
      asked = msg.thread;
      threadId = asked === false ? undefined : asked;
    }
    // pictures read their ink again whenever this attribute is set.
    dark = msg.dark;
    const theme = dark ? "dark" : "light";
    if (recolour || root.dataset["theme"] !== theme) {
      root.dataset["theme"] = theme;
    }
  }

  /** Find which editable piece holds an element. */
  function pieceOf({ target }: Event) {
    if (!editing || !(target instanceof Element)) {
      return undefined;
    }
    for (const [part, query] of parts) {
      const el = target.closest(query);
      if (el !== null) {
        return { part, query, el };
      }
    }
    return undefined;
  }

  function hover(e: PointerEvent) {
    document
      .querySelector("[data-hovered]")
      ?.removeAttribute("data-hovered");
    if (e.pointerType === "mouse") {
      pieceOf(e)?.el.setAttribute("data-hovered", "");
    }
  }

  // a link would replace this preview, and many sites refuse frames.
  function follow(e: MouseEvent) {
    const link =
      e.target instanceof Element &&
      e.target.closest<HTMLAnchorElement>("a[href]");
    if (
      !link ||
      e.defaultPrevented ||
      !plainClick(e) ||
      link.protocol === "mailto:"
    ) {
      return;
    }
    e.preventDefault();
    if (link.hash === "#thread") {
      threadId =
        link.closest("[data-work-id]")?.getAttribute("data-work-id") ??
        undefined;
    } else if (link.hash === "#back" && !editing) {
      threadId = undefined;
    }
    // our studio has no other pages of this site to show.
    if (link.origin !== location.origin) {
      window.open(link.href, "_blank", "noopener");
    }
  }

  function pick(e: MouseEvent) {
    const { target } = e;
    if (!editing || thread !== undefined) {
      return;
    }
    const works = target instanceof Element && target.closest(WORKING);
    if (works) {
      if (works.id === "tab-github") {
        send({ type: "pick", part: "github", idx: 0 });
      }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const piece = pieceOf(e);
    if (piece !== undefined) {
      const { part, query, el } = piece;
      const id = el.getAttribute("data-work-id");
      const idx =
        id === null
          ? [...document.querySelectorAll(query)].indexOf(el)
          : (docs?.work.findIndex((entry) => entry.id === id) ?? -1);
      if (idx < 0) {
        return;
      }
      picked = el;
      send({ type: "pick", part, idx });
    }
  }

  onMount(() => {
    document.adoptedStyleSheets = [sheet];
    send({ type: "ready" });
    // our page has its own theme button.
    const watch = new MutationObserver(() => {
      const next = root.dataset["theme"] === "dark";
      if (next !== dark) {
        dark = next;
        send({ type: "theme", dark });
      }
    });
    watch.observe(root, { attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  });
</script>

<svelte:window
  onmessage={receive}
  onclickcapture={pick}
  onclick={follow}
  onpointerover={hover}
/>

<svelte:head>
  <title>Preview</title>
</svelte:head>

<div>
  {#if docs !== undefined}
    {const site = $derived(toSite(docs))}
    {#if thread !== undefined}
      {#await import("#templates/x/Thread.svelte") then mod}
        <mod.default
          {site}
          post={thread}
          back="#back"
          playable={!editing}
        />
      {/await}
    {:else}
      {#key `${docs.look.motion}${docs.look.topBar}`}
        <Timeline
          {site}
          bind:view
          preview
          playable={!editing}
          {calendarPath}
          threadHref={() => "#thread"}
        />
      {/key}
    {/if}
  {/if}
</div>

<PickedFrame element={picked} />

<style>
  div {
    display: contents;
  }

  div :global([data-hovered]) {
    outline: var(--line-width) solid var(--color-accent);
    outline-offset: calc(-1 * var(--line-width));
    cursor: pointer;
  }

  div :global(:is([data-work-id], footer, .empty)) {
    scroll-margin-block-start: var(--space-below-tabs);
  }
</style>
