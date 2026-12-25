import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261225212207 extends Migration {
  override up(): void {
    this.addSql(
      `create table if not exists "order_refund" ("id" text not null, "amount" integer not null, "way" text check ("way" in ('paymob', 'bank_transfer')) not null, "reason" text check ("reason" in ('cancelled', 'overpaid', 'given_back')) not null, "status" text check ("status" in ('to_send', 'pending', 'sent', 'failed')) not null, "failure" text null, "sent_at" timestamptz null, "payment_id" text null, "paymob_refund_id" text null, "created_by" text not null, "sent_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "order_refund_pkey" primary key ("id"), constraint order_refund_amount check (amount >= 1));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_order_refund_deleted_at" ON "order_refund" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "order_refund" cascade;`);
  }
}
