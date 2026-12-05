// Any address in a language that matches no page shows the branded 404 in that language.
import { notFound } from "next/navigation";

export default function UnknownPage(): never {
  notFound();
}
