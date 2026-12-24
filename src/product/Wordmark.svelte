<script lang="ts" module>
  const start =
    "M-0.5 -0.5h8v1.5h-8zM23.5 -0.5h6v3h-6zM-0.5 1h3.5v1.5h-3.5zM4.5 1h3v2h-3zM15.5 1.5h2v5.5h-2zM0.5 2.5h2.5v2h-2.5zM14.5 2.5h1v4.5h-1zM25.5 2.5h3v1h-3zM5.5 3h2v2h-2zM7.5 3.5h1v5.5h-1zM24.5 3.5h3v2h-3zM3 4h1v4.5h-1zM1.5 4.5h1.5v2h-1.5zM17.5 4.5h1v5.5h-1zM6.5 5h1v2h-1zM8.5 5.5h1v5.5h-1zM13.5 5.5h1v10h-1zM23.5 5.5h3v2h-3zM28.5 5.5h5v2.5h-5zM34.5 5.5h4v4h-4zM42.5 5.5h7v2.5h-7zM54 5.5h10.5v2.5h-10.5zM72.5 5.5h5v2.5h-5zM78.5 5.5h4v2.5h-4zM84.5 5.5h5v2.5h-5zM96.5 5.5h7v2.5h-7zM4 6h1v4.5h-1zM77.5 6h1v3h-1zM2.5 6.5h0.5v2h-0.5zM18.5 6.5h1v5.5h-1zM33.5 6.5h1v4h-1zM38.5 6.5h1v3h-1zM41.5 6.5h1v4h-1zM49.5 6.5h1v11.5h-1zM64.5 6.5h1v10h-1zM82.5 6.5h2v11.5h-2zM89.5 6.5h1v11.5h-1zM95.5 6.5h1v10.5h-1zM103.5 6.5h1v6h-1zM14.5 7h0.5v7.5h-0.5zM16 7h1.5v1h-1.5zM9.5 7.5h1v5.5h-1zM22.5 7.5h3v2h-3zM41 7.5h0.5v3h-0.5zM50.5 7.5h1v10.5h-1zM65.5 7.5h1v8h-1zM90.5 7.5h1v10.5h-1zM94.5 7.5h1v8.5h-1zM104.5 7.5h1v5h-1zM5 8h1v4.5h-1zM17 8h0.5v2h-0.5zM30 8h3.5v10h-3.5zM42.5 8h2v1h-2zM47 8h2.5v0.5h-2.5zM56 8h4.5v1.5h-4.5zM62.5 8h2v1h-2zM74.5 8h3v10h-3zM78.5 8h0.5v1h-0.5zM80 8h2.5v1h-2.5zM84.5 8h1.5v1h-1.5zM87 8h2.5v1h-2.5zM96.5 8h3v1h-3zM101 8h2.5v1h-2.5zM3.5 8.5h0.5v2h-0.5zM12.5 8.5h1v9h-1zM19.5 8.5h1v5.5h-1zM48 8.5h1.5v9h-1.5zM66.5 8.5h1v6h-1zM94 8.5h0.5v6h-0.5zM42.5 9h1v9h-1zM63.5 9h1v1h-1zM77.5 9h0.5v9h-0.5zM81 9h1.5v9h-1.5zM88 9h1.5v9h-1.5zM96.5 9h1.5v9h-1.5zM102 9h1.5v3.5h-1.5zM10.5 9.5h1v9h-1zM21.5 9.5h3v2h-3zM35.5 9.5h3v1h-3zM44.5 9.5h3.5v2.5h-3.5zM56 9.5h3.5v12h-3.5zM6 10h1v4.5h-1zM15 10h1v4.5h-1zM18 10h0.5v2h-0.5zM64 10h0.5v7.5h-0.5zM98 10h4v2.5h-4zM4.5 10.5h0.5v2h-0.5zM11.5 10.5h1v8h-1zM20.5 10.5h1v7h-1zM43.5 10.5h1v3.5h-1zM21.5 11.5h2v2h-2zM41 11.5h1.5v6h-1.5zM7 12h1v4.5h-1zM16 12h1v4.5h-1zM19 12h0.5v2h-0.5zM44.5 12h2v1h-2zM5.5 12.5h0.5v2h-0.5zM40 12.5h1v4h-1zM63.5 13h0.5v4.5h-0.5zM21.5 13.5h1v2h-1zM46.5 13.5h1.5v4h-1.5zM98 13.5h1v4.5h-1zM102.5 13.5h3v2.5h-3zM8 14h1v4.5h-1zM17 14h1v4.5h-1zM20 14h0.5v4.5h-0.5zM59.5 14h1v3.5h-1zM62.5 14h1v3.5h-1zM6.5 14.5h0.5v2h-0.5zM15.5 14.5h0.5v2h-0.5zM45.5 14.5h1v3.5h-1zM99 14.5h1v3.5h-1zM101.5 14.5h1v3.5h-1zM10 15h0.5v3.5h-0.5zM43.5 15h1v3h-1zM60.5 15h2v2.5h-2zM28.5 15.5h1.5v2.5h-1.5zM33.5 15.5h2v2.5h-2zM44.5 15.5h1v2.5h-1zM51.5 15.5h1v2.5h-1zM72.5 15.5h2v2.5h-2zM78 15.5h0.5v2.5h-0.5zM79 15.5h2v2.5h-2zM84.5 15.5h0.5v2.5h-0.5zM85.5 15.5h2.5v2.5h-2.5zM91.5 15.5h1v2.5h-1zM100 15.5h1.5v2.5h-1.5zM9 16h1v2.5h-1zM18 16h2v2.5h-2zM102.5 16h2v1h-2zM7.5 16.5h0.5v2h-0.5zM16.5 16.5h0.5v2h-0.5zM40.5 16.5h0.5v1h-0.5zM102.5 17h1v1h-1zM41.5 17.5h1v0.5h-1zM48.5 17.5h1v0.5h-1zM54 19h2v2.5h-2zM59.5 19h2v2.5h-2z";
  const end =
    "M135.5 -0.5h9v1h-9zM153.5 -0.5h3v1h-3zM111.5 0.5h4v4h-4zM136.5 0.5h9v1h-9zM152.5 0.5h3v1h-3zM110.5 1.5h1v2h-1zM115.5 1.5h1v2h-1zM136.5 1.5h3.5v1h-3.5zM142 1.5h3.5v1h-3.5zM151.5 1.5h3v1h-3zM137.5 2.5h3.5v1h-3.5zM143 2.5h3.5v1h-3.5zM150.5 2.5h3v1h-3zM138.5 3.5h3.5v2h-3.5zM144 3.5h3.5v2h-3.5zM149.5 3.5h3v1h-3zM148.5 4.5h3v1h-3zM110 5.5h5v2.5h-5zM119 5.5h5.5v2.5h-5.5zM125.5 5.5h4v2.5h-4zM139.5 5.5h3.5v1h-3.5zM145 5.5h5.5v1h-5.5zM124.5 6h1v3h-1zM129.5 6.5h1v11.5h-1zM140.5 6.5h3.5v2h-3.5zM146 6.5h3.5v2h-3.5zM130.5 7.5h1v10.5h-1zM111.5 8h3.5v10h-3.5zM121 8h3.5v10h-3.5zM125.5 8h0.5v1h-0.5zM127 8h2.5v1h-2.5zM141.5 8.5h3.5v1h-3.5zM147 8.5h3.5v1h-3.5zM128 9h1.5v9h-1.5zM142.5 9.5h3.5v3h-3.5zM148 9.5h3.5v2h-3.5zM141.5 11.5h1v3h-1zM146 11.5h1v4h-1zM149 11.5h3.5v1h-3.5zM140.5 12.5h1v3h-1zM142.5 12.5h1v1h-1zM144.5 12.5h1.5v2h-1.5zM147 12.5h1v5h-1zM150 12.5h3.5v2h-3.5zM139.5 13.5h1v3h-1zM138.5 14.5h1v3h-1zM145.5 14.5h0.5v1h-0.5zM148 14.5h1v4h-1zM151 14.5h3.5v1h-3.5zM110 15.5h1.5v2.5h-1.5zM115 15.5h2v2.5h-2zM119 15.5h2v2.5h-2zM124.5 15.5h3.5v2.5h-3.5zM131.5 15.5h1.5v2.5h-1.5zM137.5 15.5h1v3h-1zM146.5 15.5h0.5v2h-0.5zM149 15.5h1v3h-1zM152 15.5h3.5v3h-3.5zM136.5 16.5h1v2h-1zM150 16.5h2v2h-2zM135.5 17.5h1v1h-1zM147.5 17.5h0.5v1h-0.5zM155.5 17.5h1v1h-1z";

  // squares of our logo, whole or as two lines for a narrow screen.
  const parts = {
    whole: { box: "-0.5 -0.5 157 22", paths: [start, end] },
    start: { box: "-0.5 -0.5 106 22", paths: [start] },
    end: { box: "110 -0.5 46.5 22", paths: [end] },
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
