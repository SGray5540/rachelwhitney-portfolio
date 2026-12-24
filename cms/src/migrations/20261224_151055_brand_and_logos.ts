import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_logos_family" AS ENUM('Title block', 'Ligature', 'Monogram');
  CREATE TYPE "public"."enum_logos_source" AS ENUM('catalog', 'custom', 'claude');
  CREATE TYPE "public"."enum_site_settings_colour" AS ENUM('clean', 'oxblood', 'dusty-rose', 'mauve', 'plum', 'taupe', 'stone', 'bronze', 'ochre', 'mustard', 'saffron', 'brass', 'straw', 'olive', 'lichen', 'sage', 'forest', 'spruce', 'teal', 'petrol', 'fog-blue', 'slate', 'dusk-blue', 'blush', 'peach', 'butter', 'mint', 'seafoam', 'powder-blue', 'periwinkle', 'lavender', 'lilac', 'custom');
  CREATE TYPE "public"."enum__site_settings_v_version_colour" AS ENUM('clean', 'oxblood', 'dusty-rose', 'mauve', 'plum', 'taupe', 'stone', 'bronze', 'ochre', 'mustard', 'saffron', 'brass', 'straw', 'olive', 'lichen', 'sage', 'forest', 'spruce', 'teal', 'petrol', 'fog-blue', 'slate', 'dusk-blue', 'blush', 'peach', 'butter', 'mint', 'seafoam', 'powder-blue', 'periwinkle', 'lavender', 'lilac', 'custom');
  CREATE TABLE "logos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"svg" varchar NOT NULL,
  	"description" varchar,
  	"slug" varchar,
  	"family" "enum_logos_family",
  	"source" "enum_logos_source" DEFAULT 'custom' NOT NULL,
  	"based_on_id" integer,
  	"order" numeric DEFAULT 1000,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "logos_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN "logo_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN "colour" "enum_site_settings_colour" DEFAULT 'oxblood' NOT NULL;
  ALTER TABLE "site_settings" ADD COLUMN "custom_colour" varchar;
  ALTER TABLE "site_settings" ADD COLUMN "strength" numeric DEFAULT 0.55 NOT NULL;
  ALTER TABLE "site_settings" ADD COLUMN "show_art" boolean DEFAULT false;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_logo_id" integer;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_colour" "enum__site_settings_v_version_colour" DEFAULT 'oxblood' NOT NULL;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_custom_colour" varchar;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_strength" numeric DEFAULT 0.55 NOT NULL;
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_show_art" boolean DEFAULT false;
  ALTER TABLE "logos" ADD CONSTRAINT "logos_based_on_id_logos_id_fk" FOREIGN KEY ("based_on_id") REFERENCES "public"."logos"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "logos_slug_idx" ON "logos" USING btree ("slug");
  CREATE INDEX "logos_based_on_idx" ON "logos" USING btree ("based_on_id");
  CREATE INDEX "logos_updated_at_idx" ON "logos" USING btree ("updated_at");
  CREATE INDEX "logos_created_at_idx" ON "logos" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_logos_fk" FOREIGN KEY ("logos_id") REFERENCES "public"."logos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_logo_id_logos_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."logos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_site_settings_v" ADD CONSTRAINT "_site_settings_v_version_logo_id_logos_id_fk" FOREIGN KEY ("version_logo_id") REFERENCES "public"."logos"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_logos_id_idx" ON "payload_locked_documents_rels" USING btree ("logos_id");
  CREATE INDEX "site_settings_logo_idx" ON "site_settings" USING btree ("logo_id");
  CREATE INDEX "_site_settings_v_version_version_logo_idx" ON "_site_settings_v" USING btree ("version_logo_id");
  ALTER TABLE "site_settings" DROP COLUMN "accent_color";
  ALTER TABLE "_site_settings_v" DROP COLUMN "version_accent_color";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "logos" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "logos" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_logos_fk";
  
  ALTER TABLE "site_settings" DROP CONSTRAINT "site_settings_logo_id_logos_id_fk";
  
  ALTER TABLE "_site_settings_v" DROP CONSTRAINT "_site_settings_v_version_logo_id_logos_id_fk";
  
  DROP INDEX "payload_locked_documents_rels_logos_id_idx";
  DROP INDEX "site_settings_logo_idx";
  DROP INDEX "_site_settings_v_version_version_logo_idx";
  ALTER TABLE "site_settings" ADD COLUMN "accent_color" varchar DEFAULT '#c46a3a';
  ALTER TABLE "_site_settings_v" ADD COLUMN "version_accent_color" varchar DEFAULT '#c46a3a';
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "logos_id";
  ALTER TABLE "site_settings" DROP COLUMN "logo_id";
  ALTER TABLE "site_settings" DROP COLUMN "colour";
  ALTER TABLE "site_settings" DROP COLUMN "custom_colour";
  ALTER TABLE "site_settings" DROP COLUMN "strength";
  ALTER TABLE "site_settings" DROP COLUMN "show_art";
  ALTER TABLE "_site_settings_v" DROP COLUMN "version_logo_id";
  ALTER TABLE "_site_settings_v" DROP COLUMN "version_colour";
  ALTER TABLE "_site_settings_v" DROP COLUMN "version_custom_colour";
  ALTER TABLE "_site_settings_v" DROP COLUMN "version_strength";
  ALTER TABLE "_site_settings_v" DROP COLUMN "version_show_art";
  DROP TYPE "public"."enum_logos_family";
  DROP TYPE "public"."enum_logos_source";
  DROP TYPE "public"."enum_site_settings_colour";
  DROP TYPE "public"."enum__site_settings_v_version_colour";`)
}
