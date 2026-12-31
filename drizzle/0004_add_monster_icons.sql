ALTER TABLE "monster_images" ADD COLUMN "icon_media_type" text;--> statement-breakpoint
ALTER TABLE "monster_images" ADD COLUMN "icon_data" "bytea";--> statement-breakpoint
ALTER TABLE "monster_images" ADD COLUMN "icon_started_at" timestamp with time zone;