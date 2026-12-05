// A short centred message with a link home: the coming-soon page and the 404.
import { Link } from "@/components/ui/Link";
import { paths } from "@/lib/routes";

export function Message({ title, text, home }: { title: string; text: string; home: string }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-5 px-gutter-mobile py-32 text-center">
      <h1 className="font-serif text-[44px] leading-none font-light desktop:text-[56px]">
        {title}
      </h1>
      <p className="text-mute">{text}</p>
      <Link href={paths.home} className="border-b border-current pb-0.5 text-[13.5px]">
        {home}
      </Link>
    </div>
  );
}
