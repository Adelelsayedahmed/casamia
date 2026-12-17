// The placeholder catalogue (T158): a photo, caption and homepage section for the starting
// categories, and the example child categories (D6), set up the way the owner does it in the
// admin: Storage beside the rooms, with Bookcases and Shoe cabinets in it (Adel, 16 Dec 2026), and
// the families of Tableware, Textiles and Decor. Kept out of the seed, which writes exactly 10 categories (SC-008). Used
// for development and CI, and on staging only if Adel approves. Every photo in ./photos is a
// placeholder listed in design/PHOTO-SOURCES.md and replaced by Casamia's own photoshoot before
// launch. The Arabic texts are drafts for Adel's review.
import { STARTING_CATEGORIES } from "./categories";

/** data-model.md D3: the homepage sections a category can appear in. */
export type HomeSection = "rooms" | "storage" | "table" | "textiles_decor" | "mattress_banner";

export interface Text {
  en: string;
  ar: string;
}

/** A photo from the `photos/` folder, with its alt text. */
export interface PlaceholderPhoto {
  file: string;
  alt: Text;
}

export interface PlaceholderCategory {
  handle: string;
  /** ProductCategory.name and its ar-EG translation. */
  name: Text;
  /** For a child category this script creates; null for a starting category from the seed. */
  newChild: { parentHandle: string; rank: number } | null;
  /** ProductCategory.description: the caption shown under the name. */
  caption: Text;
  /** A file in ./photos and its alt text. */
  photo: PlaceholderPhoto;
  /** ProductCategory.metadata.home_section, or null to leave it off the homepage. */
  homeSection: HomeSection | null;
}

type Details = Pick<PlaceholderCategory, "caption" | "photo" | "homeSection">;

/** A starting category from the seed, with its names from there. */
export const starting = (handle: string, details: Details): PlaceholderCategory => {
  const seeded = STARTING_CATEGORIES.find((c) => c.handle === handle);
  if (seeded === undefined) throw new Error(`"${handle}" is not a starting category`);
  return { handle, name: { en: seeded.name, ar: seeded.nameAr }, newChild: null, ...details };
};

const child = (
  parentHandle: string,
  rank: number,
  handle: string,
  name: Text,
  details: Details,
): PlaceholderCategory => ({ handle, name, newChild: { parentHandle, rank }, ...details });

/** Parents come before their children. */
export const PLACEHOLDER_CATEGORIES: readonly PlaceholderCategory[] = [
  starting("furniture", {
    caption: {
      en: "Made by hand in our own workshop, for every room of the home.",
      ar: "مصنوع يدويًا في ورشتنا، لكل غرفة في البيت.",
    },
    photo: {
      file: "r-furniture.jpg",
      alt: {
        en: "A tan leather sofa and two linen armchairs in window light",
        ar: "كنبة جلد بنية وفوتيهان من الكتان في ضوء النافذة",
      },
    },
    homeSection: null,
  }),
  starting("living", {
    caption: { en: "Sofas, armchairs, TV units", ar: "كنب، فوتيهات، وحدات تلفزيون" },
    photo: {
      file: "r-living.jpg",
      alt: {
        en: "A grey velvet sofa and ochre armchairs in a warm wood-lined room",
        ar: "كنبة قطيفة رمادية وفوتيهات بلون المغرة في غرفة دافئة مكسوة بالخشب",
      },
    },
    homeSection: "rooms",
  }),
  child(
    "furniture",
    5,
    "storage",
    { en: "Storage", ar: "التخزين" },
    {
      caption: { en: "Bookcases, shoe cabinets", ar: "مكتبات، جزامات" },
      photo: {
        file: "r-storage.jpg",
        alt: {
          en: "Dark glass-front cabinets lit from inside, by a tall window",
          ar: "دواليب داكنة بأبواب زجاجية مضاءة من الداخل بجوار نافذة عالية",
        },
      },
      // Not one of the homepage's Rooms; its own categories are in the homepage's Storage.
      homeSection: null,
    },
  ),
  child(
    "storage",
    0,
    "bookcases",
    { en: "Bookcases", ar: "المكتبات" },
    {
      caption: { en: "Freestanding and built-in", ar: "قائمة بذاتها أو مدمجة" },
      photo: {
        file: "pk-3.jpg",
        alt: {
          en: "A walnut bookcase in a calm white room",
          ar: "مكتبة من الجوز في غرفة بيضاء هادئة",
        },
      },
      homeSection: "storage",
    },
  ),
  starting("bedroom", {
    caption: { en: "Beds, wardrobes, side tables", ar: "سراير، دواليب، كومودينو" },
    photo: {
      file: "r-bedroom.jpg",
      alt: {
        en: "A wide upholstered bed between two glowing lamps",
        ar: "سرير منجّد عريض بين أباجورتين مضاءتين",
      },
    },
    homeSection: "rooms",
  }),
  starting("dining", {
    caption: { en: "Tables, chairs, sideboards", ar: "ترابيزات، كراسي، بوفيهات" },
    photo: {
      file: "r-dining.jpg",
      alt: {
        en: "A pale stone dining table with brown leather chairs",
        ar: "ترابيزة سفرة من الحجر الفاتح وكراسي من الجلد البني",
      },
    },
    homeSection: "rooms",
  }),
  starting("entrance", {
    caption: { en: "Consoles, benches", ar: "كونسول، بنشات" },
    photo: {
      file: "c-entrance.jpg",
      alt: {
        en: "A dark console with a lamp against a wood wall",
        ar: "كونسول داكن عليه أباجورة أمام حائط خشبي",
      },
    },
    homeSection: "rooms",
  }),
  child(
    "storage",
    1,
    "shoe-cabinets",
    { en: "Shoe cabinets", ar: "الجزامات" },
    {
      caption: { en: "Oak, walnut, lacquer", ar: "بلوط، جوز، لاكيه" },
      photo: {
        file: "st-shoe.jpg",
        alt: {
          en: "A fluted oak cabinet in a sunlit room",
          ar: "دولاب من البلوط المضلّع في غرفة مشمسة",
        },
      },
      homeSection: "storage",
    },
  ),
  starting("outdoor", {
    caption: { en: "Lounge and dining", ar: "جلسات وسفرة خارجية" },
    photo: {
      file: "room-outdoor.jpg",
      alt: {
        en: "Teak sofas and armchairs on a terrace above the sea",
        ar: "كنب وفوتيهات من التيك على تراس يطل على البحر",
      },
    },
    homeSection: "rooms",
  }),
  starting("mattresses", {
    caption: { en: "Mattresses, for every kind of sleep.", ar: "مراتب تناسب كل طريقة نوم." },
    photo: {
      file: "mattress.jpg",
      alt: {
        en: "A bed made with a sand quilt and two pillows in soft light",
        ar: "سرير مفروش بلحاف رملي ومخدتين في ضوء هادئ",
      },
    },
    homeSection: "mattress_banner",
  }),
  child(
    "tableware",
    0,
    "dinnerware",
    { en: "Dinnerware", ar: "أطقم الأطباق" },
    {
      caption: { en: "Plates, bowls, platters", ar: "أطباق، سلطانيات، أطباق تقديم" },
      photo: {
        file: "t-dinner.jpg",
        alt: {
          en: "Glazed plates and bowls stacked on a wooden shelf",
          ar: "أطباق وسلطانيات مزججة على رف خشبي",
        },
      },
      homeSection: "table",
    },
  ),
  child(
    "tableware",
    1,
    "serveware",
    { en: "Serveware", ar: "أدوات التقديم" },
    {
      caption: { en: "Serving bowls, trays, jugs", ar: "سلطانيات تقديم، صواني، أباريق" },
      photo: {
        file: "t-serve.jpg",
        alt: { en: "White ceramic bowls, stacked", ar: "سلطانيات بيضاء من السيراميك" },
      },
      homeSection: "table",
    },
  ),
  child(
    "tableware",
    2,
    "glassware",
    { en: "Glassware", ar: "الأكواب والزجاج" },
    {
      caption: { en: "Glasses, carafes, candle holders", ar: "أكواب، دوارق، شمعدانات" },
      photo: {
        file: "t-glass.jpg",
        alt: {
          en: "A table set with glasses, plates and candles",
          ar: "ترابيزة مجهزة بالأكواب والأطباق والشموع",
        },
      },
      homeSection: "table",
    },
  ),
  starting("textiles", {
    caption: { en: "Cushions, throws, bed linen", ar: "وسائد، شالات، مفارش سرير" },
    photo: {
      file: "pr-throw.jpg",
      alt: { en: "A knitted throw and cushions on a sofa", ar: "شال محبوك ووسائد على كنبة" },
    },
    homeSection: "textiles_decor",
  }),
  child(
    "textiles",
    0,
    "cushions",
    { en: "Cushions", ar: "الوسائد" },
    {
      caption: { en: "Linen, bouclé, knit", ar: "كتان، بوكليه، تريكو" },
      photo: {
        file: "c-cushions.jpg",
        alt: {
          en: "Knitted cushions on a grey sofa by a tall window",
          ar: "وسائد تريكو على كنبة رمادية بجوار نافذة عالية",
        },
      },
      homeSection: null,
    },
  ),
  child(
    "textiles",
    1,
    "throws",
    { en: "Throws", ar: "الشالات" },
    {
      caption: { en: "Cotton, wool, fringed", ar: "قطن، صوف، بشراشيب" },
      photo: {
        file: "c-throws.jpg",
        alt: { en: "A fringed throw over a chair", ar: "شال بشراشيب على كرسي" },
      },
      homeSection: null,
    },
  ),
  child(
    "textiles",
    2,
    "bed-linen",
    { en: "Bed linen", ar: "مفارش السرير" },
    {
      caption: { en: "Sheets, duvet covers, pillowcases", ar: "ملايات، أكياس لحاف، أكياس مخدات" },
      photo: {
        file: "c-bed-linen.jpg",
        alt: { en: "Soft white linen sheets, up close", ar: "ملايات كتان بيضاء ناعمة عن قرب" },
      },
      homeSection: null,
    },
  ),
  starting("decor", {
    caption: { en: "Mirrors, vases, lighting", ar: "مرايات، فازات، إضاءة" },
    photo: {
      file: "t-decor.jpg",
      alt: { en: "A round mirror above dried flowers", ar: "مرآة دائرية فوق زهور مجففة" },
    },
    homeSection: "textiles_decor",
  }),
  child(
    "decor",
    0,
    "mirrors",
    { en: "Mirrors", ar: "المرايات" },
    {
      caption: { en: "Round, arched, full length", ar: "دائرية، مقوّسة، بطول كامل" },
      photo: {
        file: "c-mirrors.jpg",
        alt: {
          en: "A round mirror on a terracotta wall beside a plant",
          ar: "مرآة دائرية على حائط تراكوتا بجوار نبتة",
        },
      },
      homeSection: null,
    },
  ),
  child(
    "decor",
    1,
    "lighting",
    { en: "Lighting", ar: "الإضاءة" },
    {
      caption: { en: "Table, floor and pendant lamps", ar: "أباجورات، لمبات أرضية، معلّقات" },
      photo: {
        file: "c-lighting.jpg",
        alt: { en: "A lamp glowing warmly beside a curtain", ar: "أباجورة بضوء دافئ بجوار ستارة" },
      },
      homeSection: null,
    },
  ),
  child(
    "decor",
    2,
    "vases-objects",
    { en: "Vases & objects", ar: "فازات وتحف" },
    {
      caption: { en: "Glass, ceramic, stone", ar: "زجاج، سيراميك، حجر" },
      photo: {
        file: "c-vases.jpg",
        alt: {
          en: "Glass vases with wild flowers on a window shelf",
          ar: "فازات زجاجية بزهور برية على رف نافذة",
        },
      },
      homeSection: null,
    },
  ),
];
