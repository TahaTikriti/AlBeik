import { cateringContact, cateringIntro, cateringSections, cateringTerms } from '../seed/catering'
import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_catering_sections_items_unit" AS ENUM('each', 'per person', 'per portion', 'per tray', 'per box', 'per dozen');
  CREATE TYPE "public"."enum_catering_sections_items_tag" AS ENUM('vegan', 'vegetarian');
  CREATE TYPE "public"."enum__catering_v_version_sections_items_unit" AS ENUM('each', 'per person', 'per portion', 'per tray', 'per box', 'per dozen');
  CREATE TYPE "public"."enum__catering_v_version_sections_items_tag" AS ENUM('vegan', 'vegetarian');
  CREATE TABLE "catering_sections_items" (
    "_order" integer NOT NULL,
    "_parent_id" varchar NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "name" varchar NOT NULL,
    "available" boolean DEFAULT true,
    "price" numeric NOT NULL,
    "unit" "enum_catering_sections_items_unit",
    "serving" varchar,
    "description" varchar,
    "tag" "enum_catering_sections_items_tag",
    "image_id" integer
  );

  CREATE TABLE "catering_sections" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "title" varchar NOT NULL,
    "note" varchar,
    "hidden" boolean DEFAULT false
  );

  CREATE TABLE "catering_terms" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" varchar PRIMARY KEY NOT NULL,
    "text" varchar NOT NULL
  );

  CREATE TABLE "catering" (
    "id" serial PRIMARY KEY NOT NULL,
    "intro" varchar,
    "lead_time" varchar,
    "phone" varchar,
    "email" varchar,
    "seo_title" varchar,
    "seo_description" varchar,
    "seo_image_id" integer,
    "updated_at" timestamp(3) with time zone,
    "created_at" timestamp(3) with time zone
  );

  CREATE TABLE "_catering_v_version_sections_items" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" serial PRIMARY KEY NOT NULL,
    "name" varchar NOT NULL,
    "available" boolean DEFAULT true,
    "price" numeric NOT NULL,
    "unit" "enum__catering_v_version_sections_items_unit",
    "serving" varchar,
    "description" varchar,
    "tag" "enum__catering_v_version_sections_items_tag",
    "image_id" integer,
    "_uuid" varchar
  );

  CREATE TABLE "_catering_v_version_sections" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" serial PRIMARY KEY NOT NULL,
    "title" varchar NOT NULL,
    "note" varchar,
    "hidden" boolean DEFAULT false,
    "_uuid" varchar
  );

  CREATE TABLE "_catering_v_version_terms" (
    "_order" integer NOT NULL,
    "_parent_id" integer NOT NULL,
    "id" serial PRIMARY KEY NOT NULL,
    "text" varchar NOT NULL,
    "_uuid" varchar
  );

  CREATE TABLE "_catering_v" (
    "id" serial PRIMARY KEY NOT NULL,
    "version_intro" varchar,
    "version_lead_time" varchar,
    "version_phone" varchar,
    "version_email" varchar,
    "version_seo_title" varchar,
    "version_seo_description" varchar,
    "version_seo_image_id" integer,
    "version_updated_at" timestamp(3) with time zone,
    "version_created_at" timestamp(3) with time zone,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  CREATE TABLE "page_seo" (
    "id" serial PRIMARY KEY NOT NULL,
    "home_title" varchar,
    "home_description" varchar,
    "home_image_id" integer,
    "menu_title" varchar,
    "menu_description" varchar,
    "menu_image_id" integer,
    "story_title" varchar,
    "story_description" varchar,
    "story_image_id" integer,
    "visit_title" varchar,
    "visit_description" varchar,
    "visit_image_id" integer,
    "updated_at" timestamp(3) with time zone,
    "created_at" timestamp(3) with time zone
  );

  CREATE TABLE "_page_seo_v" (
    "id" serial PRIMARY KEY NOT NULL,
    "version_home_title" varchar,
    "version_home_description" varchar,
    "version_home_image_id" integer,
    "version_menu_title" varchar,
    "version_menu_description" varchar,
    "version_menu_image_id" integer,
    "version_story_title" varchar,
    "version_story_description" varchar,
    "version_story_image_id" integer,
    "version_visit_title" varchar,
    "version_visit_description" varchar,
    "version_visit_image_id" integer,
    "version_updated_at" timestamp(3) with time zone,
    "version_created_at" timestamp(3) with time zone,
    "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
    "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );

  ALTER TABLE "catering_sections_items" ADD CONSTRAINT "catering_sections_items_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "catering_sections_items" ADD CONSTRAINT "catering_sections_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."catering_sections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "catering_sections" ADD CONSTRAINT "catering_sections_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."catering"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "catering_terms" ADD CONSTRAINT "catering_terms_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."catering"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "catering" ADD CONSTRAINT "catering_seo_image_id_media_id_fk" FOREIGN KEY ("seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_catering_v_version_sections_items" ADD CONSTRAINT "_catering_v_version_sections_items_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_catering_v_version_sections_items" ADD CONSTRAINT "_catering_v_version_sections_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_catering_v_version_sections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_catering_v_version_sections" ADD CONSTRAINT "_catering_v_version_sections_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_catering_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_catering_v_version_terms" ADD CONSTRAINT "_catering_v_version_terms_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_catering_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_catering_v" ADD CONSTRAINT "_catering_v_version_seo_image_id_media_id_fk" FOREIGN KEY ("version_seo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_seo" ADD CONSTRAINT "page_seo_home_image_id_media_id_fk" FOREIGN KEY ("home_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_seo" ADD CONSTRAINT "page_seo_menu_image_id_media_id_fk" FOREIGN KEY ("menu_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_seo" ADD CONSTRAINT "page_seo_story_image_id_media_id_fk" FOREIGN KEY ("story_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "page_seo" ADD CONSTRAINT "page_seo_visit_image_id_media_id_fk" FOREIGN KEY ("visit_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_seo_v" ADD CONSTRAINT "_page_seo_v_version_home_image_id_media_id_fk" FOREIGN KEY ("version_home_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_seo_v" ADD CONSTRAINT "_page_seo_v_version_menu_image_id_media_id_fk" FOREIGN KEY ("version_menu_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_seo_v" ADD CONSTRAINT "_page_seo_v_version_story_image_id_media_id_fk" FOREIGN KEY ("version_story_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_page_seo_v" ADD CONSTRAINT "_page_seo_v_version_visit_image_id_media_id_fk" FOREIGN KEY ("version_visit_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "catering_sections_items_order_idx" ON "catering_sections_items" USING btree ("_order");
  CREATE INDEX "catering_sections_items_parent_id_idx" ON "catering_sections_items" USING btree ("_parent_id");
  CREATE INDEX "catering_sections_items_image_idx" ON "catering_sections_items" USING btree ("image_id");
  CREATE INDEX "catering_sections_order_idx" ON "catering_sections" USING btree ("_order");
  CREATE INDEX "catering_sections_parent_id_idx" ON "catering_sections" USING btree ("_parent_id");
  CREATE INDEX "catering_terms_order_idx" ON "catering_terms" USING btree ("_order");
  CREATE INDEX "catering_terms_parent_id_idx" ON "catering_terms" USING btree ("_parent_id");
  CREATE INDEX "catering_seo_seo_image_idx" ON "catering" USING btree ("seo_image_id");
  CREATE INDEX "_catering_v_version_sections_items_order_idx" ON "_catering_v_version_sections_items" USING btree ("_order");
  CREATE INDEX "_catering_v_version_sections_items_parent_id_idx" ON "_catering_v_version_sections_items" USING btree ("_parent_id");
  CREATE INDEX "_catering_v_version_sections_items_image_idx" ON "_catering_v_version_sections_items" USING btree ("image_id");
  CREATE INDEX "_catering_v_version_sections_order_idx" ON "_catering_v_version_sections" USING btree ("_order");
  CREATE INDEX "_catering_v_version_sections_parent_id_idx" ON "_catering_v_version_sections" USING btree ("_parent_id");
  CREATE INDEX "_catering_v_version_terms_order_idx" ON "_catering_v_version_terms" USING btree ("_order");
  CREATE INDEX "_catering_v_version_terms_parent_id_idx" ON "_catering_v_version_terms" USING btree ("_parent_id");
  CREATE INDEX "_catering_v_version_seo_version_seo_image_idx" ON "_catering_v" USING btree ("version_seo_image_id");
  CREATE INDEX "_catering_v_created_at_idx" ON "_catering_v" USING btree ("created_at");
  CREATE INDEX "_catering_v_updated_at_idx" ON "_catering_v" USING btree ("updated_at");
  CREATE INDEX "page_seo_home_home_image_idx" ON "page_seo" USING btree ("home_image_id");
  CREATE INDEX "page_seo_menu_menu_image_idx" ON "page_seo" USING btree ("menu_image_id");
  CREATE INDEX "page_seo_story_story_image_idx" ON "page_seo" USING btree ("story_image_id");
  CREATE INDEX "page_seo_visit_visit_image_idx" ON "page_seo" USING btree ("visit_image_id");
  CREATE INDEX "_page_seo_v_version_home_version_home_image_idx" ON "_page_seo_v" USING btree ("version_home_image_id");
  CREATE INDEX "_page_seo_v_version_menu_version_menu_image_idx" ON "_page_seo_v" USING btree ("version_menu_image_id");
  CREATE INDEX "_page_seo_v_version_story_version_story_image_idx" ON "_page_seo_v" USING btree ("version_story_image_id");
  CREATE INDEX "_page_seo_v_version_visit_version_visit_image_idx" ON "_page_seo_v" USING btree ("version_visit_image_id");
  CREATE INDEX "_page_seo_v_created_at_idx" ON "_page_seo_v" USING btree ("created_at");
  CREATE INDEX "_page_seo_v_updated_at_idx" ON "_page_seo_v" USING btree ("updated_at");`)
  // Seed once in the migration transaction, including a restorable initial version.
  await payload.updateGlobal({
    slug: 'catering',
    req,
    overrideAccess: true,
    context: { disableRevalidate: true },
    data: {
      ...cateringContact,
      intro: cateringIntro,
      leadTime: 'Order 24–48 hours ahead; longer for 50+ meals.',
      terms: cateringTerms.map((text) => ({ text })),
      sections: cateringSections.map((section) => ({
        ...section,
        hidden: false,
        items: section.items.map((item) => ({ ...item, available: true })),
      })),
    },
  })
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "catering_sections_items" CASCADE;
  DROP TABLE "catering_sections" CASCADE;
  DROP TABLE "catering_terms" CASCADE;
  DROP TABLE "catering" CASCADE;
  DROP TABLE "_catering_v_version_sections_items" CASCADE;
  DROP TABLE "_catering_v_version_sections" CASCADE;
  DROP TABLE "_catering_v_version_terms" CASCADE;
  DROP TABLE "_catering_v" CASCADE;
  DROP TABLE "page_seo" CASCADE;
  DROP TABLE "_page_seo_v" CASCADE;
  DROP TYPE "public"."enum_catering_sections_items_unit";
  DROP TYPE "public"."enum_catering_sections_items_tag";
  DROP TYPE "public"."enum__catering_v_version_sections_items_unit";
  DROP TYPE "public"."enum__catering_v_version_sections_items_tag";`)
}
