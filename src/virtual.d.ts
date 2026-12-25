declare module "virtual:site" {
  import type { SharePictures } from "#lib/content/share-picture.ts";

  const content: SiteContent & {
    hasCalendar: boolean;
    shares: SharePictures;
  };
  export default content;
}

declare module "virtual:icons" {
  import type { IconPack, IconSet } from "./lib/icons/names";

  const packs: Partial<Record<IconSet, IconPack>>;
  export default packs;
}
