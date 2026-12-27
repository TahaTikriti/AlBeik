import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs) {
 await db.execute(sql`
 CREATE TABLE ab_shift (id integer PRIMARY KEY, value jsonb NOT NULL, revision integer NOT NULL DEFAULT 0);
 INSERT INTO ab_shift(id,value) VALUES (1,'{}');
 CREATE TABLE ab_history (id serial PRIMARY KEY, changed_at timestamptz NOT NULL DEFAULT now(), actor integer NOT NULL, action text NOT NULL);
 CREATE TYPE enum_users_role AS ENUM ('owner','manager','kitchen','editor');
 ALTER TABLE users ADD COLUMN role enum_users_role DEFAULT 'owner' NOT NULL;
 ALTER TABLE users ALTER COLUMN role SET DEFAULT 'editor';
 `)
}
export async function down({ db }: MigrateDownArgs) {
 await db.execute(sql`ALTER TABLE users DROP COLUMN role; DROP TYPE enum_users_role; DROP TABLE ab_history, ab_shift;`)
}
