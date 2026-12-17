// The test catalogue of feature 002 (research R16): placeholder products, fabrics, colour and
// material tags and one sale, loaded by the placeholder catalogue script for development and the
// browser tests only. Staging gets only what the owner adds. Every photo is a placeholder listed
// in design/PHOTO-SOURCES.md (picked by Adel, 16 Dec 2026) and replaced by Casamia's own
// photoshoot before launch. The Arabic texts are drafts for Adel's review. Prices are whole
// pounds, VAT included; sizes are in cm.

interface Text {
  en: string;
  ar: string;
}

/** The fabrics of the shared Fabric option (data-model.md D9), in the owner's order. */
export const PLACEHOLDER_FABRICS = [
  {
    name: { en: "Velvet", ar: "قطيفة" },
    photo: {
      file: "f-velvet.jpg",
      alt: { en: "Moss green velvet on a sofa's cushions", ar: "قطيفة خضراء زيتية على وسائد كنبة" },
    },
  },
  {
    name: { en: "Linen", ar: "كتان" },
    photo: {
      file: "f-linen.jpg",
      alt: { en: "Natural linen in soft folds", ar: "كتان طبيعي في طيات ناعمة" },
    },
  },
  {
    name: { en: "Bouclé", ar: "بوكليه" },
    photo: {
      file: "f-boucle.jpg",
      alt: { en: "Ivory bouclé on a rounded armrest", ar: "بوكليه عاجي على مسند مستدير" },
    },
  },
] as const;

export type FabricName = (typeof PLACEHOLDER_FABRICS)[number]["name"]["en"];

/** Product tags with their kind (data-model.md D10): the shop's colour and material filters. */
export const PLACEHOLDER_TAGS = [
  { name: { en: "Green", ar: "أخضر" }, kind: "colour" },
  { name: { en: "Cream", ar: "كريمي" }, kind: "colour" },
  { name: { en: "White", ar: "أبيض" }, kind: "colour" },
  { name: { en: "Grey", ar: "رمادي" }, kind: "colour" },
  { name: { en: "Brown", ar: "بني" }, kind: "colour" },
  { name: { en: "Black", ar: "أسود" }, kind: "colour" },
  { name: { en: "Blue", ar: "أزرق" }, kind: "colour" },
  { name: { en: "Terracotta", ar: "طوبي" }, kind: "colour" },
  { name: { en: "Gold", ar: "ذهبي" }, kind: "colour" },
  { name: { en: "Velvet", ar: "قطيفة" }, kind: "material" },
  { name: { en: "Linen", ar: "كتان" }, kind: "material" },
  { name: { en: "Bouclé", ar: "بوكليه" }, kind: "material" },
  { name: { en: "Cotton", ar: "قطن" }, kind: "material" },
  { name: { en: "Oak", ar: "بلوط" }, kind: "material" },
  { name: { en: "Walnut", ar: "جوز" }, kind: "material" },
  { name: { en: "Teak", ar: "تيك" }, kind: "material" },
  { name: { en: "Cane", ar: "خيزران" }, kind: "material" },
  { name: { en: "Metal", ar: "معدن" }, kind: "material" },
  { name: { en: "Glass", ar: "زجاج" }, kind: "material" },
  { name: { en: "Ceramic", ar: "سيراميك" }, kind: "material" },
] as const satisfies readonly { name: Text; kind: "colour" | "material" }[];

type TagName = (typeof PLACEHOLDER_TAGS)[number]["name"]["en"];

export interface Dimensions {
  lengthCm: number;
  widthCm: number;
  heightCm: number;
}

export interface PlaceholderVariant {
  /** The value of the product's own option, "Size"; null for a product with fabrics only. */
  size: Text | null;
  /** The fabric of the shared Fabric option, or null. */
  fabric: FabricName | null;
  dimensions: Dimensions;
  priceEgp: number;
  /** Pieces in stock at the Workshop ("Ready to ship"); 0 is made to order. */
  stock: number;
}

export interface PlaceholderProduct {
  handle: string;
  /** Product.title and its ar-EG translation. */
  name: Text;
  /** Product.material: the material line under the name. */
  material: Text;
  description: Text;
  /** The handle of its category, or null (the fabric swatches are in none). */
  category: string | null;
  /** A file in ./photos and its description (ProductImage.metadata.alt_en and alt_ar, D8). */
  photo: { file: string; alt: Text };
  /** Photos shown after the first on the product page: rooms and close-ups. */
  more?: readonly { file: string; alt: Text }[];
  /** The Casamia details (D7). */
  leadTimeWeeks: number;
  delivery: "team" | "parcel";
  care: Text;
  tags: readonly TagName[];
  /** The starting custom size rule it uses (workflows/seed/ensure-size-rules.ts); none if left out. */
  rule?: "Sofa" | "Mattress";
  variants: readonly PlaceholderVariant[];
}

/** The product's own option, and its Arabic title. */
export const SIZE_OPTION: Text = { en: "Size", ar: "المقاس" };

const cm = (label: string): Text => ({ en: `${label} cm`, ar: `${label} سم` });
const set = (count: number): Text => ({
  en: `Set of ${String(count)}`,
  ar: `طقم من ${String(count)}`,
});
const ONE_SIZE: Text = { en: "One size", ar: "مقاس واحد" };
const dims = (lengthCm: number, widthCm: number, heightCm: number): Dimensions => ({
  lengthCm,
  widthCm,
  heightCm,
});

/** One choice. */
const only = (size: Text, d: Dimensions, priceEgp: number, stock = 0): PlaceholderVariant[] => [
  { size, fabric: null, dimensions: d, priceEgp, stock },
];

/** One choice per size. */
const sizes = (...rows: [Text, Dimensions, number][]): PlaceholderVariant[] =>
  rows.map(([size, d, priceEgp]) => ({ size, fabric: null, dimensions: d, priceEgp, stock: 0 }));

/** One choice per size and fabric, each with its own price (specify: "each variant by fabric"). */
const inFabrics = (
  ...rows: [Text | null, Dimensions, Record<FabricName, number>][]
): PlaceholderVariant[] =>
  rows.flatMap(([size, d, prices]) =>
    PLACEHOLDER_FABRICS.map(({ name }) => ({
      size,
      fabric: name.en,
      dimensions: d,
      priceEgp: prices[name.en],
      stock: 0,
    })),
  );

const SOFA_CARE: Text = {
  en: "Vacuum the cushions weekly and blot spills at once with a dry cloth.",
  ar: "نظّف الوسائد بالمكنسة أسبوعيًا، وجفّف أي انسكاب فورًا بقطعة قماش جافة.",
};
const WOOD_CARE: Text = {
  en: "Dust with a soft dry cloth; keep out of direct sun and away from heat.",
  ar: "امسح الغبار بقطعة قماش ناعمة وجافة، وأبعدها عن الشمس المباشرة ومصادر الحرارة.",
};
const MATTRESS_CARE: Text = {
  en: "Turn the mattress every three months and air it when changing the sheets.",
  ar: "اقلب المرتبة كل ثلاثة أشهر، وهوّها عند تغيير الملايات.",
};
const WASH_CARE: Text = {
  en: "Machine wash at 30 °C and dry flat.",
  ar: "تُغسل في الغسالة على 30 درجة وتُجفف مفرودة.",
};
const STONEWARE_CARE: Text = {
  en: "Dishwasher safe; avoid sudden changes of temperature.",
  ar: "تتحمل غسالة الأطباق، وتجنب التغيرات المفاجئة في الحرارة.",
};

const SOFA_PRICES = (velvet: number, linen: number, boucle: number) => ({
  Velvet: velvet,
  Linen: linen,
  Bouclé: boucle,
});

/**
 * About 30 pieces across every room and group (research R16), in the shop's order (D11): each page
 * leads with a wide piece, and so does each group of five on All pieces and Furniture.
 */
export const PLACEHOLDER_PRODUCTS: readonly PlaceholderProduct[] = [
  {
    handle: "nile-sofa",
    name: { en: "Nile sofa", ar: "كنبة النيل" },
    material: {
      en: "Velvet, linen or bouclé on slim metal legs",
      ar: "قطيفة أو كتان أو بوكليه على أرجل معدنية رفيعة",
    },
    description: {
      en: "A curved three-seat sofa with loose back cushions.",
      ar: "كنبة منحنية بثلاثة مقاعد ووسائد ظهر منفصلة.",
    },
    category: "living",
    photo: {
      file: "p-nile-sofa.jpg",
      alt: {
        en: "A curved black velvet sofa with two woven cushions",
        ar: "كنبة منحنية من القطيفة السوداء بوسادتين منسوجتين",
      },
    },
    more: [
      {
        file: "pg-nile-sofa-1.jpg",
        alt: {
          en: "A close-up of the sofa's slim metal leg against dark velvet",
          ar: "لقطة قريبة لرجل الكنبة المعدنية الرفيعة على القطيفة الداكنة",
        },
      },
      {
        file: "pg-nile-sofa-2.jpg",
        alt: {
          en: "The sofa in velvet in a warm wood-lined room",
          ar: "الكنبة بالقطيفة في غرفة دافئة مكسوة بالخشب",
        },
      },
      {
        file: "pg-nile-sofa-3.jpg",
        alt: {
          en: "The sofa in a light fabric by a window over a lake",
          ar: "الكنبة بقماش فاتح بجوار نافذة تطل على بحيرة",
        },
      },
    ],
    leadTimeWeeks: 6,
    delivery: "team",
    care: SOFA_CARE,
    tags: ["Black", "Velvet", "Linen", "Bouclé", "Metal"],
    rule: "Sofa",
    variants: inFabrics(
      [cm("220"), dims(220, 95, 80), SOFA_PRICES(75_000, 68_000, 72_000)],
      [cm("260"), dims(260, 95, 80), SOFA_PRICES(87_500, 80_000, 84_000)],
    ),
  },
  {
    handle: "garden-city-armchair",
    name: { en: "Garden City armchair", ar: "فوتيه جاردن سيتي" },
    material: {
      en: "Velvet, linen or bouclé on dark oak legs",
      ar: "قطيفة أو كتان أو بوكليه على أرجل من البلوط الداكن",
    },
    description: {
      en: "A rounded armchair that wraps around you.",
      ar: "فوتيه مستدير يحتضن الجالس.",
    },
    category: "living",
    photo: {
      file: "p-garden-city-armchair.jpg",
      alt: {
        en: "A rounded tan armchair on dark oak legs",
        ar: "فوتيه مستدير بلون الجمل على أرجل من البلوط الداكن",
      },
    },
    leadTimeWeeks: 5,
    delivery: "team",
    care: SOFA_CARE,
    tags: ["Terracotta", "Velvet", "Linen", "Bouclé", "Oak"],
    variants: inFabrics([ONE_SIZE, dims(85, 88, 74), SOFA_PRICES(32_000, 28_000, 30_000)]),
  },
  {
    handle: "luxor-coffee-table",
    name: { en: "Luxor coffee table", ar: "ترابيزة قهوة الأقصر" },
    material: { en: "Marble and dark oak", ar: "رخام وبلوط داكن" },
    description: {
      en: "A marble top over an open dark oak shelf.",
      ar: "سطح من الرخام فوق رف مفتوح من البلوط الداكن.",
    },
    category: "living",
    photo: {
      file: "p-luxor-coffee-table.jpg",
      alt: {
        en: "A low coffee table with a cream marble top and a dark oak base",
        ar: "ترابيزة قهوة منخفضة بسطح من الرخام الكريمي وقاعدة من البلوط الداكن",
      },
    },
    leadTimeWeeks: 4,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Cream", "Black", "Oak"],
    variants: only(ONE_SIZE, dims(110, 55, 40), 14_900),
  },
  {
    handle: "siwa-sofa",
    name: { en: "Siwa loveseat", ar: "كنبة سيوة" },
    material: {
      en: "Velvet, linen or bouclé over a curved frame",
      ar: "قطيفة أو كتان أو بوكليه على هيكل منحنٍ",
    },
    description: {
      en: "A compact curved sofa for smaller rooms.",
      ar: "كنبة منحنية صغيرة للغرف الأصغر.",
    },
    category: "living",
    photo: {
      file: "p-siwa-sofa.jpg",
      alt: {
        en: "A curved sand-coloured sofa with two small cushions",
        ar: "كنبة منحنية بلون الرمل بوسادتين صغيرتين",
      },
    },
    leadTimeWeeks: 5,
    delivery: "team",
    care: SOFA_CARE,
    tags: ["Brown", "Velvet", "Linen", "Bouclé"],
    rule: "Sofa",
    variants: inFabrics(
      [cm("160"), dims(160, 85, 76), SOFA_PRICES(44_000, 40_000, 42_000)],
      [cm("190"), dims(190, 85, 76), SOFA_PRICES(50_000, 46_000, 48_000)],
    ),
  },
  {
    handle: "aswan-armchair",
    name: { en: "Aswan armchair", ar: "فوتيه أسوان" },
    material: { en: "Cream bouclé and dark oak", ar: "بوكليه كريمي وبلوط داكن" },
    description: { en: "A deep armchair with a loose cushion.", ar: "فوتيه عميق بوسادة منفصلة." },
    category: "living",
    photo: {
      file: "p-aswan-armchair.jpg",
      alt: {
        en: "A cream bouclé armchair on dark oak legs",
        ar: "فوتيه من البوكليه الكريمي على أرجل من البلوط الداكن",
      },
    },
    leadTimeWeeks: 4,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Cream", "Oak", "Bouclé"],
    variants: only(ONE_SIZE, dims(78, 80, 76), 24_500, 2),
  },
  {
    handle: "zamalek-sofa",
    name: { en: "Zamalek sofa", ar: "كنبة الزمالك" },
    material: {
      en: "Velvet, linen or bouclé on a black oak base",
      ar: "قطيفة أو كتان أو بوكليه على قاعدة من البلوط الأسود",
    },
    description: {
      en: "A low, generous sofa with three loose cushions.",
      ar: "كنبة منخفضة ورحبة بثلاث وسائد منفصلة.",
    },
    category: "living",
    photo: {
      file: "p-zamalek-sofa.jpg",
      alt: {
        en: "A long cream sofa on a black wood base",
        ar: "كنبة طويلة كريمية على قاعدة من الخشب الأسود",
      },
    },
    leadTimeWeeks: 5,
    delivery: "team",
    care: SOFA_CARE,
    tags: ["Cream", "Velvet", "Linen", "Bouclé", "Oak"],
    rule: "Sofa",
    variants: inFabrics(
      [cm("200"), dims(200, 90, 78), SOFA_PRICES(58_000, 52_000, 56_000)],
      [cm("240"), dims(240, 90, 78), SOFA_PRICES(67_000, 61_000, 65_000)],
    ),
  },
  {
    handle: "dokki-coffee-table",
    name: { en: "Dokki coffee table", ar: "ترابيزة قهوة الدقي" },
    material: { en: "Dark oak, a set of two", ar: "بلوط داكن، طقم من اثنتين" },
    description: {
      en: "Two rounded tables that slide into each other.",
      ar: "ترابيزتان مستديرتان تتداخلان معًا.",
    },
    category: "living",
    photo: {
      file: "p-dokki-coffee-table.jpg",
      alt: {
        en: "Two rounded coffee tables in dark oak",
        ar: "ترابيزتا قهوة مستديرتان من البلوط الداكن",
      },
    },
    leadTimeWeeks: 4,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Black", "Oak"],
    variants: only(ONE_SIZE, dims(120, 60, 42), 18_500),
  },
  {
    handle: "fayoum-bookcase",
    name: { en: "Fayoum bookcase", ar: "مكتبة الفيوم" },
    material: { en: "Dark oak and glass", ar: "بلوط داكن وزجاج" },
    description: {
      en: "A tall cabinet with glass doors, lit from inside.",
      ar: "مكتبة عالية بأبواب زجاجية وإضاءة داخلية.",
    },
    category: "bookcases",
    photo: {
      file: "p-fayoum-bookcase.jpg",
      alt: {
        en: "A dark oak bookcase with glass doors and lit shelves",
        ar: "مكتبة من البلوط الداكن بأبواب زجاجية ورفوف مضيئة",
      },
    },
    leadTimeWeeks: 6,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Black", "Oak", "Glass"],
    variants: sizes(
      [cm("120"), dims(120, 35, 220), 26_000],
      [cm("180"), dims(180, 35, 220), 34_000],
    ),
  },
  {
    handle: "port-said-shoe-cabinet",
    name: { en: "Port Said shoe cabinet", ar: "جزامة بورسعيد" },
    material: { en: "Glossy taupe lacquer", ar: "لاكيه لامع بلون رمادي بني" },
    description: {
      en: "Two doors and a drop-down front for the shoes.",
      ar: "بابان وواجهة قابلة للفتح للأحذية.",
    },
    category: "shoe-cabinets",
    photo: {
      file: "p-port-said-shoe-cabinet.jpg",
      alt: { en: "A glossy taupe shoe cabinet", ar: "جزامة لامعة بلون رمادي بني" },
    },
    leadTimeWeeks: 5,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Brown"],
    variants: sizes(
      [cm("100"), dims(100, 38, 100), 14_500],
      [cm("140"), dims(140, 38, 100), 18_500],
    ),
  },
  {
    handle: "alexandria-console",
    name: { en: "Alexandria console", ar: "كونسول إسكندرية" },
    material: { en: "Solid oak, natural or dark", ar: "بلوط صلب، طبيعي أو داكن" },
    description: {
      en: "A slim console with a crossbar, in two finishes.",
      ar: "كونسول رفيع بعارضة، بلونين.",
    },
    category: "entrance",
    photo: {
      file: "p-alexandria-console.jpg",
      alt: {
        en: "Two slim oak consoles, one dark and one natural",
        ar: "كونسولان رفيعان من البلوط، أحدهما داكن والآخر طبيعي",
      },
    },
    more: [
      {
        file: "pg-alexandria-console-1.jpg",
        alt: {
          en: "A close-up of the console with a clay lamp",
          ar: "لقطة قريبة للكونسول وعليه أباجورة من الفخار",
        },
      },
      {
        file: "pg-alexandria-console-2.jpg",
        alt: { en: "The console in a dark dressing room", ar: "الكونسول في غرفة ملابس داكنة" },
      },
    ],
    leadTimeWeeks: 4,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Brown", "Black", "Oak"],
    variants: only(ONE_SIZE, dims(120, 35, 80), 18_000),
  },
  {
    handle: "maadi-bed",
    name: { en: "Maadi bed", ar: "سرير المعادي" },
    material: { en: "Upholstered in sand linen", ar: "مكسو بكتان بلون الرمل" },
    description: {
      en: "A low upholstered bed with a wide headboard.",
      ar: "سرير منخفض مكسو بظهر عريض.",
    },
    category: "bedroom",
    photo: {
      file: "p-maadi-bed.jpg",
      alt: {
        en: "A low bed in sand linen with white pillows",
        ar: "سرير منخفض من الكتان بلون الرمل بمخدات بيضاء",
      },
    },
    more: [
      {
        file: "pg-maadi-bed-1.jpg",
        alt: {
          en: "The bed beside a dark nightstand and a tall lamp",
          ar: "السرير بجوار كومودينو داكن وأباجورة طويلة",
        },
      },
      {
        file: "pg-maadi-bed-2.jpg",
        alt: {
          en: "The bed in a calm bedroom with dark wood walls",
          ar: "السرير في غرفة نوم هادئة بجدران من الخشب الداكن",
        },
      },
    ],
    leadTimeWeeks: 6,
    delivery: "team",
    care: SOFA_CARE,
    tags: ["Brown", "Linen"],
    variants: sizes(
      [cm("160 × 200"), dims(210, 170, 110), 46_000],
      [cm("180 × 200"), dims(210, 190, 110), 52_000],
    ),
  },
  {
    handle: "edfu-nightstand",
    name: { en: "Edfu nightstand", ar: "كومودينو إدفو" },
    material: { en: "Dark lacquered wood", ar: "خشب مطلي بلاكيه داكن" },
    description: {
      en: "A low nightstand with one deep drawer.",
      ar: "كومودينو منخفض بدرج واحد عميق.",
    },
    category: "bedroom",
    photo: {
      file: "p-edfu-nightstand.jpg",
      alt: { en: "A low dark nightstand with one drawer", ar: "كومودينو داكن منخفض بدرج واحد" },
    },
    leadTimeWeeks: 4,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Brown"],
    variants: only(ONE_SIZE, dims(50, 40, 55), 9_500, 1),
  },
  {
    handle: "dahab-bed",
    name: { en: "Dahab bed", ar: "سرير دهب" },
    material: { en: "Upholstered in woven linen", ar: "مكسو بكتان منسوج" },
    description: {
      en: "A soft bed with a padded headboard and a roll cushion.",
      ar: "سرير ناعم بظهر مبطن ووسادة أسطوانية.",
    },
    category: "bedroom",
    photo: {
      file: "p-dahab-bed.jpg",
      alt: {
        en: "An upholstered beige bed with a charcoal throw",
        ar: "سرير مكسو باللون البيج وعليه شال رمادي داكن",
      },
    },
    leadTimeWeeks: 8,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Cream", "Linen"],
    variants: sizes(
      [cm("160 × 200"), dims(208, 168, 120), 49_000],
      [cm("180 × 200"), dims(208, 188, 120), 55_000],
    ),
  },
  {
    handle: "sahel-outdoor-sofa",
    name: { en: "Sahel outdoor sofa", ar: "كنبة الساحل الخارجية" },
    material: {
      en: "Teak with weatherproof cushions",
      ar: "تيك بوسائد مقاومة للعوامل الجوية",
    },
    description: {
      en: "A deep teak sofa for the garden or the terrace.",
      ar: "كنبة عميقة من التيك للحديقة أو التراس.",
    },
    category: "outdoor",
    photo: {
      file: "p-sahel-outdoor-sofa.jpg",
      alt: {
        en: "A teak outdoor sofa with cream cushions",
        ar: "كنبة خارجية من خشب التيك بوسائد كريمية",
      },
    },
    more: [
      {
        file: "pg-sahel-outdoor-sofa-1.jpg",
        alt: {
          en: "The sofa on a shaded terrace above the sea",
          ar: "الكنبة على تراس مظلل يطل على البحر",
        },
      },
      {
        file: "pg-sahel-outdoor-sofa-2.jpg",
        alt: {
          en: "The sofa and an armchair around a low round table outside",
          ar: "الكنبة وفوتيه حول ترابيزة مستديرة منخفضة في الخارج",
        },
      },
    ],
    leadTimeWeeks: 6,
    delivery: "team",
    care: {
      en: "Oil the teak twice a year; bring the cushions in when it rains.",
      ar: "ادهن التيك بالزيت مرتين في السنة، وأدخل الوسائد عند المطر.",
    },
    tags: ["Cream", "Teak"],
    rule: "Sofa",
    // One standard size, for the worked examples of contracts/pricing.md.
    variants: only(ONE_SIZE, dims(220, 95, 80), 68_000),
  },
  {
    handle: "gouna-outdoor-chair",
    name: { en: "Gouna outdoor chair", ar: "كرسي الجونة الخارجي" },
    material: {
      en: "Woven cord with weatherproof cushions",
      ar: "حبال منسوجة بوسائد مقاومة للعوامل الجوية",
    },
    description: {
      en: "A round swivel chair that stays outside all year.",
      ar: "كرسي مستدير دوّار يبقى في الخارج طوال العام.",
    },
    category: "outdoor",
    photo: {
      file: "p-gouna-outdoor-chair.jpg",
      alt: {
        en: "A round outdoor chair in dark woven cord with cream cushions",
        ar: "كرسي خارجي مستدير من الحبال الداكنة بوسائد كريمية",
      },
    },
    leadTimeWeeks: 3,
    delivery: "team",
    care: {
      en: "Rinse with water and let it dry in the sun.",
      ar: "اشطفه بالماء واتركه يجف في الشمس.",
    },
    tags: ["Cream", "Brown"],
    variants: only(ONE_SIZE, dims(58, 62, 85), 9_000, 6),
  },
  {
    handle: "heliopolis-dining-table",
    name: { en: "Heliopolis dining table", ar: "ترابيزة سفرة مصر الجديدة" },
    material: { en: "Marble on oak legs", ar: "رخام على أرجل من البلوط" },
    description: {
      en: "A long marble table for eight.",
      ar: "ترابيزة طويلة من الرخام لثمانية أفراد.",
    },
    category: "dining",
    photo: {
      file: "p-heliopolis-dining-table.jpg",
      alt: {
        en: "A long marble dining table on oak legs",
        ar: "ترابيزة سفرة طويلة من الرخام على أرجل من البلوط",
      },
    },
    leadTimeWeeks: 6,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Cream", "Oak"],
    variants: sizes(
      [cm("180"), dims(180, 90, 75), 38_000],
      [cm("220"), dims(220, 100, 75), 46_000],
    ),
  },
  {
    handle: "menya-dining-chair",
    name: { en: "Menya dining chair", ar: "كرسي سفرة المنيا" },
    material: {
      en: "Velvet, linen or bouclé on dark oak legs",
      ar: "قطيفة أو كتان أو بوكليه على أرجل من البلوط الداكن",
    },
    description: {
      en: "An upholstered dining chair with a curved back.",
      ar: "كرسي سفرة مكسو بظهر منحنٍ.",
    },
    category: "dining",
    photo: {
      file: "p-menya-dining-chair.jpg",
      alt: {
        en: "A grey upholstered dining chair on dark oak legs",
        ar: "كرسي سفرة مكسو باللون الرمادي على أرجل من البلوط الداكن",
      },
    },
    leadTimeWeeks: 5,
    delivery: "team",
    care: SOFA_CARE,
    tags: ["Grey", "Oak", "Velvet", "Linen", "Bouclé"],
    variants: inFabrics([ONE_SIZE, dims(56, 60, 92), SOFA_PRICES(7_800, 6_900, 7_400)]),
  },
  {
    handle: "delta-dining-chair",
    name: { en: "Delta dining chair", ar: "كرسي سفرة الدلتا" },
    material: { en: "Dark oak with a woven seat", ar: "بلوط داكن بمقعد منسوج" },
    description: {
      en: "An open armchair for the table, with a padded back.",
      ar: "كرسي سفرة بذراعين وظهر مبطن.",
    },
    category: "dining",
    photo: {
      file: "p-delta-dining-chair.jpg",
      alt: {
        en: "A dark oak dining chair with a beige woven seat and back",
        ar: "كرسي سفرة من البلوط الداكن بمقعد وظهر منسوجين باللون البيج",
      },
    },
    leadTimeWeeks: 4,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Brown", "Oak"],
    variants: only(ONE_SIZE, dims(48, 52, 84), 6_500, 4),
  },
  {
    handle: "karnak-sideboard",
    name: { en: "Karnak sideboard", ar: "بوفيه الكرنك" },
    material: { en: "Solid oak with a marble top", ar: "بلوط صلب بسطح من الرخام" },
    description: {
      en: "A long, low sideboard with two drawers and two doors.",
      ar: "بوفيه طويل منخفض بدرجين وبابين.",
    },
    category: "dining",
    photo: {
      file: "p-karnak-sideboard.jpg",
      alt: {
        en: "A long, low oak sideboard with a marble top",
        ar: "بوفيه طويل منخفض من البلوط بسطح من الرخام",
      },
    },
    leadTimeWeeks: 7,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Brown", "Oak"],
    variants: only(ONE_SIZE, dims(180, 45, 75), 36_000),
  },
  {
    handle: "sinai-dining-table",
    name: { en: "Sinai dining table", ar: "ترابيزة سفرة سيناء" },
    material: { en: "Dark oak on four round legs", ar: "بلوط داكن على أربع أرجل مستديرة" },
    description: { en: "A dining table with rounded corners.", ar: "ترابيزة سفرة بأركان مستديرة." },
    category: "dining",
    photo: {
      file: "p-sinai-dining-table.jpg",
      alt: {
        en: "A dark oak dining table on thick round legs",
        ar: "ترابيزة سفرة من البلوط الداكن على أرجل مستديرة سميكة",
      },
    },
    leadTimeWeeks: 6,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Black", "Oak"],
    variants: only(ONE_SIZE, dims(120, 120, 75), 29_500),
  },
  {
    handle: "nuweiba-mattress",
    name: { en: "Nuweiba mattress", ar: "مرتبة نويبع" },
    material: { en: "Pocket springs under a cotton cover", ar: "سوست منفصلة تحت غطاء قطني" },
    description: {
      en: "A medium-firm mattress in the four standard sizes.",
      ar: "مرتبة متوسطة الصلابة بالمقاسات القياسية الأربعة.",
    },
    category: "mattresses",
    photo: {
      file: "p-nuweiba-mattress.jpg",
      alt: {
        en: "A white quilted mattress with sand-coloured sides",
        ar: "مرتبة بيضاء مبطنة بجوانب بلون الرمل",
      },
    },
    leadTimeWeeks: 2,
    delivery: "team",
    care: MATTRESS_CARE,
    tags: ["White", "Cotton"],
    // The four standard sizes of contracts/pricing.md (width × length).
    rule: "Mattress",
    variants: sizes(
      [cm("120 × 200"), dims(200, 120, 25), 15_000],
      [cm("150 × 190"), dims(190, 150, 25), 17_500],
      [cm("160 × 200"), dims(200, 160, 25), 20_000],
      [cm("180 × 200"), dims(200, 180, 25), 24_000],
    ),
  },
  {
    handle: "marsa-mattress",
    name: { en: "Marsa mattress", ar: "مرتبة مرسى" },
    material: { en: "Pocket springs with a quilted top", ar: "سوست منفصلة بسطح مبطن" },
    description: {
      en: "A softer mattress with an extra padded layer.",
      ar: "مرتبة أنعم بطبقة مبطنة إضافية.",
    },
    category: "mattresses",
    photo: {
      file: "p-marsa-mattress.jpg",
      alt: {
        en: "A quilted white mattress with grey sides",
        ar: "مرتبة بيضاء مبطنة بجوانب رمادية",
      },
    },
    leadTimeWeeks: 2,
    delivery: "team",
    care: MATTRESS_CARE,
    tags: ["White", "Grey", "Cotton"],
    rule: "Mattress",
    variants: sizes(
      [cm("160 × 200"), dims(200, 160, 32), 26_000],
      [cm("180 × 200"), dims(200, 180, 32), 31_000],
    ),
  },
  {
    handle: "mahalla-bed-linen",
    name: { en: "Mahalla bed linen", ar: "مفارش المحلة" },
    material: { en: "Egyptian cotton percale", ar: "بيركال من القطن المصري" },
    description: {
      en: "A duvet cover, a fitted sheet and two pillowcases.",
      ar: "غطاء لحاف وملاية بأستك وكيسا مخدة.",
    },
    category: "bed-linen",
    photo: {
      file: "p-mahalla-bed-linen.jpg",
      alt: {
        en: "Folded white cotton bed linen with two pillowcases",
        ar: "مفارش سرير مطوية من القطن الأبيض مع كيسي مخدة",
      },
    },
    leadTimeWeeks: 2,
    delivery: "parcel",
    care: WASH_CARE,
    tags: ["White", "Cotton"],
    variants: sizes(
      [cm("160 × 200"), dims(240, 220, 2), 3_400],
      [cm("180 × 200"), dims(260, 240, 2), 3_900],
    ),
  },
  {
    handle: "damietta-cushion",
    name: { en: "Damietta cushion", ar: "وسادة دمياط" },
    material: { en: "Washed linen with a feather inner", ar: "كتان مغسول بحشوة من الريش" },
    description: {
      en: "A soft square cushion with a fringed edge.",
      ar: "وسادة مربعة ناعمة بحافة ذات شراشيب.",
    },
    category: "cushions",
    photo: {
      file: "p-damietta-cushion.jpg",
      alt: {
        en: "A square tan linen cushion with a fringed edge",
        ar: "وسادة مربعة من الكتان بلون الجمل بحافة ذات شراشيب",
      },
    },
    leadTimeWeeks: 1,
    delivery: "parcel",
    care: WASH_CARE,
    tags: ["Brown", "Linen"],
    variants: only(cm("50 × 50"), dims(50, 50, 15), 950, 8),
  },
  {
    handle: "akhmim-throw",
    name: { en: "Akhmim throw", ar: "شال أخميم" },
    material: { en: "Hand-woven cotton", ar: "قطن منسوج يدويًا" },
    description: { en: "A light throw with fine woven lines.", ar: "شال خفيف بخطوط منسوجة دقيقة." },
    category: "throws",
    photo: {
      file: "p-akhmim-throw.jpg",
      alt: {
        en: "An off-white throw with fine dark lines",
        ar: "شال بلون أبيض مطفي بخطوط داكنة رفيعة",
      },
    },
    leadTimeWeeks: 2,
    delivery: "parcel",
    care: WASH_CARE,
    tags: ["Cream", "Cotton"],
    variants: only(cm("180 × 130"), dims(180, 130, 1), 2_200),
  },
  {
    handle: "rosetta-glasses",
    name: { en: "Rosetta glasses", ar: "أكواب رشيد" },
    material: { en: "Ribbed blush glass", ar: "زجاج وردي مضلع" },
    description: { en: "Everyday tumblers, 300 ml.", ar: "أكواب للاستعمال اليومي، 300 مل." },
    category: "glassware",
    photo: {
      file: "p-rosetta-glasses.jpg",
      alt: {
        en: "Four tall ribbed glasses in blush pink",
        ar: "أربعة أكواب طويلة مضلعة من الزجاج الوردي",
      },
    },
    leadTimeWeeks: 1,
    delivery: "parcel",
    care: { en: "Dishwasher safe.", ar: "تتحمل غسالة الأطباق." },
    tags: ["Glass"],
    variants: only(set(6), dims(8, 8, 11), 1_200, 20),
  },
  {
    handle: "nubia-dinner-plates",
    name: { en: "Nubia dinner plates", ar: "أطباق النوبة" },
    material: { en: "Glazed stoneware", ar: "فخار مزجج" },
    description: { en: "Plain cream plates, 27 cm across.", ar: "أطباق كريمية بسيطة بقطر 27 سم." },
    category: "dinnerware",
    photo: {
      file: "p-nubia-dinner-plates.jpg",
      alt: { en: "A cream stoneware plate", ar: "طبق كريمي من الفخار" },
    },
    leadTimeWeeks: 2,
    delivery: "parcel",
    care: STONEWARE_CARE,
    tags: ["Cream", "Ceramic"],
    variants: only(set(4), dims(27, 27, 3), 2_400, 12),
  },
  {
    handle: "fustat-serving-bowls",
    name: { en: "Fustat serving bowls", ar: "سلطانيات الفسطاط" },
    material: { en: "Glazed stoneware, dark and sand", ar: "فخار مزجج، داكن وبلون الرمل" },
    description: {
      en: "Deep bowls, each glazed by hand.",
      ar: "سلطانيات عميقة، كل واحدة مزججة يدويًا.",
    },
    category: "serveware",
    photo: {
      file: "p-fustat-serving-bowls.jpg",
      alt: {
        en: "Two dark stoneware bowls with a sand-coloured glaze",
        ar: "سلطانيتان داكنتان من الفخار بطلاء بلون الرمل",
      },
    },
    leadTimeWeeks: 2,
    delivery: "parcel",
    care: STONEWARE_CARE,
    tags: ["Brown", "Ceramic"],
    variants: only(set(3), dims(24, 24, 7), 1_800),
  },
  {
    handle: "agami-table-lamp",
    name: { en: "Agami table lamp", ar: "أباجورة العجمي" },
    material: { en: "Ribbed opal glass", ar: "زجاج أوبال مضلع" },
    description: {
      en: "A soft glow from three stacked glass shades.",
      ar: "إضاءة هادئة من ثلاث طبقات من الزجاج.",
    },
    category: "lighting",
    photo: {
      file: "p-agami-table-lamp.jpg",
      alt: { en: "A white ribbed glass table lamp", ar: "أباجورة من الزجاج الأبيض المضلع" },
    },
    leadTimeWeeks: 2,
    delivery: "parcel",
    care: {
      en: "Dust with a dry cloth; unplug before cleaning.",
      ar: "امسح الغبار بقطعة قماش جافة، وافصل الكهرباء قبل التنظيف.",
    },
    tags: ["White", "Glass"],
    variants: only(ONE_SIZE, dims(30, 30, 42), 4_200, 3),
  },
  {
    handle: "manial-mirror",
    name: { en: "Manial mirror", ar: "مرآة المنيل" },
    material: { en: "A slim oak frame", ar: "إطار رفيع من البلوط" },
    description: {
      en: "A round mirror in a slim wooden frame.",
      ar: "مرآة مستديرة في إطار خشبي رفيع.",
    },
    category: "mirrors",
    photo: {
      file: "p-manial-mirror.jpg",
      alt: { en: "A round mirror in a slim oak frame", ar: "مرآة مستديرة في إطار رفيع من البلوط" },
    },
    leadTimeWeeks: 3,
    delivery: "team",
    care: {
      en: "Clean the glass with a dry cloth; no sprays on the frame.",
      ar: "نظّف الزجاج بقطعة قماش جافة، ولا ترش أي منظف على الإطار.",
    },
    tags: ["Brown", "Oak", "Glass"],
    variants: only(ONE_SIZE, dims(60, 5, 90), 6_500),
  },
  {
    handle: "qena-vases",
    name: { en: "Qena vases", ar: "فازات قنا" },
    material: { en: "Hand-shaped clay", ar: "طين مشكّل يدويًا" },
    description: { en: "A folded vase, shaped by hand.", ar: "فازة بثنيات مشكّلة يدويًا." },
    category: "vases-objects",
    photo: {
      file: "p-qena-vases.jpg",
      alt: {
        en: "A dark speckled vase with a folded edge",
        ar: "فازة داكنة منقطة بحافة ذات ثنيات",
      },
    },
    leadTimeWeeks: 2,
    delivery: "parcel",
    care: {
      en: "For dried flowers only; wipe with a dry cloth.",
      ar: "للزهور المجففة فقط، وتُمسح بقطعة قماش جافة.",
    },
    tags: ["Brown", "Ceramic"],
    variants: only(set(3), dims(20, 20, 30), 2_600),
  },
  {
    // D16: the swatches the product pages with fabrics link to; the handle must stay as it is.
    handle: "fabric-swatches",
    name: { en: "Fabric swatches", ar: "عينات الأقمشة" },
    material: { en: "A 10 × 10 cm piece of the fabric", ar: "قطعة 10 × 10 سم من القماش" },
    description: {
      en: "See and feel a fabric at home before you order.",
      ar: "شاهد القماش والمسه في البيت قبل أن تطلب.",
    },
    category: null,
    photo: {
      file: "p-fabric-swatches.jpg",
      alt: {
        en: "Three fabric swatches in beige, grey and dark gold",
        ar: "ثلاث عينات أقمشة بالبيج والرمادي والذهبي الداكن",
      },
    },
    leadTimeWeeks: 1,
    delivery: "parcel",
    care: { en: "Keep for reference.", ar: "احتفظ بها للرجوع إليها." },
    tags: [],
    variants: inFabrics([null, dims(10, 10, 1), SOFA_PRICES(150, 150, 150)]).map((v) => ({
      ...v,
      stock: 50,
    })),
  },
];

/** The sale (research R8): a price list of type sale, prices worked out as "% off" (D13). */
export const PLACEHOLDER_SALE = {
  title: "Winter sale",
  description: "Placeholder sale of the test catalogue",
  percentOff: 15,
  handles: ["zamalek-sofa", "nubia-dinner-plates", "akhmim-throw"],
} as const;

/**
 * The collections (D12), each with a photo for its page and its place on the homepage in
 * `home_section`: "Picked for you", and two large photos (Adel's pick of 17 Dec 2026).
 */
export const PLACEHOLDER_COLLECTIONS = [
  {
    handle: "picked-for-you",
    title: { en: "Picked for you", ar: "اخترنا لك" },
    metadata: { home_section: "picked_for_you", rank: 0 },
    photo: {
      file: "r-picked.jpg",
      alt: {
        en: "A light oak armchair with a cream seat and cushion",
        ar: "فوتيه من البلوط الفاتح بمقعد ووسادة كريمية",
      },
    },
    handles: ["nile-sofa", "aswan-armchair", "maadi-bed", "menya-dining-chair"],
  },
  {
    handle: "the-outdoor-edit",
    title: { en: "The Outdoor Edit", ar: "تشكيلة الهواء الطلق" },
    metadata: { home_section: "large_photo", rank: 1 },
    photo: {
      file: "co-outdoor.jpg",
      alt: {
        en: "A grey outdoor sofa in the shade of tall wooden slats",
        ar: "كنبة خارجية رمادية في ظل ألواح خشبية طويلة",
      },
    },
    handles: ["sahel-outdoor-sofa", "gouna-outdoor-chair"],
  },
  {
    handle: "quiet-linen",
    title: { en: "Quiet Linen", ar: "هدوء الكتان" },
    metadata: { home_section: "large_photo", rank: 2 },
    photo: {
      file: "co-linen.jpg",
      alt: {
        en: "A beige linen sofa by a window, with a small wooden side table",
        ar: "كنبة من الكتان البيج بجوار نافذة، مع طاولة جانبية خشبية صغيرة",
      },
    },
    handles: ["siwa-sofa", "mahalla-bed-linen", "damietta-cushion", "akhmim-throw"],
  },
] as const;
