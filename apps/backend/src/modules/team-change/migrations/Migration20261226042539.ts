import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226042539 extends Migration {
  override up(): void {
    this.addSql(
      `create table if not exists "team_change" ("id" text not null, "what" text check ("what" in ('order', 'consultation', 'return', 'content', 'staff', 'settings')) not null, "about" text not null, "action" text not null, "from" text null, "to" text null, "by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "team_change_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_team_change_deleted_at" ON "team_change" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_team_change_what_about" ON "team_change" ("what", "about") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "team_change" cascade;`);
  }
}
