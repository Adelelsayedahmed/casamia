import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261217022354 extends Migration {
  override up(): void {
    this.addSql(
      `create table if not exists "custom_size_rule" ("id" text not null, "name" text not null, "measure" text check ("measure" in ('area', 'volume')) not null, "price_method" text check ("price_method" in ('next_size_up', 'straight_line')) not null, "width_min_cm" integer not null, "width_max_cm" integer not null, "length_min_cm" integer not null, "length_max_cm" integer not null, "height_min_cm" integer null, "height_max_cm" integer null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "custom_size_rule_pkey" primary key ("id"), constraint custom_size_rule_limits check (width_min_cm BETWEEN 1 AND width_max_cm AND length_min_cm BETWEEN 1 AND length_max_cm), constraint custom_size_rule_height check ((measure = 'area' AND height_min_cm IS NULL AND height_max_cm IS NULL) OR (measure = 'volume' AND height_min_cm BETWEEN 1 AND height_max_cm) IS TRUE));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_custom_size_rule_deleted_at" ON "custom_size_rule" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "custom_size_rule" cascade;`);
  }
}
