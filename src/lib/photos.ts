import type { ProductImage } from "./catalog";

/**
 * Photos on the public pages, from Unsplash (https://unsplash.com/license: free for commercial use, no credit needed;
 * they may not be sold on). Each can be found again at https://unsplash.com/photos/<id>. They show kinds of places,
 * never customers of TapFX: don't put a business name or a quote next to them.
 */
const photo = (name: string, alt: string, width: number, height: number): ProductImage => ({ src: `/photos/${name}.webp`, alt, width, height });

export const PHOTOS = {
  restaurant: photo("restaurant", "A guest reads the menu in a warmly lit restaurant", 1600, 1067), // 6JxC2GoC7i4
  cafe: photo("cafe", "A barista behind the coffee machine of a café", 1600, 1067), // c0nwj_lC9jk
  salon: photo("salon", "A bright hair salon with round mirrors", 1400, 934), // LGXN4OSQSa4
  boutique: photo("boutique", "Clothes on racks in a small boutique", 1400, 934), // qnKhZJPKFD8
  hotel: photo("hotel", "The reception desk of a hotel", 1400, 1050), // kfnWOD1Tbp8
  gym: photo("gym", "A dark gym with a line of light along the ceiling", 1100, 1650), // ER28K86K4Ho
  car: photo("car", "A car parked at night in blue light", 1400, 1120), // s40VRZ1HqXs
  handshake: photo("handshake", "Two people shake hands at a meeting", 1400, 935), // n95VMLxqM2I
} as const;

/** For the sample menu. */
export const DISHES = {
  kofta: photo("dish-kofta", "", 700, 933), // _7qAA_l97_I
  pakora: photo("dish-pakora", "", 900, 600), // zPZ3n-2DwHo
  chaat: photo("dish-chaat", "", 700, 676), // 8ZJ-Ip0KCV8
  rice: photo("dish-rice", "", 700, 1048), // Q5mPPGld5Zk
} as const;
