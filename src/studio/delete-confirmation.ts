/**
 * Compare confirmation text without regard to case or outer spaces.
 *
 * @param text - Text from a person who requests deletion.
 * @param address - Site address, or an empty string for no address.
 * @returns True for a matching address or `delete` without an address.
 */
export function confirmsDelete(text: string, address: string) {
  const key = address === "" ? "delete" : address;
  return text.trim().toLowerCase() === key.trim().toLowerCase();
}
