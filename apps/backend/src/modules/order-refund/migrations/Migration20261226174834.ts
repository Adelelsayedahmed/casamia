import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261226174834 extends Migration {
  override up(): void {
    this.addSql(
      `alter table if exists "order_refund" drop constraint if exists "order_refund_reason_check";`,
    );

    this.addSql(
      `alter table if exists "order_refund" add column if not exists "return_id" text null;`,
    );
    this.addSql(
      `alter table if exists "order_refund" add constraint "order_refund_reason_check" check("reason" in ('cancelled', 'overpaid', 'given_back', 'returned'));`,
    );
  }

  override down(): void {
    this.addSql(
      `alter table if exists "order_refund" drop constraint if exists "order_refund_reason_check";`,
    );

    this.addSql(`alter table if exists "order_refund" drop column if exists "return_id";`);
    // The reason is new here: a return's refund gives back what was paid too much, as "overpaid" says.
    this.addSql(`update "order_refund" set "reason" = 'overpaid' where "reason" = 'returned';`);

    this.addSql(
      `alter table if exists "order_refund" add constraint "order_refund_reason_check" check("reason" in ('cancelled', 'overpaid', 'given_back'));`,
    );
  }
}
