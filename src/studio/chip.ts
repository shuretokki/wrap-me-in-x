/** One thumbnail in a row that somebody can reorder. */
export interface Chip {
  /** Stays unique and unchanged while somebody drags. */
  id: string;
  src: string | undefined;
  label: string;
  broken?: boolean;
}
