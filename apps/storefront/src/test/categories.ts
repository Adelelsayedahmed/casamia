// The categories the tests use: the starting categories and the example ones from shop
// structure A (D6), set up the way the owner does it in the admin (photo, caption, homepage
// section). The site reads them from the backend (src/lib/catalog/navigation.ts); this is test
// data only, moved here from the content file when phase 5 connected the backend.
import {
  contentOf,
  PAGES_WRITTEN,
  pageParts,
  sellerStart,
  type SitePages,
  startValues,
} from "@casamia/site-content";
import type { HomeSection } from "@/content/sections";
import type { Locale } from "@/i18n/locales";
import { type NavCategory, toNavCategories } from "@/lib/catalog/navigation";
import type { StoreCategory, StoreProduct, StoreReview } from "@/lib/catalog/schema";
import { testFees } from "./order";
import {
  storeCollections,
  storeFabrics,
  storeHomepageReviews,
  storeLooks,
  storeProductReviews,
  storeProducts,
  storeSofa,
  type TestProduct,
  testProducts,
} from "./products";

interface Text {
  en: string;
  ar: string;
}

interface TestCategory {
  handle: string;
  name: Text;
  rank: number;
  caption: Text | undefined;
  photo: { url: string; alt: Text } | undefined;
  section: HomeSection | undefined;
  children: TestCategory[];
}

interface CategoryParts {
  caption?: Text;
  image?: string;
  alt?: Text;
  section?: HomeSection;
  children?: TestCategory[];
}

/** Where the backend serves a photo from (its local file storage in development). */
export const photoUrl = (image: string) => `http://localhost:9000/static/${image}.jpg`;

const category = (
  handle: string,
  name: Text,
  rank: number,
  { caption, image, alt, section, children = [] }: CategoryParts = {},
): TestCategory => ({
  handle,
  name,
  rank,
  caption,
  photo: image === undefined || alt === undefined ? undefined : { url: photoUrl(image), alt },
  section,
  children,
});

export const testCategories: TestCategory[] = [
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

/** The Store API's answer in one language (contracts/store-api.md): one flat list. */
export function storeCategories(
  locale: Locale,
  list: TestCategory[] = testCategories,
  parentId: string | null = null,
): StoreCategory[] {
  return list.flatMap((c) => [
    {
      id: `pcat_${c.handle}`,
      handle: c.handle,
      name: c.name[locale],
      description: c.caption?.[locale] ?? "",
      rank: c.rank,
      parent_category_id: parentId,
      metadata: c.section === undefined ? null : { home_section: c.section },
      category_image:
        c.photo === undefined
          ? null
          : { url: c.photo.url, alt_en: c.photo.alt.en, alt_ar: c.photo.alt.ar },
    },
    ...storeCategories(locale, c.children, `pcat_${c.handle}`),
  ]);
}

/** The categories as the header, footer and homepage get them. */
export function navCategories(locale: Locale): NavCategory[] {
  return toNavCategories(storeCategories(locale), locale);
}

/** A piece for every room of every group, as the menus get them. */
export const navPieces: Record<string, string> = Object.fromEntries(
  navCategories("en").flatMap((group) =>
    group.children.map((room) => [room.id, photoUrl(`p-${room.handle}`)]),
  ),
);

/** The shop's pages as the backend answers them before any is saved, with what a test changes. */
export const storePages = (
  changes: {
    seller?: Partial<SitePages["seller"]>;
    pages?: Partial<SitePages["pages"]>;
  } = {},
): SitePages => ({
  seller: { ...sellerStart, ...changes.seller },
  pages: {
    ...(Object.fromEntries(
      pageParts.map((part) => [part, { ...startValues[part], version: 0, day: PAGES_WRITTEN }]),
    ) as SitePages["pages"]),
    ...changes.pages,
  },
});

/** Medusa's list answers carry the total and the page they show. */
const page = (name: string, list: object[]) => ({
  [name]: list,
  count: list.length,
  offset: 0,
  limit: 100,
});

/** The backend's Store API with these products: what it answers for each list, in one language. */
const storeLists = (products: (locale: Locale) => StoreProduct[]) => ({
  "/store/product-categories": (locale: Locale) =>
    page("product_categories", storeCategories(locale)),
  "/store/collections": (locale: Locale) => page("collections", storeCollections(locale)),
  "/store/products": (locale: Locale) => page("products", products(locale)),
  "/store/fabrics": (locale: Locale) => ({ fabrics: storeFabrics(locale) }),
  "/store/looks": (locale: Locale) => ({ looks: storeLooks(locale) }),
  "/store/site-content": () => contentOf(startValues),
  "/store/site-pages": () => storePages(),
  "/store/delivery-fees": () => ({ fees: testFees() }),
  "/store/regions": () => page("regions", [{ id: "reg_egypt", currency_code: "egp" }]),
});

/** A product's approved reviews: its page asks for them by the product's id. */
const PRODUCT_REVIEWS = /^\/store\/products\/([^/]+)\/reviews$/;

/**
 * A stand-in for the backend's Store API: it answers in the language the storefront asks for.
 * Reviews are in their own language whatever is asked; none is picked for the homepage unless
 * `picked` are given.
 */
const answering = (
  products: (locale: Locale) => StoreProduct[],
  picked: StoreReview[] = [],
): typeof fetch => {
  const lists = {
    ...storeLists(products),
    "/store/reviews/homepage": () => ({ reviews: picked }),
  };
  return (input, init) => {
    const { pathname } = new URL(input as string);
    const asked = new Headers((init as RequestInit).headers).get("x-medusa-locale");
    const product = PRODUCT_REVIEWS.exec(pathname)?.[1];
    const answer =
      product === undefined
        ? lists[pathname as keyof typeof lists](asked === "ar-EG" ? "ar" : "en")
        : { reviews: storeProductReviews[product] ?? [] };
    return Promise.resolve(
      new Response(JSON.stringify(answer), { headers: { "content-type": "application/json" } }),
    );
  };
};

export const storeApiWith = (products: TestProduct[]) =>
  answering((locale) => storeProducts(locale, products));

/** The same, with the test shop's products. */
export const storeApi = storeApiWith(testProducts);

/** The same, with reviews picked for the homepage. */
export const storeApiWithPicked = answering(
  (locale) => storeProducts(locale, testProducts),
  storeHomepageReviews,
);

/** The same, with the sofa of the product page tests and the fabric swatches. */
export const storeApiWithSofa = answering((locale) => [
  ...storeProducts(locale),
  ...storeSofa(locale),
]);

/**
 * `calls` for a page test that answers or counts its own calls: the site's content (the shop's
 * WhatsApp number among it), which every page reads as it is drawn, is answered apart.
 */
export const besideContent =
  (calls: typeof fetch): typeof fetch =>
  (input, init) =>
    input instanceof URL && input.pathname === "/store/site-content"
      ? storeApi(input, init)
      : calls(input, init);

/** The backend settings the storefront needs (contracts/environment.md). */
export const backendEnv = {
  MEDUSA_BACKEND_URL: "http://localhost:9000",
  MEDUSA_PUBLISHABLE_KEY: "pk_test",
};
