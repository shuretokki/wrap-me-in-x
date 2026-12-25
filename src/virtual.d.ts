declare module "virtual:site" {
  const content: SiteContent & { hasCalendar: boolean };
  export default content;
}

declare module "virtual:icons" {
  import type { IconPack, IconSet } from "./lib/icons/names";

  const packs: Partial<Record<IconSet, IconPack>>;
  export default packs;
}
