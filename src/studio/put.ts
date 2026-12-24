/**
 * Change one entry of a list.
 *
 * @param list - List to copy.
 * @param idx - Position of an entry.
 * @param next - Fields to replace in it.
 * @returns A new list.
 */
export function put<T>(list: Array<T>, idx: number, next: Partial<T>) {
  return list.map((el, i) => (i === idx ? { ...el, ...next } : el));
}
