/** Where each editable piece sits in this template. */
export const parts = [
  ["banner", ".banner"],
  ["avatar", ".face"],
  ["name", "#profile-name"],
  ["handle", ".handle"],
  ["bio", ".bio"],
  ["location", ".place"],
  ["url", ".site"],
  ["since", ".since"],
  ["numbers", ".facts + .facts"],
  ["work", "article, .empty"],
  ["action", ".action"],
  ["footer", "footer"],
] as const;
