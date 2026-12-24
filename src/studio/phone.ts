import {
  AsYouType,
  getCountryCallingCode,
  isSupportedCountry,
  parsePhoneNumberFromString,
} from "libphonenumber-js/min";
import type { CountryCode } from "libphonenumber-js/min";

const FALLBACK: CountryCode = "US";

/**
 * Tell which country a stored number belongs to.
 *
 * @param val - Number that starts with "+", even an incomplete one.
 * @param near - Country to prefer when several share one code.
 * @returns Its country.
 */
export function phoneCountry(val: string, near?: CountryCode) {
  if (
    near !== undefined &&
    val.startsWith(`+${getCountryCallingCode(near)}`)
  ) {
    return near;
  }
  const typed = new AsYouType();
  typed.input(val);
  const code = typed.getCountry();
  if (code !== undefined) {
    return code;
  }
  const dial = typed.getCallingCode();
  return dial === "1" ? FALLBACK : (near ?? FALLBACK);
}

/**
 * Turn typed digits into a number with a country code.
 *
 * @param raw - What somebody typed or pasted.
 * @param country - Country for a number without its own code.
 * @returns Readable number that starts with "+".
 */
export function writePhone(raw: string, country: CountryCode) {
  const typed = new AsYouType(country);
  typed.input(raw);
  const full = typed.getNumberValue();
  const dial = `+${getCountryCallingCode(country)}`;
  if (full === undefined || raw.replaceAll(/\D/g, "") === "") {
    return dial;
  }
  return new AsYouType().input(full);
}

/**
 * Tell whether a number has a length that its country uses.
 *
 * @param val - Number that starts with "+".
 * @returns True for a number that can exist.
 */
export const isPhone = (val: string) =>
  parsePhoneNumberFromString(val)?.isPossible() === true;

/**
 * Accept only a country we have a calling code for.
 *
 * @param code - Two letters.
 * @returns That country, or undefined.
 */
export const knownCountry = (code: string) =>
  isSupportedCountry(code) ? code : undefined;
