import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226055044 extends Migration {
  override up(): void {
    this.addSql(
      `create table if not exists "consultation" ("id" text not null, "place" text check ("place" in ('showroom', 'home', 'video')) not null, "plan" text check ("plan" in ('piece', 'room', 'home')) not null, "day" text not null, "time" text not null, "name" text not null, "mobile" text not null, "email" text null, "note" text null, "locale" text check ("locale" in ('en', 'ar')) not null, "source" text check ("source" in ('site', 'team')) not null, "status" text check ("status" in ('waiting', 'confirmed', 'done', 'cancelled')) not null default 'waiting', "where" text null, "team_note" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "consultation_pkey" primary key ("id"), constraint consultation_day_format check (day ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'), constraint consultation_time_known check (time IN ('11:00', '13:00', '15:00', '17:00', '19:00')), constraint consultation_name_length check (char_length(name) BETWEEN 1 AND 100), constraint consultation_note_length check (char_length(note) <= 1000), constraint consultation_where_length check (char_length("where") <= 500), constraint consultation_team_note_length check (char_length(team_note) <= 1000));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_consultation_deleted_at" ON "consultation" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_consultation_day_status" ON "consultation" ("day", "status") WHERE deleted_at IS NULL;`,
    );
  }

  override down(): void {
    this.addSql(`drop table if exists "consultation" cascade;`);
  }
}
