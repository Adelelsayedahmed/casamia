import { Migration } from "@medusajs/framework/mikro-orm/migrations";

/** How a piece is sold (Adel, 25 Dec 2026): the pieces already in the shop are made to order. */
export class Migration20261225182224 extends Migration {
  override up(): void {
    this.addSql(
      `alter table if exists "product_detail" add column if not exists "sold_as" text check ("sold_as" in ('made_to_order', 'from_stock')) not null default 'made_to_order';`,
    );
  }

  override down(): void {
    this.addSql(`alter table if exists "product_detail" drop column if exists "sold_as";`);
  }
}
