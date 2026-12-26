import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226161842 extends Migration {
  override up(): void {
    this.addSql(
      `alter table if exists "order_progress" add column if not exists "delivery_day" text null, add column if not exists "delivery_from" text null, add column if not exists "delivery_to" text null, add column if not exists "carrier" text check ("carrier" in ('casamia', 'freight', 'courier')) null, add column if not exists "delivery_note" text null, add column if not exists "courier_name" text null, add column if not exists "courier_link" text null;`,
    );
    this.addSql(
      `alter table if exists "order_progress" add constraint order_progress_delivery_day_format check(delivery_day ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$');`,
    );
    this.addSql(
      `alter table if exists "order_progress" add constraint order_progress_delivery_hours check((delivery_from IS NULL) = (delivery_to IS NULL) AND (delivery_from IS NULL OR delivery_from ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND delivery_to ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' AND delivery_from < delivery_to));`,
    );
    this.addSql(
      `alter table if exists "order_progress" add constraint order_progress_delivery_needs_day check(delivery_day IS NOT NULL OR (delivery_from IS NULL AND carrier IS NULL AND delivery_note IS NULL AND courier_name IS NULL AND courier_link IS NULL));`,
    );
    this.addSql(
      `alter table if exists "order_progress" add constraint order_progress_courier check(carrier IS NOT DISTINCT FROM 'courier' OR (courier_name IS NULL AND courier_link IS NULL));`,
    );
    this.addSql(
      `alter table if exists "order_progress" add constraint order_progress_delivery_note_length check(char_length(delivery_note) <= 500);`,
    );
    this.addSql(
      `alter table if exists "order_progress" add constraint order_progress_courier_name_length check(char_length(courier_name) <= 100);`,
    );
    this.addSql(
      `alter table if exists "order_progress" add constraint order_progress_courier_link check(courier_link LIKE 'https://%' AND char_length(courier_link) <= 500);`,
    );
  }

  override down(): void {
    this.addSql(
      `alter table if exists "order_progress" drop constraint if exists order_progress_delivery_day_format;`,
    );
    this.addSql(
      `alter table if exists "order_progress" drop constraint if exists order_progress_delivery_hours;`,
    );
    this.addSql(
      `alter table if exists "order_progress" drop constraint if exists order_progress_delivery_needs_day;`,
    );
    this.addSql(
      `alter table if exists "order_progress" drop constraint if exists order_progress_courier;`,
    );
    this.addSql(
      `alter table if exists "order_progress" drop constraint if exists order_progress_delivery_note_length;`,
    );
    this.addSql(
      `alter table if exists "order_progress" drop constraint if exists order_progress_courier_name_length;`,
    );
    this.addSql(
      `alter table if exists "order_progress" drop constraint if exists order_progress_courier_link;`,
    );
    this.addSql(
      `alter table if exists "order_progress" drop column if exists "delivery_day", drop column if exists "delivery_from", drop column if exists "delivery_to", drop column if exists "carrier", drop column if exists "delivery_note", drop column if exists "courier_name", drop column if exists "courier_link";`,
    );
  }
}
