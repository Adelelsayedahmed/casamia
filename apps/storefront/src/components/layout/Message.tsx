// A short centred message with a link home: the coming-soon page, the 404 and the error page,
// which puts its "Try again" button (`action`) before the link.
import type { ReactNode } from "react";
import { Link } from "@/components/ui/Link";
import { paths } from "@/lib/routes";

interface Props {
  title: string;
  text: string;
  home: string;
  action?: ReactNode;
}

export function Message({ title, text, home, action }: Props) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-5 px-gutter-mobile py-32 text-center">
      <h1 className="font-serif text-[44px] leading-none font-light desktop:text-[56px]">
        {title}
      </h1>
      <p className="text-mute">{text}</p>
      {action === undefined ? (
        <Link href={paths.home} className="border-b border-current pb-0.5 text-[13.5px]">
          {home}
        </Link>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-x-7 gap-y-4">
          {action}
          <Link href={paths.home} className="border-b border-current pb-0.5 text-[13.5px]">
            {home}
          </Link>
        </div>
      )}
    </div>
  );
}
