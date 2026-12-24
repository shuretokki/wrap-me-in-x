/**
 * Treat an empty field as one that nobody filled in.
 *
 * @param val - Text of an optional field.
 * @returns That text, or undefined for nothing but spaces.
 */
export const filled = (val: string) =>
  val.trim() === "" ? undefined : val;
