import {type MigrateUpArgs,type MigrateDownArgs,sql} from '@payloadcms/db-postgres'
export async function up({db}:MigrateUpArgs){
 await db.execute(sql`ALTER TABLE web_orders ADD COLUMN fulfillment varchar, ADD COLUMN kitchen_note varchar, ADD COLUMN scheduled boolean;
 ALTER TABLE web_orders ALTER COLUMN fulfillment SET DEFAULT 'new';`)
}
export async function down({db}:MigrateDownArgs){
 await db.execute(sql`ALTER TABLE web_orders DROP COLUMN fulfillment,DROP COLUMN kitchen_note,DROP COLUMN scheduled;`)
}
