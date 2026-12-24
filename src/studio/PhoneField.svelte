<script lang="ts">
  import { getCountryCallingCode } from "libphonenumber-js/min";
  import type { CountryCode } from "libphonenumber-js/min";
  import Field from "./Field.svelte";
  import {
    isPhone,
    knownCountry,
    phoneCountry,
    writePhone,
  } from "./phone";
  import { countries, guessPlace } from "./places";
  import SelectField from "./SelectField.svelte";

  interface Props {
    name: string;
    /** Number that starts with "+". */
    value: string;
    onchange: (val: string) => void;
  }

  let { name, value, onchange }: Props = $props();
  let near = $state<CountryCode | undefined>(guessPlace().country);
  const country = $derived(phoneCountry(value, near));
  const dial = $derived(`+${getCountryCallingCode(country)}`);
  const local = $derived(value.slice(dial.length).trim());

  function pick(code: string) {
    near = knownCountry(code);
    if (near !== undefined) {
      onchange(writePhone(local, near));
    }
  }
</script>

<div>
  <SelectField
    label="Code"
    value={country}
    options={countries.map(({ code, name, dial }) => ({
      id: code,
      text: `${name} ${dial}`,
      short: dial,
      also: code,
    }))}
    onchange={pick}
  />
  <Field
    label="WhatsApp"
    {name}
    type="tel"
    placeholder="Phone number"
    value={local}
    problem={local === "" || isPhone(value)
      ? undefined
      : "This number is too short or too long."}
    onchange={(raw) => onchange(writePhone(raw, country))}
  />
</div>

<style>
  div {
    display: grid;
    grid-template-columns: var(--code-width) minmax(0, 1fr);
    gap: var(--space-2);
  }
</style>
