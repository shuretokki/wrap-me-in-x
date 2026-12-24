<script lang="ts">
  import Field from "./Field.svelte";
  import { countries, guessPlace, readPlace } from "./places";
  import SelectField from "./SelectField.svelte";

  interface Props {
    value: string;
    onfocus: () => void;
    onchange: (place: string | undefined) => void;
  }

  let { value, onfocus, onchange }: Props = $props();
  const place = $derived(readPlace(value));
  const guess = guessPlace();

  function save(city: string, country: string) {
    const parts = [city, country].filter((el) => el.trim() !== "");
    onchange(parts.length === 0 ? undefined : parts.join(", "));
  }
</script>

<div role="group" aria-label="Location">
  <div class="pair">
    <Field
      label="City"
      name="location"
      placeholder="Optional"
      value={place.city}
      {onfocus}
      onchange={(city) => save(city, place.country)}
    />
    <SelectField
      label="Country"
      value={place.country}
      options={[
        { id: "", text: "No country" },
        ...countries.map(({ name, code }) => ({
          id: name,
          text: name,
          also: code,
        })),
      ]}
      onchange={(country) => save(place.city, country)}
    />
  </div>
  {#if value === "" && guess.city !== ""}
    <button
      type="button"
      onclick={() =>
        save(
          guess.city,
          countries.find(({ code }) => code === guess.country)?.name ??
            "",
        )}>Use {guess.city}</button
    >
  {/if}
</div>

<style>
  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2);
  }

  button {
    min-block-size: var(--touch-size);
    color: var(--color-soft);
    text-decoration: underline;
    text-underline-offset: var(--space-1);
  }
</style>
