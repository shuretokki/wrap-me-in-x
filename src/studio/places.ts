import {
  getCountries,
  getCountryCallingCode,
  isSupportedCountry,
} from "libphonenumber-js/min";
import type { CountryCode } from "libphonenumber-js/min";

const names = new Intl.DisplayNames("en", { type: "region" });

/** Every country with its English name, in order of that name. */
export const countries = getCountries()
  .map((code) => ({
    code,
    name: names.of(code) ?? code,
    dial: `+${getCountryCallingCode(code)}`,
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

/**
 * Guess where somebody edits from, without asking for permission.
 *
 * @returns City of their time zone, and a country from their language.
 */
export function guessPlace(): { city: string; country?: CountryCode } {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const city = zone.split("/").at(-1)?.replaceAll("_", " ") ?? "";
  const { region = "" } = new Intl.Locale(
    navigator.language,
  ).maximize();
  return isSupportedCountry(region)
    ? { city, country: region }
    : { city };
}

/**
 * Split a written place into its city and country.
 *
 * @param place - Such as "Jakarta, Indonesia".
 * @returns Both parts. A place without a known country is all city.
 */
export function readPlace(place: string) {
  const cut = place.lastIndexOf(",");
  const last = place.slice(cut + 1).trim();
  const country = countries.find(({ name }) => name === last)?.name;
  if (country === undefined) {
    return { city: place, country: "" };
  }
  return { city: cut < 0 ? "" : place.slice(0, cut), country };
}
