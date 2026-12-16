// The shop pages' grid: 4 cards to a row on computers, 2 on phones (card A).
import { type CardProduct, ProductCard } from "./ProductCard";

export function ProductGrid({ products, label }: { products: CardProduct[]; label: string }) {
  return (
    <ul
      aria-label={label}
      className="grid grid-cols-2 gap-x-3 gap-y-[26px] desktop:grid-cols-4 desktop:gap-x-[18px] desktop:gap-y-[42px]"
    >
      {products.map((product) => (
        <li key={product.handle}>
          <ProductCard product={product} />
        </li>
      ))}
    </ul>
  );
}
