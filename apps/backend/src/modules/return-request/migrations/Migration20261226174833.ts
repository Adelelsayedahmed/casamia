import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226174833 extends Migration {
  override up(): void {
    this.addSql(
      `create table if not exists "return_request" ("id" text not null, "status" text check ("status" in ('sent', 'accepted', 'declined', 'received', 'refunded')) not null default 'sent', "items" jsonb not null, "explanation" text null, "back_by" text check ("back_by" in ('collected', 'showroom')) not null, "trip_fee" integer not null, "offered" integer not null, "delivery" integer not null, "asked_by" text check ("asked_by" in ('customer', 'team')) not null, "answer" text null, "received_at" timestamptz null, "amount" integer null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "return_request_pkey" primary key ("id"), constraint return_request_trip_fee check (trip_fee >= 0), constraint return_request_offered check (offered >= 0), constraint return_request_delivery check (delivery >= 0), constraint return_request_amount check (amount >= 0), constraint return_request_items check (jsonb_typeof(items) = 'array' AND jsonb_array_length(items) > 0), constraint return_request_explanation_length check (char_length(explanation) <= 1000), constraint return_request_answer_length check (char_length(answer) <= 1000), constraint return_request_settled check ((status = 'refunded') = (amount IS NOT NULL)));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_return_request_deleted_at" ON "return_request" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "return_request" cascade;`);
  }
}
