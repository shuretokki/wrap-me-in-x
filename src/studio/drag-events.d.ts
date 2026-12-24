import type { DndEvent } from "svelte-dnd-action";
import type { Chip } from "./chip";

declare module "svelte/elements" {
  interface DOMAttributes<T extends EventTarget> {
    onconsider?: (
      e: CustomEvent<DndEvent<Chip>> & { currentTarget: T },
    ) => void;
    onfinalize?: (
      e: CustomEvent<DndEvent<Chip>> & { currentTarget: T },
    ) => void;
  }
}
