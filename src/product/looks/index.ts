import arek from "./arek.webp";
import claire from "./claire.webp";
import enzo from "./enzo.webp";
import ifeoma from "./ifeoma.webp";
import mirta from "./mirta.webp";
import nora from "./nora.webp";
import timoteo from "./timoteo.webp";
import udai from "./udai.webp";

/** Pages of made-up people, built with our own tool. */
export const looks = [
  {
    name: "Ifeoma Oladeji",
    src: ifeoma,
    ground: [0.663, 0.863, 0.722],
    ink: [0.05, 0.25, 0.14],
  },
  {
    name: "Enzo Franco",
    src: enzo,
    ground: [1, 0.616, 0.42],
    ink: [0.42, 0.09, 0.02],
  },
  {
    name: "Nora Nielsen",
    src: nora,
    ground: [0.718, 0.761, 1],
    ink: [0.09, 0.11, 0.42],
  },
  {
    name: "Udai Suthar",
    src: udai,
    ground: [1, 0.824, 0.247],
    ink: [0.27, 0.16, 0],
  },
  {
    name: "Claire Vasseur",
    src: claire,
    ground: [1, 0.612, 0.765],
    ink: [0.45, 0.02, 0.21],
  },
  {
    name: "Timoteo Camacho",
    src: timoteo,
    ground: [0.639, 0.776, 0.961],
    ink: [0.05, 0.16, 0.45],
  },
  {
    name: "Mirta Torri",
    src: mirta,
    ground: [0.525, 0.878, 0.647],
    ink: [0.03, 0.26, 0.15],
  },
  {
    name: "Arkadiusz Walczak",
    src: arek,
    ground: [0.788, 0.69, 1],
    ink: [0.24, 0.07, 0.48],
  },
] as const;

export const LOOK_WIDTH = 896;
export const LOOK_HEIGHT = 1152;
