// The rooms a search offers before any word is typed, and when nothing matches: words in a row on
// computers, large serif lines one under the other on phones. They come from the admin.
import { useTranslations } from "next-intl";
import { Link } from "@/components/ui/Link";
import type { SearchRoom } from "@/lib/catalog/search";
import { paths } from "@/lib/routes";

interface Props {
  rooms: SearchRoom[];
  className?: string;
}

export function SearchRooms({ rooms, className = "" }: Props) {
  const t = useTranslations("shop");
  if (rooms.length === 0) return null;
  return (
    <ul
      aria-label={t("groups")}
      className={`flex flex-col gap-3 font-serif text-[24px] leading-[1.15] font-light desktop:flex-row desktop:flex-wrap desktop:gap-x-[26px] desktop:gap-y-2 desktop:font-sans desktop:text-[15px] desktop:font-normal large:text-base ${className}`}
    >
      {rooms.map((room) => (
        <li key={room.id}>
          <Link href={paths.category(room.handle)}>{room.name}</Link>
        </li>
      ))}
    </ul>
  );
}
