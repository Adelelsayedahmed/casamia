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
  /** The Casamia details (D7). */
  leadTimeWeeks: number;
  delivery: "team" | "parcel";
  care: Text;
  tags: readonly TagName[];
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

/** About 30 pieces across every room and group (research R16). */
export const PLACEHOLDER_PRODUCTS: readonly PlaceholderProduct[] = [
  {
    handle: "nile-sofa",
    name: { en: "Nile sofa", ar: "كنبة النيل" },
    material: {
      en: "Velvet, linen or bouclé on a solid oak frame",
      ar: "قطيفة أو كتان أو بوكليه على هيكل من البلوط الصلب",
    },
    description: {
      en: "A deep three-seat sofa with feather-wrapped cushions.",
      ar: "كنبة عميقة بثلاثة مقاعد ووسائد ملفوفة بالريش.",
    },
    category: "living",
    photo: {
      file: "p-nile-sofa.jpg",
      alt: {
        en: "A sage green sofa with cushions in a living room with a wood slat wall",
        ar: "كنبة خضراء فاتحة بوسائد في غرفة معيشة بجدار من شرائح الخشب",
      },
    },
    leadTimeWeeks: 6,
    delivery: "team",
    care: SOFA_CARE,
    tags: ["Green", "Velvet", "Linen", "Bouclé", "Oak"],
    variants: inFabrics(
      [cm("220"), dims(220, 95, 80), SOFA_PRICES(75_000, 68_000, 72_000)],
      [cm("260"), dims(260, 95, 80), SOFA_PRICES(87_500, 80_000, 84_000)],
    ),
  },
  {
    handle: "zamalek-sofa",
    name: { en: "Zamalek sofa", ar: "كنبة الزمالك" },
    material: {
      en: "Velvet, linen or bouclé on a beech frame",
      ar: "قطيفة أو كتان أو بوكليه على هيكل من خشب الزان",
    },
    description: {
      en: "A low, generous sofa with a loose back and rounded arms.",
      ar: "كنبة منخفضة ورحبة بظهر منفصل ومساند مستديرة.",
    },
    category: "living",
    photo: {
      file: "p-zamalek-sofa.jpg",
      alt: {
        en: "A cream sofa with checked cushions and a book",
        ar: "كنبة كريمية بوسائد مربعات وكتاب",
      },
    },
    leadTimeWeeks: 5,
    delivery: "team",
    care: SOFA_CARE,
    tags: ["Cream", "Velvet", "Linen", "Bouclé"],
    variants: inFabrics(
      [cm("200"), dims(200, 90, 78), SOFA_PRICES(58_000, 52_000, 56_000)],
      [cm("240"), dims(240, 90, 78), SOFA_PRICES(67_000, 61_000, 65_000)],
    ),
  },
  {
    handle: "siwa-sofa",
    name: { en: "Siwa loveseat", ar: "كنبة سيوة" },
    material: {
      en: "Velvet, linen or bouclé on a beech frame",
      ar: "قطيفة أو كتان أو بوكليه على هيكل من خشب الزان",
    },
    description: {
      en: "A compact two-seat sofa for smaller rooms.",
      ar: "كنبة صغيرة بمقعدين للغرف الأصغر.",
    },
    category: "living",
    photo: {
      file: "p-siwa-sofa.jpg",
      alt: {
        en: "A white loveseat with a green cushion beside a small table",
        ar: "كنبة صغيرة بيضاء بوسادة خضراء بجوار ترابيزة صغيرة",
      },
    },
    leadTimeWeeks: 5,
    delivery: "team",
    care: SOFA_CARE,
    tags: ["White", "Velvet", "Linen", "Bouclé"],
    variants: inFabrics(
      [cm("160"), dims(160, 85, 76), SOFA_PRICES(44_000, 40_000, 42_000)],
      [cm("190"), dims(190, 85, 76), SOFA_PRICES(50_000, 46_000, 48_000)],
    ),
  },
  {
    handle: "aswan-armchair",
    name: { en: "Aswan armchair", ar: "فوتيه أسوان" },
    material: { en: "Solid oak and cream linen", ar: "بلوط صلب وكتان كريمي" },
    description: {
      en: "A light armchair with a woven seat and a loose cushion.",
      ar: "فوتيه خفيف بمقعد منسوج ووسادة منفصلة.",
    },
    category: "living",
    photo: {
      file: "p-aswan-armchair.jpg",
      alt: {
        en: "A light oak armchair with a cream seat and cushion",
        ar: "فوتيه من البلوط الفاتح بمقعد ووسادة كريمية",
      },
    },
    leadTimeWeeks: 4,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Cream", "Oak", "Linen"],
    variants: only(ONE_SIZE, dims(78, 80, 76), 24_500, 2),
  },
  {
    handle: "garden-city-armchair",
    name: { en: "Garden City armchair", ar: "فوتيه جاردن سيتي" },
    material: {
      en: "Velvet, linen or bouclé over a rounded shell",
      ar: "قطيفة أو كتان أو بوكليه على هيكل مستدير",
    },
    description: {
      en: "A rounded armchair that wraps around you.",
      ar: "فوتيه مستدير يحتضن الجالس.",
    },
    category: "living",
    photo: {
      file: "p-garden-city-armchair.jpg",
      alt: {
        en: "A rounded cream armchair with a rust cushion by a window",
        ar: "فوتيه كريمي مستدير بوسادة طوبية بجوار نافذة",
      },
    },
    leadTimeWeeks: 5,
    delivery: "team",
    care: SOFA_CARE,
    tags: ["Cream", "Terracotta", "Velvet", "Linen", "Bouclé"],
    variants: inFabrics([ONE_SIZE, dims(85, 88, 74), SOFA_PRICES(32_000, 28_000, 30_000)]),
  },
  {
    handle: "dokki-coffee-table",
    name: { en: "Dokki coffee table", ar: "ترابيزة قهوة الدقي" },
    material: { en: "Live-edge walnut on steel legs", ar: "جوز بحافة طبيعية على أرجل من الصلب" },
    description: {
      en: "Each top keeps the natural edge of its board.",
      ar: "يحتفظ كل سطح بالحافة الطبيعية للوح الخشب.",
    },
    category: "living",
    photo: {
      file: "p-dokki-coffee-table.jpg",
      alt: {
        en: "A live-edge wood coffee table on hairpin legs in front of a grey sofa",
        ar: "ترابيزة قهوة من الخشب بحافة طبيعية على أرجل معدنية رفيعة أمام كنبة رمادية",
      },
    },
    leadTimeWeeks: 4,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Brown", "Walnut", "Metal"],
    variants: only(ONE_SIZE, dims(120, 60, 42), 18_500),
  },
  {
    handle: "luxor-coffee-table",
    name: { en: "Luxor coffee table", ar: "ترابيزة قهوة الأقصر" },
    material: { en: "Glass, oak and black steel", ar: "زجاج وبلوط وصلب أسود" },
    description: {
      en: "A glass top over a shallow oak drawer.",
      ar: "سطح زجاجي فوق درج بلوط قليل العمق.",
    },
    category: "living",
    photo: {
      file: "p-luxor-coffee-table.jpg",
      alt: {
        en: "A glass-topped coffee table with a wooden drawer and black frame",
        ar: "ترابيزة قهوة بسطح زجاجي ودرج خشبي وإطار أسود",
      },
    },
    leadTimeWeeks: 4,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Black", "Glass", "Oak", "Metal"],
    variants: only(ONE_SIZE, dims(110, 55, 40), 14_900),
  },
  {
    handle: "fayoum-bookcase",
    name: { en: "Fayoum bookcase", ar: "مكتبة الفيوم" },
    material: { en: "Solid oak", ar: "بلوط صلب" },
    description: {
      en: "Open shelves from floor to ceiling, built to the wall.",
      ar: "رفوف مفتوحة من الأرض إلى السقف، مصنوعة على مقاس الحائط.",
    },
    category: "bookcases",
    photo: {
      file: "p-fayoum-bookcase.jpg",
      alt: {
        en: "A wall of oak shelves full of books in a bright room",
        ar: "حائط من رفوف البلوط مليء بالكتب في غرفة مضيئة",
      },
    },
    leadTimeWeeks: 6,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Brown", "Oak"],
    variants: sizes(
      [cm("120"), dims(120, 35, 220), 26_000],
      [cm("180"), dims(180, 35, 220), 34_000],
    ),
  },
  {
    handle: "maadi-bed",
    name: { en: "Maadi bed", ar: "سرير المعادي" },
    material: { en: "Upholstered in white linen", ar: "مكسو بكتان أبيض" },
    description: {
      en: "A soft upholstered bed with a tall padded headboard.",
      ar: "سرير مكسو ناعم بظهر مبطن عالٍ.",
    },
    category: "bedroom",
    photo: {
      file: "p-maadi-bed.jpg",
      alt: {
        en: "A white upholstered bed with white linen between two lamps",
        ar: "سرير مكسو باللون الأبيض بمفارش بيضاء بين أباجورتين",
      },
    },
    leadTimeWeeks: 6,
    delivery: "team",
    care: SOFA_CARE,
    tags: ["White", "Linen"],
    variants: sizes(
      [cm("160 × 200"), dims(210, 170, 110), 46_000],
      [cm("180 × 200"), dims(210, 190, 110), 52_000],
    ),
  },
  {
    handle: "dahab-bed",
    name: { en: "Dahab bed", ar: "سرير دهب" },
    material: { en: "Walnut with a cane headboard", ar: "جوز بظهر من الخيزران" },
    description: {
      en: "A wooden bed with a woven cane headboard.",
      ar: "سرير خشبي بظهر من الخيزران المنسوج.",
    },
    category: "bedroom",
    photo: {
      file: "p-dahab-bed.jpg",
      alt: {
        en: "A wooden bed with a cane headboard and patterned cushions",
        ar: "سرير خشبي بظهر من الخيزران ووسائد منقوشة",
      },
    },
    leadTimeWeeks: 8,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Brown", "Walnut", "Cane"],
    variants: sizes(
      [cm("160 × 200"), dims(208, 168, 120), 49_000],
      [cm("180 × 200"), dims(208, 188, 120), 55_000],
    ),
  },
  {
    handle: "edfu-nightstand",
    name: { en: "Edfu nightstand", ar: "كومودينو إدفو" },
    material: { en: "Walnut and cane", ar: "جوز وخيزران" },
    description: {
      en: "Two cane-fronted drawers on a slim walnut frame.",
      ar: "درجان بواجهة من الخيزران على هيكل رفيع من الجوز.",
    },
    category: "bedroom",
    photo: {
      file: "p-edfu-nightstand.jpg",
      alt: {
        en: "A dark wood nightstand with cane drawers, a lamp and a plant",
        ar: "كومودينو من الخشب الداكن بأدراج من الخيزران وأباجورة ونبتة",
      },
    },
    leadTimeWeeks: 4,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Brown", "Walnut", "Cane"],
    variants: only(ONE_SIZE, dims(50, 40, 55), 9_500, 1),
  },
  {
    handle: "heliopolis-dining-table",
    name: { en: "Heliopolis dining table", ar: "ترابيزة سفرة مصر الجديدة" },
    material: { en: "Solid oak", ar: "بلوط صلب" },
    description: {
      en: "A plain oak table for six or eight.",
      ar: "ترابيزة بسيطة من البلوط لستة أو ثمانية أفراد.",
    },
    category: "dining",
    photo: {
      file: "p-heliopolis-dining-table.jpg",
      alt: {
        en: "An oak dining table with black chairs in a white room",
        ar: "ترابيزة سفرة من البلوط بكراسي سوداء في غرفة بيضاء",
      },
    },
    leadTimeWeeks: 6,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Brown", "Oak"],
    variants: sizes(
      [cm("180"), dims(180, 90, 75), 38_000],
      [cm("220"), dims(220, 100, 75), 46_000],
    ),
  },
  {
    handle: "sinai-dining-table",
    name: { en: "Sinai dining table", ar: "ترابيزة سفرة سيناء" },
    material: { en: "Solid walnut", ar: "جوز صلب" },
    description: { en: "A round table for four.", ar: "ترابيزة مستديرة لأربعة أفراد." },
    category: "dining",
    photo: {
      file: "p-sinai-dining-table.jpg",
      alt: {
        en: "A round walnut table with a glass vase in warm light",
        ar: "ترابيزة مستديرة من الجوز عليها فازة زجاجية في ضوء دافئ",
      },
    },
    leadTimeWeeks: 6,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Brown", "Walnut"],
    variants: only(ONE_SIZE, dims(120, 120, 75), 29_500),
  },
  {
    handle: "menya-dining-chair",
    name: { en: "Menya dining chair", ar: "كرسي سفرة المنيا" },
    material: {
      en: "Velvet, linen or bouclé on oak legs",
      ar: "قطيفة أو كتان أو بوكليه على أرجل من البلوط",
    },
    description: {
      en: "An upholstered dining chair with a curved back.",
      ar: "كرسي سفرة مكسو بظهر منحنٍ.",
    },
    category: "dining",
    photo: {
      file: "p-menya-dining-chair.jpg",
      alt: {
        en: "A grey upholstered dining chair on light oak legs",
        ar: "كرسي سفرة مكسو باللون الرمادي على أرجل من البلوط الفاتح",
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
    material: { en: "Solid walnut", ar: "جوز صلب" },
    description: {
      en: "A spindle-back chair with a shaped seat.",
      ar: "كرسي بظهر من العيدان ومقعد مشكّل.",
    },
    category: "dining",
    photo: {
      file: "p-delta-dining-chair.jpg",
      alt: {
        en: "A walnut spindle-back chair at a round table with a mug",
        ar: "كرسي من الجوز بظهر من العيدان أمام ترابيزة مستديرة عليها كوب",
      },
    },
    leadTimeWeeks: 4,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Brown", "Walnut"],
    variants: only(ONE_SIZE, dims(48, 52, 84), 6_500, 4),
  },
  {
    handle: "karnak-sideboard",
    name: { en: "Karnak sideboard", ar: "بوفيه الكرنك" },
    material: { en: "Walnut veneer and solid walnut", ar: "قشرة جوز وجوز صلب" },
    description: {
      en: "A low sideboard with three drawers and two doors.",
      ar: "بوفيه منخفض بثلاثة أدراج وبابين.",
    },
    category: "dining",
    photo: {
      file: "p-karnak-sideboard.jpg",
      alt: {
        en: "A low walnut sideboard with a framed print and a palm",
        ar: "بوفيه منخفض من الجوز عليه لوحة مؤطرة وبجانبه نخلة",
      },
    },
    leadTimeWeeks: 7,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Brown", "Walnut"],
    variants: only(ONE_SIZE, dims(180, 45, 75), 36_000),
  },
  {
    handle: "alexandria-console",
    name: { en: "Alexandria console", ar: "كونسول إسكندرية" },
    material: { en: "Solid oak", ar: "بلوط صلب" },
    description: {
      en: "A slim console with a lower shelf for the entrance.",
      ar: "كونسول رفيع برف سفلي للمدخل.",
    },
    category: "entrance",
    photo: {
      file: "p-alexandria-console.jpg",
      alt: {
        en: "A light oak console with books, a plant and small vases",
        ar: "كونسول من البلوط الفاتح عليه كتب ونبتة وفازات صغيرة",
      },
    },
    leadTimeWeeks: 4,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Oak"],
    variants: only(ONE_SIZE, dims(120, 35, 80), 18_000),
  },
  {
    handle: "port-said-shoe-cabinet",
    name: { en: "Port Said shoe cabinet", ar: "جزامة بورسعيد" },
    material: { en: "Teak with black steel handles", ar: "تيك بمقابض من الصلب الأسود" },
    description: {
      en: "Slatted doors let the shoes breathe.",
      ar: "أبواب بشرائح تسمح بتهوية الأحذية.",
    },
    category: "shoe-cabinets",
    photo: {
      file: "p-port-said-shoe-cabinet.jpg",
      alt: {
        en: "A slatted wooden shoe cabinet with black handles",
        ar: "جزامة خشبية بشرائح ومقابض سوداء",
      },
    },
    leadTimeWeeks: 5,
    delivery: "team",
    care: WOOD_CARE,
    tags: ["Brown", "Black", "Teak"],
    variants: sizes(
      [cm("100"), dims(100, 38, 100), 14_500],
      [cm("140"), dims(140, 38, 100), 18_500],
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
        en: "A teak outdoor sofa with white cushions among tropical plants",
        ar: "كنبة خارجية من خشب التيك بوسائد بيضاء بين نباتات استوائية",
      },
    },
    leadTimeWeeks: 6,
    delivery: "team",
    care: {
      en: "Oil the teak twice a year; bring the cushions in when it rains.",
      ar: "ادهن التيك بالزيت مرتين في السنة، وأدخل الوسائد عند المطر.",
    },
    tags: ["White", "Teak"],
    variants: only(ONE_SIZE, dims(190, 80, 72), 48_000),
  },
  {
    handle: "gouna-outdoor-chair",
    name: { en: "Gouna outdoor chair", ar: "كرسي الجونة الخارجي" },
    material: { en: "Woven cord on a steel frame", ar: "حبال منسوجة على هيكل من الصلب" },
    description: {
      en: "A light chair that stays outside all year.",
      ar: "كرسي خفيف يبقى في الخارج طوال العام.",
    },
    category: "outdoor",
    photo: {
      file: "p-gouna-outdoor-chair.jpg",
      alt: {
        en: "Woven outdoor chairs around a glass table on a sunny terrace",
        ar: "كراسي خارجية مجدولة حول ترابيزة زجاجية في تراس مشمس",
      },
    },
    leadTimeWeeks: 3,
    delivery: "team",
    care: {
      en: "Rinse with water and let it dry in the sun.",
      ar: "اشطفه بالماء واتركه يجف في الشمس.",
    },
    tags: ["Brown", "Metal"],
    variants: only(ONE_SIZE, dims(58, 62, 85), 9_000, 6),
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
        en: "Close-up of a quilted white mattress top",
        ar: "صورة قريبة لسطح مرتبة أبيض مبطن",
      },
    },
    leadTimeWeeks: 2,
    delivery: "team",
    care: MATTRESS_CARE,
    tags: ["White", "Cotton"],
    // The four standard sizes of contracts/pricing.md (width × length).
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
    material: {
      en: "Pocket springs with a pillow top",
      ar: "سوست منفصلة بطبقة علوية مبطنة",
    },
    description: {
      en: "A softer mattress with an extra padded layer.",
      ar: "مرتبة أنعم بطبقة مبطنة إضافية.",
    },
    category: "mattresses",
    photo: {
      file: "p-marsa-mattress.jpg",
      alt: {
        en: "Close-up of a pillow-top mattress in white fabric",
        ar: "صورة قريبة لمرتبة بطبقة علوية مبطنة من قماش أبيض",
      },
    },
    leadTimeWeeks: 2,
    delivery: "team",
    care: MATTRESS_CARE,
    tags: ["White", "Cotton"],
    variants: sizes(
      [cm("160 × 200"), dims(200, 160, 32), 26_000],
      [cm("180 × 200"), dims(200, 180, 32), 31_000],
    ),
  },
  {
    handle: "nubia-dinner-plates",
    name: { en: "Nubia dinner plates", ar: "أطباق النوبة" },
    material: { en: "Glazed stoneware", ar: "فخار مزجج" },
    description: { en: "Plain cream plates, 27 cm across.", ar: "أطباق كريمية بسيطة بقطر 27 سم." },
    category: "dinnerware",
    photo: {
      file: "p-nubia-dinner-plates.jpg",
      alt: {
        en: "A stack of cream stoneware plates with a tangerine",
        ar: "مجموعة أطباق كريمية من الفخار عليها يوسفية",
      },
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
    material: { en: "Speckled stoneware", ar: "فخار منقط" },
    description: {
      en: "Wide, shallow bowls for sharing.",
      ar: "سلطانيات واسعة وقليلة العمق للمشاركة.",
    },
    category: "serveware",
    photo: {
      file: "p-fustat-serving-bowls.jpg",
      alt: {
        en: "Speckled white stoneware bowls on a white table",
        ar: "سلطانيات بيضاء منقطة من الفخار على ترابيزة بيضاء",
      },
    },
    leadTimeWeeks: 2,
    delivery: "parcel",
    care: STONEWARE_CARE,
    tags: ["White", "Ceramic"],
    variants: only(set(3), dims(24, 24, 7), 1_800),
  },
  {
    handle: "rosetta-glasses",
    name: { en: "Rosetta glasses", ar: "أكواب رشيد" },
    material: { en: "Ribbed clear glass", ar: "زجاج شفاف مضلع" },
    description: { en: "Everyday tumblers, 300 ml.", ar: "أكواب للاستعمال اليومي، 300 مل." },
    category: "glassware",
    photo: {
      file: "p-rosetta-glasses.jpg",
      alt: {
        en: "Ribbed clear glasses casting light on a table",
        ar: "أكواب زجاجية شفافة مضلعة تلقي ضوءًا على ترابيزة",
      },
    },
    leadTimeWeeks: 1,
    delivery: "parcel",
    care: { en: "Dishwasher safe.", ar: "تتحمل غسالة الأطباق." },
    tags: ["Glass"],
    variants: only(set(6), dims(8, 8, 11), 1_200, 20),
  },
  {
    handle: "damietta-cushion",
    name: { en: "Damietta cushion", ar: "وسادة دمياط" },
    material: { en: "Washed linen with a feather inner", ar: "كتان مغسول بحشوة من الريش" },
    description: { en: "A soft square cushion.", ar: "وسادة مربعة ناعمة." },
    category: "cushions",
    photo: {
      file: "p-damietta-cushion.jpg",
      alt: {
        en: "A cream and a rust linen cushion on a stool",
        ar: "وسادة كريمية وأخرى طوبية من الكتان على مقعد صغير",
      },
    },
    leadTimeWeeks: 1,
    delivery: "parcel",
    care: WASH_CARE,
    tags: ["Cream", "Terracotta", "Linen"],
    variants: only(cm("50 × 50"), dims(50, 50, 15), 950, 8),
  },
  {
    handle: "akhmim-throw",
    name: { en: "Akhmim throw", ar: "شال أخميم" },
    material: { en: "Hand-woven cotton", ar: "قطن منسوج يدويًا" },
    description: { en: "A heavy knitted throw.", ar: "شال محبوك ثقيل." },
    category: "throws",
    photo: {
      file: "p-akhmim-throw.jpg",
      alt: {
        en: "A stack of knitted throws in cream, teal and grey",
        ar: "مجموعة شالات محبوكة بألوان الكريمي والأزرق المخضر والرمادي",
      },
    },
    leadTimeWeeks: 2,
    delivery: "parcel",
    care: WASH_CARE,
    tags: ["Cream", "Blue", "Grey", "Cotton"],
    variants: only(cm("180 × 130"), dims(180, 130, 1), 2_200),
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
        en: "A low wooden bed made with white cotton linen and cushions",
        ar: "سرير خشبي منخفض بمفارش قطنية بيضاء ووسائد",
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
    handle: "manial-mirror",
    name: { en: "Manial mirror", ar: "مرآة المنيل" },
    material: { en: "Cast metal frame, gold finish", ar: "إطار معدني مصبوب بلون ذهبي" },
    description: { en: "An oval mirror in an ornate frame.", ar: "مرآة بيضاوية في إطار مزخرف." },
    category: "mirrors",
    photo: {
      file: "p-manial-mirror.jpg",
      alt: {
        en: "An oval mirror in an ornate gold frame on a white wall",
        ar: "مرآة بيضاوية في إطار ذهبي مزخرف على حائط أبيض",
      },
    },
    leadTimeWeeks: 3,
    delivery: "team",
    care: {
      en: "Clean the glass with a dry cloth; no sprays on the frame.",
      ar: "نظّف الزجاج بقطعة قماش جافة، ولا ترش أي منظف على الإطار.",
    },
    tags: ["Gold", "Metal", "Glass"],
    variants: only(ONE_SIZE, dims(60, 5, 90), 6_500),
  },
  {
    handle: "agami-table-lamp",
    name: { en: "Agami table lamp", ar: "أباجورة العجمي" },
    material: { en: "Opal glass and brass", ar: "زجاج أوبال ونحاس" },
    description: {
      en: "A soft glow from a fluted glass shade.",
      ar: "إضاءة هادئة من غطاء زجاجي مضلع.",
    },
    category: "lighting",
    photo: {
      file: "p-agami-table-lamp.jpg",
      alt: {
        en: "A table lamp with a white glass shade and brass stand",
        ar: "أباجورة بغطاء من الزجاج الأبيض وقاعدة نحاسية",
      },
    },
    leadTimeWeeks: 2,
    delivery: "parcel",
    care: {
      en: "Dust with a dry cloth; unplug before cleaning.",
      ar: "امسح الغبار بقطعة قماش جافة، وافصل الكهرباء قبل التنظيف.",
    },
    tags: ["White", "Glass", "Metal"],
    variants: only(ONE_SIZE, dims(30, 30, 42), 4_200, 3),
  },
  {
    handle: "qena-vases",
    name: { en: "Qena vases", ar: "فازات قنا" },
    material: { en: "Hand-shaped clay", ar: "طين مشكّل يدويًا" },
    description: { en: "Three vases in different heights.", ar: "ثلاث فازات بارتفاعات مختلفة." },
    category: "vases-objects",
    photo: {
      file: "p-qena-vases.jpg",
      alt: {
        en: "Three cream clay vases on a stone plinth",
        ar: "ثلاث فازات كريمية من الطين على قاعدة حجرية",
      },
    },
    leadTimeWeeks: 2,
    delivery: "parcel",
    care: {
      en: "For dried flowers only; wipe with a dry cloth.",
      ar: "للزهور المجففة فقط، وتُمسح بقطعة قماش جافة.",
    },
    tags: ["Cream", "Ceramic"],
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
        en: "Fabric swatches and sketches on a table with a glass vase",
        ar: "عينات أقمشة ورسومات على ترابيزة بجانب فازة زجاجية",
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
 * A collection (D12): "Picked for you", marked for the homepage section by `home_section`, with a
 * photo for its page's band. The homepage reads it from feature 002's "Picked for you" task on.
 */
export const PLACEHOLDER_COLLECTION = {
  handle: "picked-for-you",
  title: { en: "Picked for you", ar: "اخترنا لك" },
  metadata: { home_section: "picked_for_you", rank: 0 },
  photo: {
    file: "p-aswan-armchair.jpg",
    alt: {
      en: "A light oak armchair with a cream seat and cushion",
      ar: "فوتيه من البلوط الفاتح بمقعد ووسادة كريمية",
    },
  },
  handles: ["nile-sofa", "aswan-armchair", "maadi-bed", "menya-dining-chair"],
} as const;
