import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Online ordering moves from a Vercel setting (PICKUP_MODE) plus an admin
 * checkbox to one admin choice: off, demo or live. A site that had pickup
 * switched on ran in demo mode, so it starts as `demo`. The order alert email
 * is gone. The old columns are left for now: the site still running during a
 * deploy reads them until the new one takes over; drop them in a later migration.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TYPE "public"."enum_site_settings_online_ordering" AS ENUM('off', 'demo', 'live');
  ALTER TABLE "site_settings" ADD COLUMN "online_ordering" "enum_site_settings_online_ordering" DEFAULT 'off' NOT NULL;
  UPDATE "site_settings" SET "online_ordering" = 'demo' WHERE "online_pickup" IS TRUE;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "online_pickup" boolean DEFAULT false;
  ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "order_alert_email" varchar;
  UPDATE "site_settings" SET "online_pickup" = ("online_ordering" <> 'off');
  ALTER TABLE "site_settings" DROP COLUMN "online_ordering";
  DROP TYPE "public"."enum_site_settings_online_ordering";`)
}
