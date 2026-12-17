// The example looks of the placeholder catalogue (data-model.md D14), in the owner's order: the
// first one is also the homepage's banner. Two of them have a product that stands in several
// places, as a table sold with its chairs would (Adel, 17 Dec 2026).
import type { PlaceholderPhoto, Text } from "./placeholder-catalogue";

export interface PlaceholderLook {
  name: Text;
  /** The handle of the room it belongs to. */
  room: string;
  photo: PlaceholderPhoto;
  /** Each piece's handle, with the places it stands at: thousandths of the photo, cut 16:9. */
  pieces: [handle: string, ...places: [x: number, y: number][]][];
}

export const PLACEHOLDER_LOOKS: PlaceholderLook[] = [
  {
    name: { en: "The lakeside living room", ar: "غرفة معيشة على البحيرة" },
    room: "living",
    photo: {
      file: "lk-living.jpg",
      alt: {
        en: "A beige sofa, three armchairs and dark coffee tables before tall windows on a lake",
        ar: "كنبة بيج وثلاثة فوتيهات وترابيزات قهوة داكنة أمام نوافذ عالية على بحيرة",
      },
    },
    pieces: [
      ["nile-sofa", [495, 700]],
      ["garden-city-armchair", [165, 750], [780, 700], [900, 780]],
      ["dokki-coffee-table", [605, 820]],
    ],
  },
  {
    name: { en: "The quiet bedroom", ar: "غرفة النوم الهادئة" },
    room: "bedroom",
    photo: {
      file: "lk-bedroom.jpg",
      alt: {
        en: "A light upholstered bed with a dark nightstand between two glowing lamps",
        ar: "سرير منجّد فاتح مع كومودينو داكن بين مصباحين مضيئين",
      },
    },
    pieces: [
      ["maadi-bed", [330, 660]],
      ["mahalla-bed-linen", [420, 545]],
      ["edfu-nightstand", [700, 760]],
    ],
  },
  {
    name: { en: "The long table", ar: "المائدة الطويلة" },
    room: "dining",
    photo: {
      file: "lk-dining.jpg",
      alt: {
        en: "A long stone dining table with six dark chairs, a lit cabinet behind them",
        ar: "ترابيزة سفرة حجرية طويلة مع ست كراسي داكنة وخلفها خزانة مضاءة",
      },
    },
    pieces: [
      ["sinai-dining-table", [560, 620]],
      ["menya-dining-chair", [280, 720], [720, 770], [620, 500]],
      ["fayoum-bookcase", [440, 390]],
    ],
  },
];
