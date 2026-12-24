<script lang="ts">
  import { onMount } from "svelte";
  import { toSite } from "../../../lib/content/site";
  import type { SiteDocuments } from "../../../lib/content/site";
  import { parts } from "../../../templates/x/parts";
  import Timeline from "../../../templates/x/Timeline.svelte";
  import type { FromPreview, Part, ToPreview } from "../../messages";

  const WORKING = '[role="tab"], [popovertarget], [popover]';
  const sheet = new CSSStyleSheet();
  let docs = $state.raw<SiteDocuments>();
  let editing = $state(true);
  const root = document.documentElement;

  const send = (msg: FromPreview) =>
    window.parent.postMessage(msg, location.origin);

  function mark(el: Element | undefined) {
    document
      .querySelector("[data-picked]")
      ?.removeAttribute("data-picked");
    el?.setAttribute("data-picked", "");
  }

  function find(part: Part, idx: number) {
    const query = parts.find(([name]) => name === part)?.[1];
    return query === undefined
      ? undefined
      : document.querySelectorAll(query)[idx];
  }

  function receive(e: MessageEvent<ToPreview>) {
    if (e.origin !== location.origin || e.source !== window.parent) {
      return;
    }
    const msg = e.data;
    if (msg.type === "clear") {
      mark(undefined);
      return;
    }
    if (msg.type === "mark") {
      const el = find(msg.part, msg.idx);
      mark(el);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    sheet.replaceSync(msg.css);
    editing = msg.editing;
    if (!editing) {
      mark(undefined);
    }
    docs = msg.docs;
    // pictures read their ink again whenever this attribute is set.
    root.dataset["theme"] = msg.dark ? "dark" : "light";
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

  function pick(e: MouseEvent) {
    const { target } = e;
    const works = target instanceof Element && target.closest(WORKING);
    if (!editing || works) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const piece = pieceOf(e);
    if (piece !== undefined) {
      const { part, query, el } = piece;
      const idx = [...document.querySelectorAll(query)].indexOf(el);
      mark(el);
      send({ type: "pick", part, idx });
    }
  }

  onMount(() => {
    document.adoptedStyleSheets = [sheet];
    send({ type: "ready" });
  });
</script>

<svelte:window
  onmessage={receive}
  onclickcapture={pick}
  onpointerover={hover}
/>

<svelte:head>
  <title>Preview</title>
</svelte:head>

<div>
  {#if docs !== undefined}
    {#key `${docs.look.motion}${docs.look.topBar}`}
      <Timeline site={toSite(docs)} />
    {/key}
  {/if}
</div>

<style>
  div {
    display: contents;
  }

  div :global([data-hovered]) {
    outline: var(--line-width) solid var(--color-accent);
    cursor: pointer;
  }

  div :global([data-picked]) {
    outline: var(--focus-width) dashed var(--color-accent);
    outline-offset: var(--space-1);
  }
</style>
