import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261217131858 extends Migration {
  override up(): void {
    this.addSql(
      `create table if not exists "look" ("id" text not null, "name" text not null, "rank" integer not null, "hidden" boolean not null default false, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "look_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_look_deleted_at" ON "look" ("deleted_at") WHERE deleted_at IS NULL;`,
    );

    this.addSql(
      `create table if not exists "look_pin" ("id" text not null, "x" integer not null, "y" integer not null, "rank" integer not null, "look_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "look_pin_pkey" primary key ("id"), constraint look_pin_place check (x BETWEEN 0 AND 1000 AND y BETWEEN 0 AND 1000));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_look_pin_look_id" ON "look_pin" ("look_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_look_pin_deleted_at" ON "look_pin" ("deleted_at") WHERE deleted_at IS NULL;`,
    );

    this.addSql(
      `alter table if exists "look_pin" add constraint "look_pin_look_id_foreign" foreign key ("look_id") references "look" ("id") on update cascade on delete cascade;`,
    );
  }

  override down(): void {
    this.addSql(
      `alter table if exists "look_pin" drop constraint if exists "look_pin_look_id_foreign";`,
    );

    this.addSql(`drop table if exists "look" cascade;`);

    this.addSql(`drop table if exists "look_pin" cascade;`);
  }
}
