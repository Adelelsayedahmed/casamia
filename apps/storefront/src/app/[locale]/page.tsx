import { Hero } from "@/components/home/Hero";
import { MadeToMeasure } from "@/components/home/MadeToMeasure";
import { PickedForYou } from "@/components/home/PickedForYou";
import { Rooms } from "@/components/home/Rooms";
import { SaleBanner } from "@/components/home/SaleBanner";
import { Showroom } from "@/components/home/Showroom";
import { Storage } from "@/components/home/Storage";
import { TextilesDecor } from "@/components/home/TextilesDecor";
import type { Metadata } from "next";
import { alternatesFor } from "@/lib/site-settings";
import "@/styles/home.css";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return { alternates: alternatesFor(locale, "") };
}

/** The homepage, section by section in the mockup's order (FR-001). */
export default function HomePage() {
  return (
    <main id="main">
      <Hero />
      <SaleBanner />
      <Rooms />
      <Storage />
      <TextilesDecor />
      <PickedForYou />
      <MadeToMeasure />
      <Showroom />
    </main>
  );
}
