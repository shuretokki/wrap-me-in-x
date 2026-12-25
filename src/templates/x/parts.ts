/** Where each editable piece sits in this template. */
export const parts = [
  ["banner", ".banner"],
  ["avatar", ".face"],
  ["name", "#profile-name"],
  ["handle", ".handle"],
  ["bio", ".bio"],
  ["location", ".place"],
  ["since", ".since"],
  ["links", ".site"],
  ["cv", ".cv"],
  ["post-count", ".post-count"],
  ["experience", ".experience"],
  ["github", ".github-panel"],
  ["work", "[data-work-id], .empty"],
  ["action", ".action"],
  ["footer", "footer"],
] as const;
