CREATE TABLE "monster_prompt_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"prompt_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"media_type" text NOT NULL,
	"data" "bytea" NOT NULL
);
--> statement-breakpoint
ALTER TABLE "monster_images" ADD COLUMN "prompt_id" uuid;--> statement-breakpoint
ALTER TABLE "monster_prompt_images" ADD CONSTRAINT "monster_prompt_images_prompt_id_monster_prompts_id_fk" FOREIGN KEY ("prompt_id") REFERENCES "public"."monster_prompts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "monster_prompt_images_prompt_id_index" ON "monster_prompt_images" USING btree ("prompt_id");--> statement-breakpoint
ALTER TABLE "monster_images" ADD CONSTRAINT "monster_images_prompt_id_monster_prompts_id_fk" FOREIGN KEY ("prompt_id") REFERENCES "public"."monster_prompts"("id") ON DELETE set null ON UPDATE no action;