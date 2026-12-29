CREATE TYPE "public"."image_status" AS ENUM('pending', 'ready', 'failed');--> statement-breakpoint
CREATE TYPE "public"."participant" AS ENUM('user', 'system');--> statement-breakpoint
CREATE TABLE "monster_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"monster_id" uuid NOT NULL,
	"status" "image_status" DEFAULT 'pending' NOT NULL,
	"description" text NOT NULL,
	"edit_of" uuid,
	"media_type" text,
	"data" "bytea",
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "monster_prompts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"monster_id" uuid NOT NULL,
	"participant" "participant" NOT NULL,
	"text" text NOT NULL,
	"reply_to" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "monster_prompts_reply_to_unique" UNIQUE("reply_to")
);
--> statement-breakpoint
CREATE TABLE "monsters" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text,
	"biography" text,
	"stats" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "monster_images" ADD CONSTRAINT "monster_images_monster_id_monsters_id_fk" FOREIGN KEY ("monster_id") REFERENCES "public"."monsters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monster_images" ADD CONSTRAINT "monster_images_edit_of_monster_images_id_fk" FOREIGN KEY ("edit_of") REFERENCES "public"."monster_images"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monster_prompts" ADD CONSTRAINT "monster_prompts_monster_id_monsters_id_fk" FOREIGN KEY ("monster_id") REFERENCES "public"."monsters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monster_prompts" ADD CONSTRAINT "monster_prompts_reply_to_monster_prompts_id_fk" FOREIGN KEY ("reply_to") REFERENCES "public"."monster_prompts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "monster_images_monster_id_created_at_index" ON "monster_images" USING btree ("monster_id","created_at");--> statement-breakpoint
CREATE INDEX "monster_prompts_monster_id_created_at_index" ON "monster_prompts" USING btree ("monster_id","created_at");