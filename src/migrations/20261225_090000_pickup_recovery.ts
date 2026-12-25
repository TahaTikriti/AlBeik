import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "web_orders"
      ADD COLUMN "cleanup_pending" boolean,
      ADD COLUMN "recovery_after" timestamp(3) with time zone,
      ADD COLUMN "kitchen_acknowledged_at" timestamp(3) with time zone,
      ADD COLUMN "alert_delivered_at" timestamp(3) with time zone,
      ADD COLUMN "alert_after" timestamp(3) with time zone;
    CREATE INDEX "web_orders_recovery_after_idx" ON "web_orders" ("recovery_after");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "web_orders"
      DROP COLUMN "cleanup_pending",
      DROP COLUMN "recovery_after",
      DROP COLUMN "kitchen_acknowledged_at",
      DROP COLUMN "alert_delivered_at",
      DROP COLUMN "alert_after";
  `)
}
