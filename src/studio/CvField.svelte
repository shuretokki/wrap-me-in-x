<script lang="ts">
  import AddMenu from "./AddMenu.svelte";
  import EditRow from "./EditRow.svelte";
  import Field from "./Field.svelte";
  import Glyph from "./Glyph.svelte";

  interface Props {
    /** PDF as an address or as data, or nothing. */
    cv: string | undefined;
    problems: Map<string, string>;
    onchange: (name: string, cv: string | undefined) => void;
  }

  const MAX_FILE_MB = 5;
  const PREFIX = "https://";
  const options = [
    { id: "file", text: "PDF file", glyph: "file" },
    { id: "link", text: "Link", glyph: "link" },
  ] as const;

  let { cv, problems, onchange }: Props = $props();
  let input: HTMLInputElement;
  let trouble = $state<string>();

  function add(id: "file" | "link") {
    if (id === "file") {
      input.click();
    } else {
      onchange("cv!", PREFIX);
    }
    return Promise.resolve();
  }

  function take(file: File | undefined) {
    input.value = "";
    trouble = undefined;
    if (file === undefined) {
      return;
    }
    if (file.type !== "application/pdf") {
      trouble = "Choose a PDF. Most programs can save one.";
      return;
    }
    if (file.size > MAX_FILE_MB * 1_000_000) {
      trouble = `Choose a PDF below ${MAX_FILE_MB} MB.`;
      return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      if (typeof reader.result === "string") {
        onchange("cv!", reader.result);
      }
    });
    reader.addEventListener("error", () => {
      trouble = "This browser cannot read that file.";
    });
    reader.readAsDataURL(file);
  }
</script>

<div role="group" aria-label="CV">
  <h3>CV</h3>
  <input
    bind:this={input}
    class="visually-hidden"
    type="file"
    accept="application/pdf"
    tabindex="-1"
    aria-hidden="true"
    onchange={(e) => take(e.currentTarget.files?.[0])}
  />
  {#if cv === undefined}
    <AddMenu label="Add CV" {options} onadd={add} />
  {:else}
    <EditRow
      single
      unlabelled={!cv.startsWith(PREFIX)}
      remove="Remove CV"
      onremove={() => onchange("cv!", undefined)}
    >
      {#if cv.startsWith(PREFIX)}
        <Field
          label="Link"
          name="cv"
          prefix={PREFIX}
          inputmode="url"
          placeholder="example.com/cv.pdf"
          value={cv.slice(PREFIX.length)}
          problem={problems.get("profile.cv")}
          onchange={(val) =>
            onchange("cv", PREFIX + val.replace(/^https?:\/\//i, ""))}
        />
      {:else}
        <p class="file"><Glyph name="file" /> Your PDF is ready.</p>
      {/if}
    </EditRow>
  {/if}
  {#if trouble !== undefined}
    <p class="trouble" role="alert">{trouble}</p>
  {/if}
</div>

<style>
  div {
    position: relative;
    display: grid;
    gap: var(--space-2);
  }

  h3 {
    margin: 0;
    color: var(--color-soft);
    font-size: var(--font-note);
  }

  .file {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-block-size: var(--touch-size);
  }

  .trouble {
    color: var(--color-problem);
    font-size: var(--font-note);
  }
</style>
