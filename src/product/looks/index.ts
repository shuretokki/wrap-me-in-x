import ayu from "./ayu.webp";
import bram from "./bram.webp";
import citra from "./citra.webp";
import dimas from "./dimas.webp";
import eka from "./eka.webp";
import farah from "./farah.webp";
import gilang from "./gilang.webp";
import hana from "./hana.webp";

/** Pages of made-up people, built with our own tool. */
export const looks = [
  { name: "Ayu Lestari", src: ayu, ground: [0.663, 0.863, 0.722] },
  { name: "Bram Wijaya", src: bram, ground: [1, 0.616, 0.42] },
  { name: "Citra Dewanti", src: citra, ground: [0.718, 0.761, 1] },
  { name: "Dimas Putra", src: dimas, ground: [1, 0.824, 0.247] },
  { name: "Eka Sari", src: eka, ground: [1, 0.612, 0.765] },
  { name: "Farah Nabila", src: farah, ground: [0.639, 0.776, 0.961] },
  {
    name: "Gilang Ramadhan",
    src: gilang,
    ground: [0.525, 0.878, 0.647],
  },
  { name: "Hana Kusuma", src: hana, ground: [0.788, 0.69, 1] },
] as const;

export const LOOK_WIDTH = 896;
export const LOOK_HEIGHT = 1152;
