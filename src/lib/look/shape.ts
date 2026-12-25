// SPDX-FileCopyrightText: Tri Rianto Utomo
// SPDX-License-Identifier: Apache-2.0

import type { Look } from "#lib/content/schema.ts";

/**
 * Find which outline a site gives its buttons, menus and pictures.
 *
 * @param look - Checked look settings.
 * @returns Chosen outline, or notched without a choice.
 */
export function shapeOf(look: Look) {
  // older sites hold their choice next to a button colour.
  return look.shape ?? look.buttons?.shape ?? "notched";
}
