import type { Component, Snippet } from "svelte";
import type {
  HTMLAttributes,
  HTMLButtonAttributes,
  HTMLInputAttributes,
} from "svelte/elements";

/** Parts of Bits UI that we use. Its own source fails our strict types. */
type Box = HTMLAttributes<HTMLDivElement> & {
  "data-list"?: boolean;
  "data-choice"?: boolean;
};
type Popup = Box & {
  align?: "start" | "center" | "end";
  sideOffset?: number;
  preventScroll?: boolean;
  loop?: boolean;
  onCloseAutoFocus?: (e: Event) => void;
};
interface Holder {
  children: Snippet;
}

export declare const Combobox: {
  Root: Component<
    Holder & {
      type: "single";
      value: string;
      open?: boolean;
      allowDeselect?: boolean;
      inputValue?: string;
      onValueChange: (val: string) => void;
      onOpenChange?: (open: boolean) => void;
    },
    object,
    "open"
  >;
  Input: Component<
    Omit<HTMLInputAttributes, "value"> & { defaultValue?: string }
  >;
  Portal: Component<Holder>;
  Content: Component<Popup>;
  Viewport: Component<Box>;
  Item: Component<Box & { value: string; label: string }>;
};

export declare const DropdownMenu: {
  Root: Component<Holder & { open?: boolean }, object, "open">;
  Trigger: Component<
    HTMLButtonAttributes & {
      child?: Snippet<
        [
          {
            props: HTMLAttributes<HTMLElement> &
              Pick<HTMLButtonAttributes, "disabled" | "type">;
          },
        ]
      >;
    }
  >;
  Portal: Component<Holder>;
  Content: Component<
    Popup & {
      ref?: HTMLDivElement | null;
      onOpenAutoFocus?: (e: Event) => void;
    },
    object,
    "ref"
  >;
  Item: Component<
    Omit<Box, "onselect"> & { textValue?: string; onSelect: () => void }
  >;
};
