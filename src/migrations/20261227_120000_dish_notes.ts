import {type MigrateUpArgs,type MigrateDownArgs,sql} from '@payloadcms/db-postgres'
export async function up({db}:MigrateUpArgs){
 await db.execute(sql`ALTER TABLE menu_items ADD COLUMN allergen_note varchar;
 ALTER TABLE _menu_items_v ADD COLUMN version_allergen_note varchar;`)
}
export async function down({db}:MigrateDownArgs){
 await db.execute(sql`ALTER TABLE menu_items DROP COLUMN allergen_note;
 ALTER TABLE _menu_items_v DROP COLUMN version_allergen_note;`)
}
