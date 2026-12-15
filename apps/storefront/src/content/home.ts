// The storefront's content until the admin content page (feature 005) replaces this file
// (contracts/content-source.md). Which items are admin-editable: docs/content-model.md.
// Arabic drafts are for Adel's review. Photos are placeholders (design/PHOTO-SOURCES.md).
import type { HomeContent, SiteContent } from "./schema";

export const siteContent: SiteContent = {
  topBar: {
    saleLine: { en: "The Winter Sale: up to 20% off", ar: "تخفيضات الشتاء: خصم حتى 20%" },
    lines: [
      { en: "Delivered and installed anywhere in Egypt", ar: "توصيل وتركيب في أي مكان في مصر" },
      { en: "Made to order in our own workshop", ar: "يُصنع حسب الطلب في ورشتنا" },
      // General, with no company named: the footer's logos show them (Adel, 15 Dec 2026, 1C).
      { en: "Bring it home today, pay in installments", ar: "خذها إلى بيتك اليوم وادفع بالتقسيط" },
    ],
  },
  // Made to measure and Showroom scroll to their homepage sections until their pages exist
  // (Adel, 11 Dec 2026).
  headerLinks: [
    { label: { en: "Made to measure", ar: "حسب المقاس" }, href: "/#made-to-measure" },
    { label: { en: "Showroom", ar: "المعرض" }, href: "/#showroom" },
    { label: { en: "Sale", ar: "التخفيضات" }, href: "/sale" },
  ],
  helpLinks: [
    { label: { en: "Delivery", ar: "التوصيل" }, href: "/help/delivery" },
    // "Payment", with the cancellation policy as its own link (Adel, 15 Dec 2026).
    { label: { en: "Payment", ar: "الدفع" }, href: "/help/payment" },
    { label: { en: "Cancellation policy", ar: "سياسة الإلغاء" }, href: "/help/cancellations" },
    {
      label: { en: "Made-to-measure orders", ar: "طلبات المقاسات الخاصة" },
      href: "/help/made-to-measure",
    },
    { label: { en: "Care", ar: "العناية" }, href: "/help/care" },
  ],
  footerShopLinks: [
    { label: { en: "Made to measure", ar: "حسب المقاس" }, href: "/#made-to-measure" },
    { label: { en: "Sale", ar: "التخفيضات" }, href: "/sale" },
  ],
  // The WhatsApp number (Adel, 13 Dec 2026; he will change it later); the Instagram account is
  // entered before launch. Empty hides its links (FR-025).
  contact: { whatsapp: "201120324907", instagram: "" },
  // The address is a placeholder until it is decided; the showroom opens every day, 11 am to 9 pm
  // (Adel, 13 Dec 2026).
  showroom: {
    address: { en: "Your showroom address", ar: "عنوان المعرض" },
    hours: {
      en: "Seven days a week,\n11 am to 9 pm",
      ar: "طوال أيام الأسبوع،\n11 صباحًا حتى 9 مساءً",
    },
  },
  newsletterLine: {
    en: "New pieces and fabrics, once a month.",
    ar: "قطع وأقمشة جديدة، مرة كل شهر.",
  },
  // Logos in one colour; meeza is switched off (Adel, 15 Dec 2026).
  paymentBadges: ["visa", "mastercard", "applepay", "valu", "souhoola", "seven"],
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
  madeToMeasure: {
    image: {
      src: "/img/workshop.jpg",
      alt: {
        en: "Hands marking a length of pale wood with a pencil, among shavings in the workshop",
        ar: "يدان تحددان قطعة من الخشب الفاتح بالقلم الرصاص، بين نشارة الخشب في الورشة",
      },
      focus: "50% 60%",
    },
    line: { en: "Made to measure,\ndesigned with you.", ar: "مُفصَّل على مقاسك،\nومُصمَّم معك." },
  },
  designer: {
    image: {
      src: "/img/s-studio.jpg",
      alt: { en: "Our designer reviewing a floor plan", ar: "مصممتنا تراجع مخطط المكان" },
      focus: "50% 40%",
    },
    quote: {
      en: "We begin with how you live, then draw a piece that belongs only to your home.",
      ar: "نبدأ بطريقة عيشك، ثم نرسم قطعة لا تنتمي إلا لبيتك.",
    },
    by: { en: "Head of Design, Casamia", ar: "رئيسة قسم التصميم، كازاميا" },
    text: {
      en: "Every made-to-measure piece starts with a consultation, and it is 100% free. Meet our designer at the showroom, in your home or by video call. Together you choose the size, the wood and the fabric, then our workshop makes it for your home only.",
      ar: "كل قطعة حسب المقاس تبدأ باستشارة، وهي مجانية 100%. قابل مصممنا في المعرض أو في بيتك أو بمكالمة فيديو. تختارون معًا المقاس والخشب والقماش، ثم تصنعها ورشتنا لبيتك وحده.",
    },
  },
  showroom: {
    image: {
      src: "/img/so-editorial.jpg",
      alt: {
        en: "A long white sofa in a calm grey room at the showroom",
        ar: "كنبة بيضاء طويلة في غرفة رمادية هادئة في المعرض",
      },
      // Across: keeps the sofa's end in the square phone crop; down: the wide desktop crop.
      focus: "18% 62%",
    },
    line: {
      en: "Every piece, in person. Sit on it, touch the fabrics, and choose with our designer.",
      ar: "كل قطعة أمامك. اجلس عليها، والمس الأقمشة، واختر مع مصممنا.",
    },
  },
  // Placeholders that say so: reviews are never invented (Adel, 11 Dec 2026).
  reviews: [
    {
      name: "Sample review",
      text: "A client's words about their piece will sit here, once real reviews are approved.",
      lang: "en",
    },
    {
      name: "Sample review",
      text: "A longer placeholder, to show how two or three lines of a client's review wrap in this layout, above the name.",
      lang: "en",
    },
    {
      name: "تقييم تجريبي",
      text: "هنا يظهر رأي أحد العملاء بالعربية، بعد اعتماد التقييمات الحقيقية.",
      lang: "ar",
    },
  ],
};
