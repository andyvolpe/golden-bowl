CREATE TABLE "dinners" (
	"date" text PRIMARY KEY NOT NULL,
	"recipe_id" text,
	"servings" integer,
	"note" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dinners" ADD CONSTRAINT "dinners_recipe_id_recipes_id_fk" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipes"("id") ON DELETE set null ON UPDATE no action;