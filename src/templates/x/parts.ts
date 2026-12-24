/** Where each editable piece sits in this template. */
export const parts = [
  ["banner", ".banner"],
  ["avatar", ".face"],
  ["name", "#profile-name"],
  ["handle", ".handle"],
  ["bio", ".bio"],
  ["location", ".bio + .facts > :nth-child(1)"],
  ["url", ".bio + .facts > :nth-child(2)"],
  ["since", ".bio + .facts > :nth-child(3)"],
  ["numbers", ".facts + .facts"],
  ["work", "article, .empty"],
  ["action", ".action"],
  ["footer", "footer"],
] as const;
