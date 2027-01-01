<script lang="ts">
  import { onMount, tick } from "svelte";
  import "./density.css";
  import { toSite } from "#lib/content/site.ts";
  import type { SiteDocuments } from "#lib/content/site.ts";
  import { calm } from "#lib/motion.ts";
  import { parts } from "#templates/x/parts.ts";
  import { plainClick } from "#templates/x/play.ts";
  import type { View } from "#templates/x/Tabs.svelte";
  import Thread from "#templates/x/Thread.svelte";
  import Timeline from "#templates/x/Timeline.svelte";
  import { readToPreview } from "./messages";
  import type { FromPreview, Part, ToPreview } from "./messages";
  import PickedFrame from "./PickedFrame.svelte";
  import { scrollForPiece } from "./preview-room";

  const WORKING = '[role="tab"], [popovertarget], [popover]';
  let { calendarPath }: { calendarPath?: string | undefined } =
    $props();
  const sheet = new CSSStyleSheet();
  let docs = $state.raw<SiteDocuments>();
  let threadId = $state<string>();
  let asked: string | false | undefined = false;
  const thread = $derived(
    docs?.work.find(
      (post) => post.hidden !== true && post.id === threadId,
    ),
  );
  let editing = $state(true);
  let view = $state<View>("work");
  let room = $state(0);
  let github = false;
  let css: string | undefined;
  let chosen = $state.raw<Extract<ToPreview, { type: "mark" }>>();
  /** Theme our studio knows about. */
  let dark: boolean | undefined;
  const root = document.documentElement;

  const send = (msg: FromPreview) =>
    window.parent.postMessage(msg, location.origin);

  const isElement = (el: EventTarget | null): el is Element =>
    el !== null && Element.prototype.isPrototypeOf(el);

  function reveal(el: Element | undefined) {
    if (room === 0 || el === undefined) {
      return;
    }
    const bar =
      el.closest('[role="tabpanel"]') === null
        ? undefined
        : document.querySelector('[role="tablist"]')?.parentElement;
    const top =
      bar == null
        ? 0
        : Math.max(
            0,
            bar.offsetHeight +
              Number.parseFloat(getComputedStyle(bar).insetBlockStart),
          );
    const by = scrollForPiece(el.getBoundingClientRect(), {
      top,
      bottom: window.innerHeight - room,
    });
    if (by !== 0) {
      const still =
        $calm || matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollBy({
        top: by,
        behavior: still ? "instant" : "smooth",
      });
    }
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
    const el = query && document.querySelectorAll(query)[idx];
    if (el === undefined && part === "github") {
      return document.getElementById("tab-github") ?? undefined;
    }
    return el;
  }

  function picked() {
    if (chosen === undefined) {
      return undefined;
    }
    const { part, idx, alternatives = [] } = chosen;
    return (
      find(part, idx) ??
      alternatives
        .map((name) => find(name, 0))
        .find((el) => el !== undefined)
    );
  }

  async function receive(e: MessageEvent<ToPreview>) {
    const msg = readToPreview(e);
    if (msg === undefined) {
      return;
    }
    switch (msg.type) {
      case "room":
        room = msg.bottom;
        break;
      case "clear":
        chosen = undefined;
        break;
      case "mark": {
        if (!editing) {
          break;
        }
        if (msg.part === "work") {
          view = "work";
        }
        await tick();
        chosen = msg;
        const el = picked();
        el?.removeAttribute("data-hovered");
        reveal(el);
        break;
      }
      case "show":
        show(msg);
        break;
    }
  }

  function show(msg: Extract<ToPreview, { type: "show" }>) {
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
      chosen = undefined;
      clearHover();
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
    if (!editing || !isElement(target)) {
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

  function clearHover() {
    document
      .querySelector("[data-hovered]")
      ?.removeAttribute("data-hovered");
  }

  function hover(e: PointerEvent) {
    clearHover();
    const el = e.pointerType === "mouse" ? pieceOf(e)?.el : undefined;
    if (el !== undefined && el !== picked()) {
      el.setAttribute("data-hovered", "");
    }
  }

  // a link would replace this preview, and many sites refuse frames.
  function follow(e: MouseEvent) {
    const link =
      isElement(e.target) &&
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
    const works = isElement(target) && target.closest(WORKING);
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
  onmessage={(e) => void receive(e)}
  onclickcapture={pick}
  onclick={follow}
  onpointerover={hover}
  onpointerout={(e) => {
    if (e.relatedTarget === null) {
      clearHover();
    }
  }}
/>

<svelte:head>
  <title>Preview</title>
</svelte:head>

<div class={{ editing }} style:--space-preview-room={`${room}px`}>
  {#if docs !== undefined}
    {const site = $derived(toSite(docs))}
    {#if thread !== undefined}
      <Thread {site} post={thread} back="#back" playable={!editing} />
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

<PickedFrame target={picked} />

<style>
  div {
    display: contents;
  }

  .editing :global(.timeline) {
    padding-block-end: var(--space-preview-room);
  }

  @media (width >= 56.25em) {
    .editing {
      --spare: calc(100% - var(--space-profile-width));

      display: grid;
      grid-template-columns:
        clamp(var(--spare) / 2, var(--preview-clearance), var(--spare))
        minmax(0, 1fr);
    }

    .editing :global(.timeline) {
      grid-column: 2;
      margin-inline-start: 0;
    }
  }

  @media (hover: hover) and (pointer: fine) {
    .editing :global([data-hovered]) {
      outline: var(--line-width) solid var(--color-accent);
      outline-offset: calc(-1 * var(--line-width));
      cursor: pointer;
    }
  }

  .editing :global(:is([data-work-id], footer, .empty)) {
    scroll-margin-block-start: var(--space-below-tabs);
  }
</style>
