import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261223223326 extends Migration {
  override up(): void {
    this.addSql(
      `alter table if exists "newsletter_signup" drop constraint if exists "newsletter_signup_email_unique";`,
    );
    this.addSql(
      `create table if not exists "newsletter_signup" ("id" text not null, "email" text not null, "locale" text check ("locale" in ('en', 'ar')) not null, "unsubscribe_key_hash" text not null, "unsubscribed_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "newsletter_signup_pkey" primary key ("id"), constraint newsletter_signup_email_lower_case check (email = lower(email)));`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_newsletter_signup_email_unique" ON "newsletter_signup" ("email") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_newsletter_signup_deleted_at" ON "newsletter_signup" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "newsletter_signup" cascade;`);
  }
}
