// The shop pages' pieces, like a magazine (the pieces B, Adel, 16 Dec 2026): groups of five, in the
// list's order. On computers a wide piece leads with one beside it, then a row of three; on phones
// the lead takes the whole width, then pairs. The owner's Shop order says which pieces lead.
import { type CardProduct, ProductCard } from "./ProductCard";

const GROUP = 5;

export function ProductGrid({ products, label }: { products: CardProduct[]; label: string }) {
  return (
    <div className="@container">
      <ul
        aria-label={label}
        className="grid grid-cols-2 gap-x-3 gap-y-[38px] desktop:grid-cols-3 desktop:gap-x-7 desktop:gap-y-[70px]"
      >
        {products.map((product, i) => {
          const lead = i % GROUP === 0;
          return (
            <li key={product.handle} className={lead ? "col-span-2" : undefined}>
              <ProductCard product={product} lead={lead} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
