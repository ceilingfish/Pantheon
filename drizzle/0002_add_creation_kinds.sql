CREATE TYPE "public"."creation_kind" AS ENUM('monster', 'weapon', 'dungeon');--> statement-breakpoint
ALTER TABLE "monsters" ADD COLUMN "kind" "creation_kind" DEFAULT 'monster' NOT NULL;