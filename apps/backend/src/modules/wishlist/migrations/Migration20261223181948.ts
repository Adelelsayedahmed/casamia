import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261223181948 extends Migration {
  override up(): void {
    this.addSql(
      `create table if not exists "wishlist_item" ("id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "wishlist_item_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_wishlist_item_deleted_at" ON "wishlist_item" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "wishlist_item" cascade;`);
  }
}
