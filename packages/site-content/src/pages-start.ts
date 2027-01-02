// The words the nine pages started with (feature 006, FR-001, FR-002, FR-036, contracts/pages.md
// "What the starting words must say"): what a page shows until the owner first saves it on the
// "Pages" page. They state the shop's own rules (docs/decisions.md) and are drafts for Casamia's
// lawyer: specs/006-launch-prep/checklists/lawyer.md lists each sentence that rests on a reading of
// the law. The Arabic is a draft for Adel's review. The seller's details start empty: only the owner
// knows them.
import type { Page, PagePart, Seller } from "./pages";

/** The day these words were last changed here: what a page not saved yet says (FR-004). */
export const PAGES_WRITTEN = "2027-01-01";

const text = (...lines: string[]) => lines.join("\n\n");
const list = (...items: string[]) => items.map((item) => `- ${item}`).join("\n");

/** When money given back shows, in the words of the emails about it. */
const MONEY_SHOWS = {
  en: "Money sent to a card or wallet usually takes 5 to 14 working days to show on your side. A bank transfer usually arrives within a few working days.",
  ar: "عند الرد إلى البطاقة أو المحفظة، يظهر المبلغ لديك عادةً خلال 5 إلى 14 يوم عمل. أما التحويل البنكي فيصل عادةً خلال أيام عمل قليلة.",
};

export const sellerStart: Seller = {
  name: null,
  address: null,
  phone: "",
  email: "",
  register: "",
  tax: "",
};

export const pagesStart: Record<PagePart, Page> = {
  page_delivery: {
    title: { en: "Delivery", ar: "التوصيل" },
    parts: [
      {
        heading: { en: "Where we deliver", ar: "أين نوصّل" },
        text: {
          en: "Anywhere in Egypt. Each governorate has one delivery fee, the same for a cushion or a whole living room, and you pay it once for the order. You see it at checkout before you order, with VAT included.",
          ar: "في أي مكان في مصر. لكل محافظة رسوم توصيل واحدة، سواء طلبت وسادة أو غرفة معيشة كاملة، وتدفعها مرة واحدة للطلب كله. تظهر لك قبل تأكيد الطلب، شاملة ضريبة القيمة المضافة.",
        },
      },
      {
        heading: { en: "When it arrives", ar: "متى يصل طلبك" },
        text: {
          en: text(
            "Each piece says whether it is ready to ship or made to order, and in about how many weeks. Everything in an order arrives together, once the last piece is ready. If you need something sooner, place it as an order of its own.",
            "When your order is ready, we call you to agree on a day. Your order's page shows the day, and we email it to you.",
          ),
          ar: text(
            "توضح صفحة كل قطعة إن كانت جاهزة للشحن أو تُصنع حسب الطلب، وخلال كم أسبوع تقريبًا. تصل قطع الطلب كلها معًا بعد أن تجهز آخر قطعة. إذا احتجت إلى قطعة أسرع، فاطلبها في طلب منفصل.",
            "عندما يجهز طلبك نتصل بك لنتفق على يوم التوصيل. يظهر اليوم في صفحة طلبك، ونرسله إلى بريدك الإلكتروني.",
          ),
        },
      },
      {
        heading: { en: "On the day", ar: "يوم التوصيل" },
        text: {
          en: text(
            "Our team brings large pieces inside, puts them where you want them and installs them. Smaller pieces may come by courier, and your order's page then shows who brings them.",
            "Please check that a large piece fits through your entrance, lift and doors. Tell us when we call if there are stairs or a narrow way.",
            "Look at your pieces while we are there. If something is wrong, tell our team or [ask for a return](/help/returns).",
          ),
          ar: text(
            "يُدخل فريقنا القطع الكبيرة إلى بيتك ويضعها في المكان الذي تختاره ويركّبها. قد تصل القطع الصغيرة مع شركة شحن، وعندها توضح صفحة طلبك من يوصّلها.",
            "تأكد من أن القطعة الكبيرة تمر من المدخل والمصعد والأبواب. وإذا كان هناك سلّم أو ممر ضيق، فأخبرنا عندما نتصل بك.",
            "افحص القطع أثناء وجودنا. إذا وجدت مشكلة، فأخبر فريقنا أو [اطلب الإرجاع](/help/returns).",
          ),
        },
      },
    ],
  },
  page_returns: {
    title: { en: "Returns", ar: "الإرجاع" },
    parts: [
      {
        heading: { en: "If you change your mind", ar: "إذا غيّرت رأيك" },
        text: {
          en: text(
            "You have 14 days from the day a piece arrives to return it, unused and as it came. You don't need a reason.",
            "This covers pieces that are ready to ship. A piece we made for your order, in a standard size or your own, can be returned only if something is wrong with it. Each piece's page and the checkout say which it is before you order.",
          ),
          ar: text(
            "يمكنك إرجاع القطعة خلال 14 يومًا من يوم وصولها، دون استعمال وكما استلمتها، ودون ذكر سبب.",
            "ينطبق هذا على القطع الجاهزة للشحن. أما القطعة التي صنعناها لطلبك، بمقاس قياسي أو بمقاسك الخاص، فتُرجع فقط إذا كانت بها مشكلة. توضح صفحة كل قطعة وصفحة إتمام الطلب نوعها قبل أن تطلب.",
          ),
        },
      },
      {
        heading: { en: "If something is wrong", ar: "إذا كانت هناك مشكلة" },
        text: {
          en: "If a piece is faulty, damaged or not what you ordered, you have 30 days from the day it arrives to return it, whether it was ready to ship or made for you. We collect it and give back everything you paid for it, at no cost to you. After that, the [warranty](/help/warranty) still covers furniture and mattresses.",
          ar: "إذا كانت القطعة بها عيب أو وصلت تالفة أو مختلفة عما طلبته، فيمكنك إرجاعها خلال 30 يومًا من يوم وصولها، سواء كانت جاهزة للشحن أو مصنوعة لك. نستلمها منك ونرد لك كل ما دفعته فيها، دون أي تكلفة عليك. وبعد ذلك يظل [الضمان](/help/warranty) ساريًا على الأثاث والمراتب.",
        },
      },
      {
        heading: { en: "How to ask", ar: "كيف تطلب الإرجاع" },
        text: {
          en: "Open your order's page from the link in our email or from your account, and press “Ask to return”. Choose the pieces and the reason, and you see what you get back before you send it. We answer by email and call you to agree on a day to collect them. You can also write to us on WhatsApp.",
          ar: "افتح صفحة طلبك من الرابط الموجود في رسالتنا أو من حسابك، واضغط «طلب إرجاع». اختر القطع والسبب، وسترى المبلغ الذي ستسترده قبل الإرسال. نرد عليك بالبريد الإلكتروني ونتصل بك لنتفق على يوم استلام القطع. ويمكنك أيضًا مراسلتنا على واتساب.",
        },
      },
      {
        heading: { en: "Who pays for the trip", ar: "من يدفع تكلفة النقل" },
        text: {
          en: list(
            "You changed your mind: collecting the pieces costs the same as delivery to your governorate, and we take it off what you get back. Bringing them to our showroom is free. The first delivery's fee is not given back.",
            "Something is wrong: we pay for everything. The first delivery's fee comes back too, when every piece of the order is returned for such a reason.",
          ),
          ar: list(
            "إذا غيّرت رأيك: تكلفة استلام القطع تساوي رسوم التوصيل إلى محافظتك، ونخصمها من المبلغ الذي ستسترده. إحضارها إلى المعرض مجاني. ولا تُرد رسوم التوصيل الأولى.",
            "إذا كانت هناك مشكلة: نتحمل نحن كل التكاليف. وتُرد رسوم التوصيل الأولى أيضًا إذا أُرجعت كل قطع الطلب لهذا السبب.",
          ),
        },
      },
      {
        heading: { en: "Your money", ar: "استرداد المبلغ" },
        text: {
          en: text(
            "We send it within 7 days of the pieces coming back to us: the way you paid if you paid online, otherwise by bank transfer. Some installment payments also come back by bank transfer.",
            MONEY_SHOWS.en,
          ),
          ar: text(
            "نرسله خلال 7 أيام من عودة القطع إلينا: بنفس طريقة الدفع إذا دفعت أونلاين، وإلا فبتحويل بنكي. وتعود بعض مدفوعات التقسيط أيضًا بتحويل بنكي.",
            MONEY_SHOWS.ar,
          ),
        },
      },
    ],
  },
  page_warranty: {
    title: { en: "Warranty", ar: "الضمان" },
    parts: [
      {
        heading: { en: "Two years on furniture and mattresses", ar: "عامان على الأثاث والمراتب" },
        text: {
          en: "Our furniture and mattresses have a warranty of 2 years against making faults, from the day we deliver and install them. Everything else can be returned within 30 days if something is wrong with it, as our [returns](/help/returns) say.",
          ar: "على الأثاث والمراتب ضمان لمدة عامين ضد عيوب الصناعة، من يوم التوصيل والتركيب. أما باقي القطع فيمكن إرجاعها خلال 30 يومًا إذا كانت بها مشكلة، كما هو موضح في صفحة [الإرجاع](/help/returns).",
        },
      },
      {
        heading: { en: "What it covers", ar: "ما يشمله الضمان" },
        text: {
          en: text(
            list(
              "Frames, joints, legs and wood that crack, loosen or warp in normal use",
              "Springs, foam and mattress cores that lose their shape",
              "Seams, zips, hinges, runners and other fittings that fail",
            ),
            "We repair the piece with the right parts, and the visit, the parts and the transport cost you nothing. If it can't be repaired, we replace it or give you your money back.",
          ),
          ar: text(
            list(
              "الهياكل والوصلات والأرجل والأخشاب التي تتشقق أو تتخلخل أو تلتوي مع الاستعمال العادي",
              "السوست والإسفنج وحشو المراتب الذي يفقد شكله",
              "الخياطة والسحّابات والمفصلات والمجاري وباقي الإكسسوارات التي تتعطل",
            ),
            "نُصلح القطعة بالأجزاء المناسبة، ولا تدفع شيئًا مقابل الزيارة أو الأجزاء أو النقل. وإذا تعذر إصلاحها، نستبدلها أو نرد لك ما دفعته.",
          ),
        },
      },
      {
        heading: { en: "What it doesn't cover", ar: "ما لا يشمله الضمان" },
        text: {
          en: list(
            "Wear that comes with time, such as softened cushions, faded fabric or the marks of daily life",
            "Damage from water, heat, sunlight, accidents, or care other than our [care guide](/help/care)",
            "Changes or repairs made by somebody else",
            "The small differences in grain, colour and texture that wood, stone, leather and handwork always have",
          ),
          ar: list(
            "ما يحدث طبيعيًا مع الوقت، مثل لين الوسائد أو بهتان القماش أو آثار الاستعمال اليومي",
            "التلف الناتج عن الماء أو الحرارة أو الشمس أو الحوادث، أو عن عناية تخالف [دليل العناية](/help/care)",
            "التعديلات أو الإصلاحات التي قام بها شخص آخر",
            "الفروق البسيطة في العروق واللون والملمس، وهي من طبيعة الخشب والحجر والجلد والعمل اليدوي",
          ),
        },
      },
      {
        heading: { en: "How to use it", ar: "كيف تستفيد منه" },
        text: {
          en: "Write to us on WhatsApp with your order number, a few words about the fault and a photo. Your order's email is your proof, so there is no card to keep.",
          ar: "راسلنا على واتساب برقم طلبك ووصف قصير للعيب وصورة له. رسالة تأكيد الطلب هي إثباتك، فلا حاجة إلى بطاقة ضمان.",
        },
      },
    ],
  },
  page_payment: {
    title: { en: "Payment", ar: "الدفع" },
    parts: [
      {
        heading: { en: "Pay online", ar: "الدفع أونلاين" },
        text: {
          en: text(
            "By card, Apple Pay or mobile wallet, or in installments. Checkout shows the ways that are open now. You pay the full price of your order on the secure page of Paymob, our payment partner. Your card's full number goes to Paymob and never reaches us.",
            "Your order is placed once Paymob confirms the payment. If it doesn't go through, nothing is ordered and your bag is kept.",
          ),
          ar: text(
            "بالبطاقة أو Apple Pay أو المحفظة الإلكترونية، أو بالتقسيط. تعرض صفحة إتمام الطلب الطرق المتاحة حاليًا. تدفع ثمن طلبك كاملًا على الصفحة الآمنة لشركة Paymob، شريكنا في الدفع. رقم بطاقتك الكامل يصل إلى Paymob وحدها، ولا يصل إلينا أبدًا.",
            "يُسجَّل طلبك بعد أن تؤكد Paymob الدفع. وإذا لم تتم العملية، فلا يُسجَّل أي طلب وتبقى حقيبتك كما هي.",
          ),
        },
      },
      {
        heading: { en: "Cash on delivery", ar: "الدفع عند الاستلام" },
        text: {
          en: "Pay the full price in cash when your order arrives. In some cases, such as a large order or a size of your own, we need a payment before we start. We then call you and send you a link to pay it, and take it off what you pay at the door.",
          ar: "ادفع ثمن الطلب كاملًا نقدًا عند وصوله. في بعض الحالات، مثل الطلبات الكبيرة أو المقاسات الخاصة، نحتاج إلى دفعة قبل أن نبدأ. عندها نتصل بك ونرسل لك رابطًا لدفعها، ونخصمها مما تدفعه عند الاستلام.",
        },
      },
      {
        heading: { en: "Our prices", ar: "أسعارنا" },
        text: {
          en: "Prices are in Egyptian pounds and include 14% VAT. The only thing added at checkout is the [delivery](/help/delivery) fee. You pay the price shown when you place your order, even if it changes later.",
          ar: "أسعارنا بالجنيه المصري وشاملة ضريبة القيمة المضافة 14%. لا يُضاف عند إتمام الطلب سوى رسوم [التوصيل](/help/delivery). تدفع السعر الظاهر وقت تأكيد الطلب، حتى إذا تغيّر بعد ذلك.",
        },
      },
    ],
  },
  page_cancellations: {
    title: { en: "Cancellation policy", ar: "سياسة الإلغاء" },
    parts: [
      {
        heading: { en: "How to ask", ar: "كيف تطلب الإلغاء" },
        text: {
          en: "Open your order's page and press “Ask to cancel this order”, or write to us on WhatsApp. Our team reads every request and answers you by email. Nothing is cancelled until we answer.",
          ar: "افتح صفحة طلبك واضغط «طلب إلغاء هذا الطلب»، أو راسلنا على واتساب. يقرأ فريقنا كل طلب ويرد عليك بالبريد الإلكتروني. لا يُلغى الطلب قبل ردنا.",
        },
      },
      {
        heading: { en: "What you get back", ar: "ما تسترده" },
        text: {
          en: list(
            "Before we start making your order: everything you paid.",
            "After we have started: we may keep up to 30% of the order's total for the work and materials already used, and give back the rest. We may keep less, never more.",
            "Once your order is delivered, our [returns](/help/returns) apply instead.",
          ),
          ar: list(
            "قبل أن نبدأ في صنع طلبك: كل ما دفعته.",
            "بعد أن نبدأ: قد نحتفظ بما لا يزيد على 30% من إجمالي الطلب مقابل العمل والخامات المستخدمة، ونرد لك الباقي. قد نحتفظ بأقل من ذلك، لكن ليس بأكثر.",
            "بعد توصيل الطلب تُطبَّق قواعد [الإرجاع](/help/returns).",
          ),
        },
      },
      {
        heading: { en: "Your money", ar: "استرداد المبلغ" },
        text: {
          en: text(
            "It comes back the way you paid if you paid online, otherwise by bank transfer. Some installment payments also come back by bank transfer.",
            MONEY_SHOWS.en,
          ),
          ar: text(
            "يعود إليك بنفس طريقة الدفع إذا دفعت أونلاين، وإلا فبتحويل بنكي. وتعود بعض مدفوعات التقسيط أيضًا بتحويل بنكي.",
            MONEY_SHOWS.ar,
          ),
        },
      },
    ],
  },
  page_made_to_measure: {
    title: { en: "Made-to-measure orders", ar: "طلبات المقاسات الخاصة" },
    parts: [
      {
        heading: { en: "Your own size", ar: "مقاسك الخاص" },
        text: {
          en: text(
            "Where a piece can be made in your size, its page has “Custom size” beside the standard ones. Move the sliders and the price follows. That is the price you pay, with VAT included. The page also says in about how many weeks the piece is ready.",
            "If you need a size bigger or smaller than the sliders allow, ask us on WhatsApp.",
          ),
          ar: text(
            "إذا كان من الممكن صنع القطعة بمقاسك، فستجد في صفحتها «مقاس خاص» بجوار المقاسات القياسية. حرّك المؤشرات ليتغير السعر معها. هذا هو السعر الذي تدفعه، شاملًا ضريبة القيمة المضافة. وتوضح الصفحة أيضًا خلال كم أسبوع تقريبًا تجهز القطعة.",
            "إذا احتجت إلى مقاس أكبر أو أصغر مما تسمح به المؤشرات، فاسألنا على واتساب.",
          ),
        },
      },
      {
        heading: { en: "Fabrics and finishes", ar: "الأقمشة والتشطيبات" },
        text: {
          en: "Each piece's page shows the fabrics and finishes it comes in. We work with these only, because we know how they wear. You can order fabric samples first, and see them in daylight at home.",
          ar: "تعرض صفحة كل قطعة الأقمشة والتشطيبات المتاحة لها. نعمل بها وحدها لأننا نعرف كيف تتحمل الاستعمال. يمكنك طلب عينات من القماش أولًا لتراها في ضوء النهار في بيتك.",
        },
      },
      {
        heading: { en: "Help with measuring", ar: "المساعدة في القياس" },
        text: {
          en: "Measure the place twice, and the entrance, lift and doors on the way to it. If you aren't sure, book a free consultation with our designer: at the showroom, in your home or by video.",
          ar: "قِس المكان مرتين، وقِس المدخل والمصعد والأبواب في الطريق إليه. وإذا لم تكن متأكدًا، فاحجز استشارة مجانية مع مصممنا: في المعرض أو في بيتك أو بالفيديو.",
        },
      },
      {
        heading: { en: "Before you order", ar: "قبل أن تطلب" },
        text: {
          en: "A piece made for you can't be returned because of a change of mind or a wrong measurement. If something is wrong with it, our [returns](/help/returns) and [warranty](/help/warranty) cover it like any other. To change the size after ordering, write to us as soon as you can. Once we have started making the piece, we tell you what can still change and what it costs, as our [terms](/terms) say.",
          ar: "القطعة المصنوعة لك لا تُرجع بسبب تغيير الرأي أو خطأ في القياس. أما إذا كانت بها مشكلة، فيشملها [الإرجاع](/help/returns) و[الضمان](/help/warranty) مثل أي قطعة أخرى. لتغيير المقاس بعد الطلب، راسلنا في أقرب وقت. فبعد أن نبدأ في صنع القطعة، نخبرك بما يمكن تعديله وبتكلفته، كما توضح [الشروط](/terms).",
        },
      },
    ],
  },
  page_care: {
    title: { en: "Care", ar: "العناية" },
    parts: [
      {
        heading: { en: "Every day", ar: "كل يوم" },
        text: {
          en: "Keep pieces out of direct sun and away from heaters and air conditioning. Dust with a soft, dry cloth. Lift furniture to move it, and don't drag it. A piece's own page may say more, and its advice comes first.",
          ar: "أبعد القطع عن الشمس المباشرة والدفايات والتكييف. امسح الغبار بقطعة قماش ناعمة وجافة. ارفع الأثاث عند نقله ولا تسحبه. قد تجد في صفحة القطعة نصائح أخرى، وهي المقدَّمة.",
        },
      },
      {
        heading: { en: "Linen, cotton and wool", ar: "الكتان والقطن والصوف" },
        text: {
          en: text(
            "On sofas and chairs, vacuum gently with a soft brush once a week and turn loose cushions. Blot a spill at once with a clean white cloth, from the edge in. Don't rub it.",
            "Wash bed linen at 40° at most with a mild detergent, and dry it in the shade. Wool throws want a cold hand wash or dry cleaning, and dry flat.",
          ),
          ar: text(
            "نظّف الكنب والكراسي بالمكنسة الكهربائية برفق وبفرشاة ناعمة مرة في الأسبوع، واقلب الوسائد المتحركة. إذا انسكب شيء، فجففه فورًا بقطعة قماش بيضاء نظيفة من الأطراف إلى الداخل، دون فرك.",
            "اغسل الملايات على 40 درجة بحد أقصى بمنظف لطيف، وجففها في الظل. أما الشالات الصوف فتُغسل يدويًا بماء بارد أو تُنظف تنظيفًا جافًا، وتُجفف مفرودة.",
          ),
        },
      },
      {
        heading: { en: "Leather", ar: "الجلد" },
        text: {
          en: "Wipe it with a barely damp cloth and dry it at once. Once or twice a year, feed it with a leather cream, after trying it where it doesn't show. Leather softens and darkens with use, and that is part of it.",
          ar: "امسحه بقطعة قماش رطبة قليلًا ثم جففه فورًا. استخدم كريمًا للجلد مرة أو مرتين في السنة، بعد تجربته في مكان غير ظاهر. يلين الجلد ويغمق لونه مع الاستعمال، وهذا من طبيعته.",
        },
      },
      {
        heading: { en: "Wood and stone", ar: "الخشب والحجر" },
        text: {
          en: "Use coasters and a mat under anything hot or wet, and wipe spills at once. Clean with a soft damp cloth and a little mild soap, then dry. Keep vinegar, lemon, bleach and strong cleaners away from both: they mark stone and strip wood.",
          ar: "ضع قاعدة أو مفرشًا تحت أي شيء ساخن أو مبلل، وامسح السوائل فورًا. نظّف بقطعة قماش ناعمة رطبة وقليل من الصابون اللطيف ثم جفف. أبعد الخل والليمون والكلور والمنظفات القوية عنهما: فهي تترك آثارًا على الحجر وتزيل طبقة حماية الخشب.",
        },
      },
      {
        heading: { en: "Mattresses", ar: "المراتب" },
        text: {
          en: "Let a new mattress breathe for a few hours before you make the bed. Turn it head to foot every three months in the first year, and then twice a year. Use a protector, and air it when you change the sheets.",
          ar: "اترك المرتبة الجديدة تتهوى بضع ساعات قبل فرش السرير. أدرها من الرأس إلى القدم كل ثلاثة أشهر في السنة الأولى، ثم مرتين في السنة. استخدم واقيًا للمرتبة، وهوِّها عند تغيير الملايات.",
        },
      },
    ],
  },
  page_privacy: {
    title: { en: "Privacy", ar: "الخصوصية" },
    parts: [
      {
        heading: { en: "In short", ar: "باختصار" },
        text: {
          en: "We keep what we need to make, deliver and look after your order, and nothing more. We never sell it. The seller named at the end of this page is responsible for it.",
          ar: "نحتفظ بما نحتاجه لصنع طلبك وتوصيله وخدمتك بعده، ولا شيء أكثر. لا نبيع بياناتك أبدًا. والبائع المذكور في آخر هذه الصفحة هو المسؤول عنها.",
        },
      },
      {
        heading: { en: "What we keep, and why", ar: "ما نحتفظ به، ولماذا" },
        text: {
          en: list(
            "Orders: your name, mobile, email, address, what you ordered and how you paid, to carry out the order, its returns and its warranty, and because the tax law asks us to.",
            "Payments: the amount, the day, how you paid and, for a card, its last four digits. Your card's full number never reaches us.",
            "An account, if you open one: your email, saved addresses and wishlist, because you asked us to keep them.",
            "Consultations: your name, mobile, email if you give it, your notes and, for a visit to your home, the address, to hold the meeting you asked for.",
            "Newsletter: your email, only if you sign up.",
            "Reviews: your name and your words, which show on the site once we approve them.",
            "Messages you send us on WhatsApp, to answer you.",
          ),
          ar: list(
            "الطلبات: اسمك وموبايلك وبريدك الإلكتروني وعنوانك وما طلبته وطريقة الدفع، لتنفيذ الطلب وإرجاعه وضمانه، ولأن قانون الضرائب يلزمنا بذلك.",
            "المدفوعات: المبلغ واليوم وطريقة الدفع، وآخر أربعة أرقام من البطاقة إذا دفعت بها. لا يصل إلينا رقم بطاقتك الكامل أبدًا.",
            "الحساب، إذا أنشأت حسابًا: بريدك الإلكتروني وعناوينك المحفوظة ومفضلتك، لأنك طلبت منا حفظها.",
            "الاستشارات: اسمك وموبايلك وبريدك الإلكتروني إذا كتبته وملاحظاتك، والعنوان إذا كانت الزيارة في بيتك، لنعقد الموعد الذي طلبته.",
            "النشرة البريدية: بريدك الإلكتروني، فقط إذا اشتركت.",
            "التقييمات: اسمك وكلماتك، وتظهر على الموقع بعد موافقتنا عليها.",
            "الرسائل التي ترسلها إلينا على واتساب، لنرد عليك.",
          ),
        },
      },
      {
        heading: { en: "For how long", ar: "إلى متى" },
        text: {
          en: "Orders and payments for as long as the tax and trade laws ask, at least 5 years. Everything else until you ask us to remove it. Copies we make each night in case something breaks are deleted after 30 days.",
          ar: "نحتفظ بالطلبات والمدفوعات طوال المدة التي تطلبها قوانين الضرائب والتجارة، وهي 5 سنوات على الأقل. ونحتفظ بالباقي حتى تطلب منا حذفه. أما النسخ الاحتياطية التي نأخذها كل ليلة فتُحذف بعد 30 يومًا.",
        },
      },
      {
        heading: { en: "Who else receives it", ar: "من يتلقاها غيرنا" },
        text: {
          en: text(
            "Only those who help us run the shop, and only what each needs:",
            list(
              "Paymob, in Egypt, for payments online",
              "The courier or freight company that brings your order: your name, mobile and address",
              "Oracle, whose servers in Saudi Arabia run the shop",
              "Cloudflare, which stores our photos and nightly copies, and Resend, which sends our emails: both are American companies",
              "WhatsApp, which belongs to Meta, when you or we write there: your mobile and the messages",
              "Google Analytics and Meta's adverts, only if you allow it, as said below",
            ),
            "Some of them keep data outside Egypt.",
          ),
          ar: text(
            "من يساعدوننا في تشغيل المتجر فقط، ويتلقى كل منهم ما يحتاجه وحده:",
            list(
              "شركة Paymob في مصر، للدفع أونلاين",
              "شركة الشحن أو النقل التي توصّل طلبك: اسمك وموبايلك وعنوانك",
              "شركة Oracle، التي تشغّل خوادمها في السعودية المتجر",
              "شركة Cloudflare، التي تحفظ صورنا ونسخنا الاحتياطية، وشركة Resend، التي ترسل رسائلنا: وهما شركتان أمريكيتان",
              "واتساب، وهو تابع لشركة Meta، عندما تراسلنا أو نراسلك عليه: موبايلك والرسائل",
              "خدمة Google Analytics وإعلانات Meta، فقط إذا سمحت بذلك، كما هو موضح أدناه",
            ),
            "يحتفظ بعضهم بالبيانات خارج مصر.",
          ),
        },
      },
      {
        heading: { en: "Cookies", ar: "ملفات تعريف الارتباط" },
        text: {
          en: text(
            "The site keeps a few small files in your browser so that it works: your bag, your sign-in, your language, the pieces you looked at last and, for 6 months, your answer about the two below. These need no permission.",
            "With your permission only, Google Analytics tells us how the site is used, and Meta helps us show our adverts to people who have been here. Nothing is sent to them before you say yes. You can say no, or change your mind, at any time.",
          ),
          ar: text(
            "يحفظ الموقع ملفات صغيرة قليلة في متصفحك ليعمل: حقيبتك وتسجيل دخولك ولغتك وآخر القطع التي شاهدتها، وإجابتك عما يلي لمدة 6 أشهر. هذه لا تحتاج إلى إذن.",
            "وبإذنك فقط، توضح لنا Google Analytics كيف يُستخدم الموقع، وتساعدنا Meta في عرض إعلاناتنا لمن زاروه. لا يُرسَل إليهما شيء قبل موافقتك. ويمكنك الرفض أو تغيير رأيك في أي وقت.",
          ),
        },
      },
      {
        heading: { en: "Your rights", ar: "حقوقك" },
        text: {
          en: text(
            "You can ask us at any time to:",
            list(
              "tell you what we keep about you, and give you a copy",
              "correct it",
              "erase it, except what the law makes us keep",
              "stop using it for something, or take back a permission you gave",
            ),
            "Write to us on WhatsApp and tell us the email you used. We answer within 6 working days. Every newsletter also has a link to unsubscribe. If our answer doesn't satisfy you, you can complain to Egypt's Personal Data Protection Center.",
          ),
          ar: text(
            "يمكنك أن تطلب منا في أي وقت:",
            list(
              "أن نخبرك بما نحتفظ به عنك ونعطيك نسخة منه",
              "أن نصححه",
              "أن نحذفه، ما عدا ما يلزمنا القانون بالاحتفاظ به",
              "أن نتوقف عن استخدامه في غرض معين، أو أن تسحب إذنًا أعطيته",
            ),
            "راسلنا على واتساب واذكر البريد الإلكتروني الذي استخدمته، ونرد عليك خلال 6 أيام عمل. وفي كل نشرة بريدية رابط لإلغاء الاشتراك. وإذا لم يُرضك ردنا، فيمكنك تقديم شكوى إلى مركز حماية البيانات الشخصية في مصر.",
          ),
        },
      },
      {
        heading: { en: "Keeping it safe", ar: "حماية بياناتك" },
        text: {
          en: "The site works over a secure connection only. Each person on our team sees just what their work needs: our workshop never sees your name, address or mobile. If your data is ever exposed, we tell you and the authorities in the time the law sets.",
          ar: "يعمل الموقع عبر اتصال آمن فقط. ويرى كل شخص في فريقنا ما يحتاجه عمله وحده: لا ترى ورشتنا اسمك أو عنوانك أو موبايلك. وإذا تعرضت بياناتك للكشف، نخبرك ونخبر الجهات المختصة في المدة التي يحددها القانون.",
        },
      },
    ],
  },
  page_terms: {
    title: { en: "Terms", ar: "الشروط" },
    parts: [
      {
        heading: { en: "These terms", ar: "هذه الشروط" },
        text: {
          en: "They apply to every order you place on this site with the seller named at the end of this page. The terms of the day you order stay with that order, even if this page changes later.",
          ar: "تنطبق على كل طلب تقدمه على هذا الموقع إلى البائع المذكور في آخر هذه الصفحة. وتظل شروط يوم الطلب سارية على ذلك الطلب، حتى إذا تغيّرت هذه الصفحة لاحقًا.",
        },
      },
      {
        heading: { en: "Your order", ar: "طلبك" },
        text: {
          en: text(
            "An order is placed when you press “Place order”, or, if you pay online, when the payment is confirmed. We email you its details at once. Keep that email: it is the record of what we agreed.",
            "If we find that we can't carry out an order, for example because a price was plainly wrong or a piece has just sold out, we tell you and give back everything you paid.",
          ),
          ar: text(
            "يُسجَّل الطلب عندما تضغط «تأكيد الطلب»، أو عند تأكيد الدفع إذا دفعت أونلاين. نرسل إليك تفاصيله بالبريد الإلكتروني فورًا. احتفظ بهذه الرسالة: فهي سجل ما اتفقنا عليه.",
            "إذا تبيّن لنا أننا لا نستطيع تنفيذ طلب، مثلًا لأن السعر كان خطأ واضحًا أو لأن القطعة نفدت للتو، نخبرك ونرد لك كل ما دفعته.",
          ),
        },
      },
      {
        heading: { en: "Changing your order", ar: "تعديل طلبك" },
        text: {
          en: "You can correct or change your order within 7 working days of placing it, until it is delivered. Write to us on WhatsApp with its number, as soon as you can. Once we have started making a piece, we tell you what can still change and what it costs. If a change alters the price, we tell you first. To cancel it, see our [cancellation policy](/help/cancellations).",
          ar: "يمكنك تصحيح طلبك أو تعديله خلال 7 أيام عمل من تقديمه، ما لم يصل إليك. راسلنا على واتساب برقم الطلب في أقرب وقت. فبعد أن نبدأ في صنع القطعة، نخبرك بما يمكن تعديله وبتكلفته. إذا غيّر التعديل السعر، نخبرك أولًا. ولإلغاء الطلب، اقرأ [سياسة الإلغاء](/help/cancellations).",
        },
      },
      {
        heading: { en: "Prices and payment", ar: "الأسعار والدفع" },
        text: {
          en: "Prices are in Egyptian pounds and include 14% VAT. The delivery fee is shown before you order. You can pay online or in cash on delivery, as [Payment](/help/payment) explains. One discount code can be used on an order.",
          ar: "الأسعار بالجنيه المصري وشاملة ضريبة القيمة المضافة 14%. وتظهر رسوم التوصيل قبل تأكيد الطلب. يمكنك الدفع أونلاين أو نقدًا عند الاستلام، كما توضح صفحة [الدفع](/help/payment). ويمكن استخدام كود خصم واحد في الطلب.",
        },
      },
      {
        heading: { en: "Our pieces", ar: "قطعنا" },
        text: {
          en: "Much of our work is done by hand, and many of our materials are natural. Grain, colour and texture vary a little from one to the next, and a screen can't show a colour exactly. Measurements may differ by a centimetre or two.",
          ar: "كثير من عملنا يدوي، وكثير من خاماتنا طبيعية. تختلف العروق والألوان والملمس قليلًا من قطعة إلى أخرى، ولا تستطيع الشاشة إظهار اللون بدقة تامة. وقد تختلف المقاسات بسنتيمتر أو اثنين.",
        },
      },
      {
        heading: {
          en: "Delivery, returns and warranty",
          ar: "التوصيل والإرجاع والضمان",
        },
        text: {
          en: "They are part of these terms: [Delivery](/help/delivery), [Returns](/help/returns), [Warranty](/help/warranty), [Cancellation policy](/help/cancellations) and [Made-to-measure orders](/help/made-to-measure). Our [privacy](/privacy) page says what we do with your details. Nothing here takes away a right the law gives you.",
          ar: "هي جزء من هذه الشروط: [التوصيل](/help/delivery) و[الإرجاع](/help/returns) و[الضمان](/help/warranty) و[سياسة الإلغاء](/help/cancellations) و[طلبات المقاسات الخاصة](/help/made-to-measure). وتوضح صفحة [الخصوصية](/privacy) ما نفعله ببياناتك. ولا ينتقص أي شيء هنا من حق يمنحه لك القانون.",
        },
      },
      {
        heading: { en: "Photos and words", ar: "الصور والنصوص" },
        text: {
          en: "The designs, photos and words on this site belong to Casamia. Please ask us before you use them.",
          ar: "التصميمات والصور والنصوص على هذا الموقع ملك لكازاميا. من فضلك اسألنا قبل استخدامها.",
        },
      },
      {
        heading: { en: "If we disagree", ar: "إذا اختلفنا" },
        text: {
          en: "Write to us first: we want to put it right. These terms follow the laws of Egypt and its courts decide. You can also go to the Consumer Protection Agency. If the two languages of this page differ, the Arabic counts.",
          ar: "راسلنا أولًا: نريد أن نحل المشكلة. تخضع هذه الشروط لقوانين جمهورية مصر العربية وتختص بها محاكمها. ويمكنك أيضًا اللجوء إلى جهاز حماية المستهلك. وإذا اختلفت اللغتان في هذه الصفحة، فالعبرة بالنص العربي.",
        },
      },
    ],
  },
};
