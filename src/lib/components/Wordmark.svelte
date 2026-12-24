<script lang="ts" module>
  const start =
    "M0 0h7v1h-7zM24 0h5v2h-5zM0 1h3v1h-3zM4.5 1h1.5v2h-1.5zM1 2h2v2h-2zM6 2h1v3h-1zM16 2h1v6h-1zM26 2h2v1h-2zM5.5 3h0.5v2h-0.5zM15 3h1v4h-1zM26 3h1v2h-1zM2 4h2v2h-2zM7 4h1v3h-1zM25 4h1v3h-1zM6.5 5h0.5v2h-0.5zM17 5h1v5h-1zM3 6h2v2h-2zM8 6h1v3h-1zM14 6h1v7h-1zM24 6h1v3h-1zM28 6h4v1.5h-4zM34 6h3v2h-3zM40 6h6v1.5h-6zM49.5 6h4.5v1.5h-4.5zM55 6h4v1.5h-4zM67 6h4v1.5h-4zM73 6h3v1.5h-3zM79 6h4v1.5h-4zM89 6h6v1.5h-6zM72 6.5h1v1h-1zM7.5 7h0.5v2h-0.5zM18 7h1v5h-1zM33 7h1v2h-1zM37 7h1v2h-1zM39 7h1v3h-1zM46 7h1v10.5h-1zM54 7h1v2h-1zM59 7h1v2.5h-1zM76 7h1v10.5h-1zM78 7h1v1.5h-1zM83 7h1v10.5h-1zM88 7h1v9.5h-1zM95 7h1v5h-1zM29.5 7.5h2.5v10h-2.5zM40 7.5h1v1h-1zM44.5 7.5h1.5v0.5h-1.5zM51.5 7.5h2.5v13.5h-2.5zM58 7.5h1v1h-1zM69 7.5h3.5v1h-3.5zM74.5 7.5h1.5v1h-1.5zM79 7.5h0.5v1h-0.5zM81.5 7.5h1.5v1h-1.5zM89 7.5h2v1h-2zM93.5 7.5h1.5v1h-1.5zM4 8h2v2h-2zM9 8h1v3h-1zM23 8h1v3h-1zM32 8h1v2h-1zM35 8h2v2h-2zM38.5 8h0.5v2h-0.5zM45.5 8h0.5v9h-0.5zM47 8h1v9.5h-1zM60 8h1v7h-1zM77 8h1v9.5h-1zM84 8h1v9.5h-1zM87 8h1v7.5h-1zM96 8h1v4h-1zM69 8.5h2.5v9h-2.5zM75.5 8.5h0.5v9h-0.5zM82.5 8.5h0.5v9h-0.5zM89 8.5h0.5v9h-0.5zM94.5 8.5h0.5v3.5h-0.5zM8.5 9h0.5v2h-0.5zM13 9h1v6h-1zM19 9h1v5h-1zM61 9h1v5h-1zM86.5 9h0.5v5h-0.5zM59.5 9.5h0.5v6.5h-0.5zM5 10h2v2h-2zM10 10h1v3h-1zM15 10h1v4h-1zM22 10h1v3h-1zM42 10h3.5v1.5h-3.5zM89.5 10.5h5v1.5h-5zM9.5 11h0.5v2h-0.5zM12 11h1v6h-1zM20 11h1v6h-1zM40 11h2v1.5h-2zM42 11.5h1v1h-1zM6 12h2v2h-2zM11 12h1v6h-1zM16 12h1v4h-1zM21 12h1v3h-1zM38.5 12h1.5v5h-1.5zM40 12.5h1v1h-1zM10.5 13h0.5v5h-0.5zM37.5 13h1v3h-1zM59 13.5h0.5v2.5h-0.5zM7 14h2v2h-2zM17 14h1v4h-1zM44 14h1.5v2h-1.5zM89.5 14h1v3.5h-1zM95 14h2v1.5h-2zM54 14.5h1v1.5h-1zM58 14.5h1v2.5h-1zM10 15h0.5v3h-0.5zM43 15h1v2h-1zM90.5 15h1v2.5h-1zM94 15h1v2.5h-1zM40 15.5h1v2h-1zM55 15.5h3v1.5h-3zM95 15.5h1v1h-1zM8 16h2v2h-2zM18 16h2v2h-2zM28 16h1.5v1.5h-1.5zM32 16h2v1.5h-2zM38 16h0.5v1h-0.5zM41 16h2v1.5h-2zM45 16h0.5v1h-0.5zM48 16h1v1.5h-1zM67 16h2v1.5h-2zM71.5 16h1.5v1.5h-1.5zM73.5 16h2v1.5h-2zM78 16h1.5v1.5h-1.5zM80 16h2.5v1.5h-2.5zM85 16h1v1.5h-1zM91.5 16h2.5v1.5h-2.5zM39 17h1v0.5h-1zM49.5 19.5h2v1.5h-2zM54 19.5h2v1.5h-2z";
  const end =
    "M124 0h7v1h-7zM142 0h2v1h-2zM125 1h2v1h-2zM129.5 1h2.5v1h-2.5zM141 1h2v1h-2zM104 2h3v3h-3zM126 2h2v2h-2zM130.5 2h2.5v2h-2.5zM140 2h2v1h-2zM103 3h1v1h-1zM107 3h1v1h-1zM139 3h2v1h-2zM127 4h2v1h-2zM131.5 4h2.5v1h-2.5zM138 4h2v1h-2zM128 5h2v1h-2zM132.5 5h2.5v1h-2.5zM137 5h2v1h-2zM102.5 6h4v1.5h-4zM109.5 6h4.5v1.5h-4.5zM116 6h3v1.5h-3zM129 6h2v2h-2zM133.5 6h4.5v1h-4.5zM115 6.5h1v1h-1zM119 7h1v10.5h-1zM133.5 7h3.5v1h-3.5zM104 7.5h2.5v10h-2.5zM111.5 7.5h4v1h-4zM117.5 7.5h1.5v1h-1.5zM120 8h1v9.5h-1zM130 8h2v1h-2zM134.5 8h2.5v1h-2.5zM111.5 8.5h2.5v9h-2.5zM118.5 8.5h0.5v9h-0.5zM131 9h2v1h-2zM135.5 9h2.5v1h-2.5zM132 10h2v2h-2zM136.5 10h2.5v2h-2.5zM131 11h1v2h-1zM130 12h1v2h-1zM133 12h2v1h-2zM137.5 12h2.5v1h-2.5zM129 13h1v2h-1zM134 13h2v1h-2zM138.5 13h2.5v1h-2.5zM128 14h1v2h-1zM135 14h2v2h-2zM139.5 14h2.5v2h-2.5zM127 15h1v2h-1zM102.5 16h1.5v1.5h-1.5zM106.5 16h2v1.5h-2zM109.5 16h2v1.5h-2zM114 16h2v1.5h-2zM117 16h1.5v1.5h-1.5zM121 16h1.5v1.5h-1.5zM126 16h1v2h-1zM136 16h2v1h-2zM140.5 16h2.5v2h-2.5zM125 17h1v1h-1zM137 17h3.5v1h-3.5zM143 17h1v1h-1z";
  const mark =
    "M0 0h7v1h-7zM24 0h5v2h-5zM0 1h3v1h-3zM4.5 1h1.5v2h-1.5zM1 2h2v2h-2zM6 2h1v3h-1zM16 2h1v6h-1zM26 2h2v1h-2zM5.5 3h0.5v2h-0.5zM15 3h1v4h-1zM26 3h1v2h-1zM2 4h2v2h-2zM7 4h1v3h-1zM25 4h1v3h-1zM6.5 5h0.5v2h-0.5zM17 5h1v5h-1zM3 6h2v2h-2zM8 6h1v3h-1zM14 6h1v7h-1zM24 6h1v3h-1zM7.5 7h0.5v2h-0.5zM18 7h1v5h-1zM4 8h2v2h-2zM9 8h1v3h-1zM23 8h1v3h-1zM8.5 9h0.5v2h-0.5zM13 9h1v6h-1zM19 9h1v5h-1zM5 10h2v2h-2zM10 10h1v3h-1zM15 10h1v4h-1zM22 10h1v3h-1zM9.5 11h0.5v2h-0.5zM12 11h1v6h-1zM20 11h1v6h-1zM6 12h2v2h-2zM11 12h1v6h-1zM16 12h1v4h-1zM21 12h1v3h-1zM10.5 13h0.5v5h-0.5zM7 14h2v2h-2zM17 14h1v4h-1zM10 15h0.5v3h-0.5zM8 16h2v2h-2zM18 16h2v2h-2z";

  // squares of our logo: whole, as two lines, or its first letter.
  const parts = {
    whole: { box: "0 0 144 21", paths: [start, end] },
    start: { box: "0 0 97 21", paths: [start] },
    end: { box: "102 0 42 21", paths: [end] },
    mark: { box: "0 0 29 18", paths: [mark] },
  };
</script>

<script lang="ts">
  let { part }: { part: keyof typeof parts } = $props();
  const { box, paths } = $derived(parts[part]);
</script>

<svg viewBox={box} aria-hidden="true">
  {#each paths as d (d)}
    <path {d} />
  {/each}
</svg>

<style>
  svg {
    display: block;
    block-size: 1em;
    fill: currentcolor;
    shape-rendering: crispedges;
  }
</style>
