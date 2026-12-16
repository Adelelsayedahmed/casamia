import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261216002551 extends Migration {
  override up(): void {
    this.addSql(
      `create table if not exists "product_detail" ("id" text not null, "lead_time_weeks" real not null, "delivery_class" text check ("delivery_class" in ('parcel', 'team')) not null default 'team', "care_notes" text not null default '', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "product_detail_pkey" primary key ("id"), constraint product_detail_check check (lead_time_weeks >= 0 AND lead_time_weeks <= 52 AND lead_time_weeks = trunc(lead_time_weeks)));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_product_detail_deleted_at" ON "product_detail" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "product_detail" cascade;`);
  }
}
