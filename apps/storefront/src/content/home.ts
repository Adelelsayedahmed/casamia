// The storefront's content until the admin content page (feature 005) replaces this file
// (contracts/content-source.md). Which items are admin-editable: docs/content-model.md.
// Arabic drafts are for Adel's review. Photos are placeholders (design/PHOTO-SOURCES.md).
import type { CategoryContent, CategoryText, HomeContent, SiteContent } from "./schema";
import type { HomeSection } from "./sections";

export const siteContent: SiteContent = {
  topBar: {
    saleLine: { en: "The Winter Sale: up to 20% off", ar: "تخفيضات الشتاء: خصم حتى 20%" },
    lines: [
      { en: "Delivered and installed anywhere in Egypt", ar: "توصيل وتركيب في أي مكان في مصر" },
      { en: "Made to order in our own workshop", ar: "يُصنع حسب الطلب في ورشتنا" },
      { en: "Pay in installments with valU", ar: "قسّط مع valU" },
      { en: "No payment until we review your order", ar: "لا دفع قبل أن نراجع طلبك" },
    ],
  },
  headerLinks: [
    { label: { en: "Made to measure", ar: "حسب المقاس" }, href: "/made-to-measure" },
    { label: { en: "Showroom", ar: "المعرض" }, href: "/showroom" },
    { label: { en: "Sale", ar: "التخفيضات" }, href: "/sale" },
  ],
  helpLinks: [
    { label: { en: "Delivery", ar: "التوصيل" }, href: "/help/delivery" },
    { label: { en: "Payment & deposits", ar: "الدفع والعربون" }, href: "/help/payment" },
    {
      label: { en: "Made-to-measure orders", ar: "طلبات المقاسات الخاصة" },
      href: "/help/made-to-measure",
    },
    { label: { en: "Care", ar: "العناية" }, href: "/help/care" },
  ],
  footerShopLinks: [
    { label: { en: "Made to measure", ar: "حسب المقاس" }, href: "/made-to-measure" },
    { label: { en: "Sale", ar: "التخفيضات" }, href: "/sale" },
  ],
  // Casamia's own number and account are entered before launch; empty hides them (FR-025).
  contact: { whatsapp: "", instagram: "" },
  newsletterLine: {
    en: "New pieces and fabrics, once a month.",
    ar: "قطع وأقمشة جديدة، مرة كل شهر.",
  },
  paymentBadges: ["visa", "mastercard", "meeza", "applepay", "valu"],
};

/** The homepage (docs/homepage-design.md "Sections" and "Homepage part 1"). */
export const homeContent: HomeContent = {
  hero: {
    slides: [
      {
        image: {
          src: "/img/v5-living.jpg",
          alt: {
            en: "A pale linen sofa with cushions and a candle on a low table",
            ar: "كنبة من الكتان الفاتح عليها وسائد، وشمعة على ترابيزة منخفضة",
          },
        },
        caption: { en: "The living room, in linen and oak", ar: "غرفة المعيشة، بالكتان والبلوط" },
      },
      {
        image: {
          src: "/img/v4-hero1.jpg",
          alt: {
            en: "A bedroom in evening light, with a low upholstered bed",
            ar: "غرفة نوم في ضوء المساء، بسرير منجّد منخفض",
          },
          focus: "50% 55%",
        },
        caption: { en: "The bedroom, in evening light", ar: "غرفة النوم، في ضوء المساء" },
      },
      {
        image: {
          src: "/img/v4-hero2.jpg",
          alt: {
            en: "A wooden dining table with chairs around it",
            ar: "ترابيزة سفرة خشبية تحيط بها الكراسي",
          },
        },
        caption: { en: "The dining room, around one table", ar: "غرفة السفرة، حول ترابيزة واحدة" },
      },
      {
        image: {
          src: "/img/v4-hero-bed.jpg",
          alt: {
            en: "A made bed with linen sheets in morning light",
            ar: "سرير مرتّب بملايات من الكتان في ضوء الصباح",
          },
          focus: "50% 80%",
        },
        caption: { en: "The bedroom, in morning light", ar: "غرفة النوم، في ضوء الصباح" },
      },
    ],
    line: { en: "Made by hand,\nfor the way you live.", ar: "مصنوع يدويًا،\nلطريقة حياتك." },
  },
  sale: {
    label: { en: "The Winter Sale", ar: "تخفيضات الشتاء" },
    title: { en: "Up to 20% off\nselected pieces.", ar: "خصم حتى 20%\nعلى قطع مختارة." },
    linkText: { en: "Shop the sale", ar: "تسوّق التخفيضات" },
    href: "/sale",
    photos: [
      {
        src: "/img/sh-main.jpg",
        alt: { en: "A curved sofa under gallery lights", ar: "كنبة منحنية تحت إضاءة معرض" },
        focus: "50% 72%",
      },
      {
        src: "/img/sale-2.jpg",
        alt: {
          en: "A linen sofa with a knitted throw beside a stone vase",
          ar: "كنبة من الكتان عليها شال محبوك بجوار فازة من الحجر",
        },
        focus: "50% 55%",
      },
      {
        src: "/img/sale-3.jpg",
        alt: { en: "Bouclé upholstery, up close", ar: "تنجيد بوكليه عن قرب" },
        focus: "50% 60%",
      },
    ],
    // No end date: the banner and the top bar's sale line show until the content changes.
    endDate: null,
  },
  pickedForYou: [
    {
      name: { en: "Nile sofa", ar: "كنبة النيل" },
      material: { en: "Washed linen, oak", ar: "كتان مغسول، بلوط" },
      priceEgp: 48000,
      image: {
        src: "/img/sig-sofa.jpg",
        alt: { en: "The Nile sofa in washed linen", ar: "كنبة النيل بالكتان المغسول" },
      },
      href: "/p/nile-sofa",
    },
    {
      name: { en: "Zamalek lounge chair", ar: "كرسي الزمالك" },
      material: { en: "Bouclé", ar: "بوكليه" },
      priceEgp: 24500,
      image: {
        src: "/img/pr-armchair.jpg",
        alt: { en: "The Zamalek lounge chair in bouclé", ar: "كرسي الزمالك بقماش البوكليه" },
        focus: "85% 50%",
      },
      href: "/p/zamalek-lounge-chair",
    },
    {
      name: { en: "Maadi bed", ar: "سرير المعادي" },
      material: { en: "Upholstered, oak frame", ar: "منجّد، بإطار من البلوط" },
      priceEgp: 42000,
      image: {
        src: "/img/p-bed.jpg",
        alt: {
          en: "The Maadi bed, upholstered, with an oak frame",
          ar: "سرير المعادي، منجّد بإطار من البلوط",
        },
      },
      href: "/p/maadi-bed",
    },
    {
      name: { en: "Heliopolis chair", ar: "كرسي هليوبوليس" },
      material: { en: "Solid oak, linen seat", ar: "بلوط صلب، مقعد من الكتان" },
      priceEgp: 6800,
      image: {
        src: "/img/pr-chair.jpg",
        alt: {
          en: "The Heliopolis chair in solid oak with a linen seat",
          ar: "كرسي هليوبوليس من البلوط الصلب بمقعد من الكتان",
        },
      },
      href: "/p/heliopolis-chair",
    },
  ],
  reviews: [],
};

interface CategoryParts {
  caption?: CategoryText;
  image?: string;
  alt?: CategoryText;
  section?: HomeSection;
  children?: CategoryContent[];
}

const category = (
  handle: string,
  name: CategoryText,
  rank: number,
  { caption, image, alt, section, children = [] }: CategoryParts = {},
): CategoryContent => ({
  id: `cat_${handle}`,
  handle,
  name,
  caption: caption ?? null,
  imageUrl: image === undefined ? null : `/img/${image}.jpg`,
  imageAlt: alt ?? null,
  homeSection: section ?? null,
  rank,
  children,
});

/**
 * The 10 starting categories (data-model.md; the backend seed has the same), plus example
 * categories created in the admin, not seeded (D6): Bookcases in Living, Shoe cabinets in
 * Entrance (both shown in the homepage's Storage section), and the kinds of Tableware, Textiles
 * and Decor. Each card's homepage section: D3. Phase 5 deletes this and reads them from the backend.
 */
export const categories: CategoryContent[] = [
  category("furniture", { en: "Furniture", ar: "الأثاث" }, 0, {
    children: [
      category("living", { en: "Living", ar: "المعيشة" }, 0, {
        caption: {
          en: "Sofas, armchairs, TV units, bookcases",
          ar: "كنب، فوتيهات، وحدات تلفزيون، مكتبات",
        },
        image: "v4-living",
        alt: { en: "A living room in soft daylight", ar: "غرفة معيشة في ضوء النهار الهادئ" },
        section: "rooms",
        children: [
          category("bookcases", { en: "Bookcases", ar: "المكتبات" }, 0, {
            caption: { en: "Freestanding and built-in", ar: "قائمة بذاتها أو مدمجة" },
            image: "pk-3",
            alt: {
              en: "A walnut bookcase in a calm white room",
              ar: "مكتبة من الجوز في غرفة بيضاء هادئة",
            },
            section: "storage",
          }),
        ],
      }),
      category("bedroom", { en: "Bedroom", ar: "غرفة النوم" }, 1, {
        caption: { en: "Beds, wardrobes, side tables", ar: "سراير، دواليب، كومودينو" },
        image: "r-bedroom",
        alt: { en: "A calm bedroom with an upholstered bed", ar: "غرفة نوم هادئة بسرير منجّد" },
        section: "rooms",
      }),
      category("dining", { en: "Dining", ar: "السفرة" }, 2, {
        caption: { en: "Tables, chairs, sideboards", ar: "ترابيزات، كراسي، بوفيهات" },
        image: "r-dining",
        alt: {
          en: "A wooden dining table by tall windows",
          ar: "ترابيزة سفرة خشبية بجوار نوافذ عالية",
        },
        section: "rooms",
      }),
      category("entrance", { en: "Entrance", ar: "المدخل" }, 3, {
        caption: { en: "Shoe cabinets, consoles, benches", ar: "جزامات، كونسول، بنشات" },
        image: "c-entrance",
        alt: {
          en: "A bright entrance with a round mirror over a slim console",
          ar: "مدخل مضيء بمرآة دائرية فوق كونسول رفيع",
        },
        section: "rooms",
        children: [
          category("shoe-cabinets", { en: "Shoe cabinets", ar: "الجزامات" }, 0, {
            caption: { en: "Oak, walnut, lacquer", ar: "بلوط، جوز، لاكيه" },
            image: "st-shoe",
            alt: {
              en: "A fluted oak cabinet in a sunlit room",
              ar: "دولاب من البلوط المضلّع في غرفة مشمسة",
            },
            section: "storage",
          }),
        ],
      }),
      category("outdoor", { en: "Outdoor", ar: "الخارجي" }, 4, {
        caption: { en: "Lounge and dining", ar: "جلسات وسفرة خارجية" },
        image: "room-outdoor",
        alt: {
          en: "An outdoor sofa behind wooden slats",
          ar: "كنبة خارجية خلف ألواح خشبية",
        },
        section: "rooms",
      }),
    ],
  }),
  category("mattresses", { en: "Mattresses", ar: "المراتب" }, 1, {
    caption: { en: "Mattresses, for every kind of sleep.", ar: "مراتب تناسب كل طريقة نوم." },
    image: "mattress",
    alt: { en: "A bed made with white linen", ar: "سرير مفروش بملايات بيضاء من الكتان" },
    section: "mattress_banner",
  }),
  category("tableware", { en: "Tableware", ar: "أدوات المائدة" }, 2, {
    children: [
      category("dinnerware", { en: "Dinnerware", ar: "أطقم الأطباق" }, 0, {
        caption: { en: "Plates, bowls, platters", ar: "أطباق، سلطانيات، أطباق تقديم" },
        image: "t-dinner",
        alt: {
          en: "Glazed plates and bowls stacked on a wooden shelf",
          ar: "أطباق وسلطانيات مزججة على رف خشبي",
        },
        section: "table",
      }),
      category("serveware", { en: "Serveware", ar: "أدوات التقديم" }, 1, {
        caption: { en: "Serving bowls, trays, jugs", ar: "سلطانيات تقديم، صواني، أباريق" },
        image: "t-serve",
        alt: { en: "White ceramic bowls, stacked", ar: "سلطانيات بيضاء من السيراميك" },
        section: "table",
      }),
      category("glassware", { en: "Glassware", ar: "الأكواب والزجاج" }, 2, {
        caption: {
          en: "Glasses, carafes, candle holders",
          ar: "أكواب، دوارق، شمعدانات",
        },
        image: "t-glass",
        alt: {
          en: "A table set with glasses, plates and candles",
          ar: "ترابيزة مجهزة بالأكواب والأطباق والشموع",
        },
        section: "table",
      }),
    ],
  }),
  category("textiles", { en: "Textiles", ar: "المفروشات" }, 3, {
    caption: { en: "Cushions, throws, bed linen", ar: "وسائد، شالات، مفارش سرير" },
    image: "pr-throw",
    alt: {
      en: "A knitted throw and cushions on a sofa",
      ar: "شال محبوك ووسائد على كنبة",
    },
    section: "textiles_decor",
    children: [
      category("cushions", { en: "Cushions", ar: "الوسائد" }, 0, {
        caption: { en: "Linen, bouclé, knit", ar: "كتان، بوكليه، تريكو" },
        image: "c-cushions",
        alt: {
          en: "Knitted cushions on a grey sofa by a tall window",
          ar: "وسائد تريكو على كنبة رمادية بجوار نافذة عالية",
        },
      }),
      category("throws", { en: "Throws", ar: "الشالات" }, 1, {
        caption: { en: "Cotton, wool, fringed", ar: "قطن، صوف، بشراشيب" },
        image: "c-throws",
        alt: {
          en: "A fringed throw over a chair",
          ar: "شال بشراشيب على كرسي",
        },
      }),
      category("bed-linen", { en: "Bed linen", ar: "مفارش السرير" }, 2, {
        caption: { en: "Sheets, duvet covers, pillowcases", ar: "ملايات، أكياس لحاف، أكياس مخدات" },
        image: "c-bed-linen",
        alt: { en: "Soft white linen sheets, up close", ar: "ملايات كتان بيضاء ناعمة عن قرب" },
      }),
    ],
  }),
  category("decor", { en: "Decor", ar: "الديكور" }, 4, {
    caption: { en: "Mirrors, vases, lighting", ar: "مرايات، فازات، إضاءة" },
    image: "t-decor",
    alt: { en: "A round mirror above dried flowers", ar: "مرآة دائرية فوق زهور مجففة" },
    section: "textiles_decor",
    children: [
      category("mirrors", { en: "Mirrors", ar: "المرايات" }, 0, {
        caption: { en: "Round, arched, full length", ar: "دائرية، مقوّسة، بطول كامل" },
        image: "c-mirrors",
        alt: {
          en: "A round mirror on a terracotta wall beside a plant",
          ar: "مرآة دائرية على حائط تراكوتا بجوار نبتة",
        },
      }),
      category("lighting", { en: "Lighting", ar: "الإضاءة" }, 1, {
        caption: { en: "Table, floor and pendant lamps", ar: "أباجورات، لمبات أرضية، معلّقات" },
        image: "c-lighting",
        alt: {
          en: "A lamp glowing warmly beside a curtain",
          ar: "أباجورة بضوء دافئ بجوار ستارة",
        },
      }),
      category("vases-objects", { en: "Vases & objects", ar: "فازات وتحف" }, 2, {
        caption: { en: "Glass, ceramic, stone", ar: "زجاج، سيراميك، حجر" },
        image: "c-vases",
        alt: {
          en: "Glass vases with wild flowers on a window shelf",
          ar: "فازات زجاجية بزهور برية على رف نافذة",
        },
      }),
    ],
  }),
];
