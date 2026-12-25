import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261225155913 extends Migration {
  override up(): void {
    this.addSql(
      `alter table if exists "payment_request" drop constraint if exists "payment_request_key_hash_unique";`,
    );
    this.addSql(
      `create table if not exists "payment_request" ("id" text not null, "amount" integer not null, "key_hash" text not null, "expires_at" timestamptz not null, "status" text check ("status" in ('waiting', 'paid', 'ended', 'replaced')) not null default 'waiting', "created_by" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "payment_request_pkey" primary key ("id"), constraint payment_request_amount check (amount >= 1));`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_payment_request_key_hash_unique" ON "payment_request" ("key_hash") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_payment_request_deleted_at" ON "payment_request" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "payment_request" cascade;`);
  }
}
