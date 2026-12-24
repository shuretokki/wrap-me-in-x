/**
 * Bring one field into view and start on it.
 *
 * Opens each closed part that holds this field.
 *
 * @param panel - Element that holds all fields.
 * @param name - Field name, as its data-field attribute holds it.
 */
export function revealField(panel: HTMLElement, name: string) {
  const el = panel.querySelector<HTMLElement>(`[data-field="${name}"]`);
  for (const part of panel.querySelectorAll("details")) {
    if (el !== null && part.contains(el) && el.parentElement !== part) {
      part.open = true;
    }
  }
  el?.scrollIntoView({ block: "center" });
  el?.focus({ preventScroll: true });
}
