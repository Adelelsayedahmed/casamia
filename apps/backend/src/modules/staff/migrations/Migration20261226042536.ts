import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226042536 extends Migration {
  override up(): void {
    this.addSql(
      `create table if not exists "staff_member" ("id" text not null, "email" text not null, "role" text check ("role" in ('owner', 'sales', 'workshop')) not null, "status" text check ("status" in ('invited', 'active', 'off')) not null default 'invited', "user_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "staff_member_pkey" primary key ("id"), constraint staff_member_email_lower check (email = lower(email)), constraint staff_member_active_has_user check (status <> 'active' OR user_id IS NOT NULL));`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_staff_member_email_unique" ON "staff_member" ("email") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_staff_member_user_id_unique" ON "staff_member" ("user_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_staff_member_deleted_at" ON "staff_member" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "staff_member" cascade;`);
  }
}
