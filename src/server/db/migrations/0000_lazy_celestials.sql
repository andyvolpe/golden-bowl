CREATE TABLE "cook_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"recipe_id" text,
	"title" text NOT NULL,
	"servings" integer NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pantry_adjustments" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"pantry_item_id" text NOT NULL,
	"delta" numeric NOT NULL,
	"unit" text NOT NULL,
	"reason" text NOT NULL,
	"source" text NOT NULL,
	"note" text,
	"cook_log_id" bigint,
	"client_id" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pantry_adjustments_client_id_unique" UNIQUE("client_id")
);
--> statement-breakpoint
CREATE TABLE "pantry_items" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"qty" numeric DEFAULT 0 NOT NULL,
	"unit" text DEFAULT '' NOT NULL,
	"par" numeric DEFAULT 0 NOT NULL,
	"category" text NOT NULL,
	"location" text DEFAULT 'pantry' NOT NULL,
	"tags" text[] DEFAULT '{}' NOT NULL,
	"tracking_mode" text DEFAULT 'quantity' NOT NULL,
	"package_unit" text,
	"package_contains" numeric,
	"archived_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recipe_ingredients" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"recipe_id" text NOT NULL,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	"amount" numeric,
	"unit" text DEFAULT '' NOT NULL,
	"note" text,
	"optional" boolean DEFAULT false NOT NULL,
	"group_name" text DEFAULT '' NOT NULL,
	"pantry_item_id" text,
	CONSTRAINT "recipe_ingredients_recipe_position" UNIQUE("recipe_id","position")
);
--> statement-breakpoint
CREATE TABLE "recipe_steps" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"recipe_id" text NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"timer_seconds" integer,
	"ingredient_positions" integer[] DEFAULT '{}' NOT NULL,
	CONSTRAINT "recipe_steps_recipe_position" UNIQUE("recipe_id","position")
);
--> statement-breakpoint
CREATE TABLE "recipes" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"subtitle" text,
	"category" text NOT NULL,
	"servings" integer NOT NULL,
	"time_active" text,
	"time_total" text,
	"time_label" text,
	"provenance" text,
	"source" text,
	"tags" text[] DEFAULT '{}' NOT NULL,
	"notes" text,
	"origin" text DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shopping_list" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"qty" numeric,
	"unit" text DEFAULT '' NOT NULL,
	"note" text,
	"pantry_item_id" text,
	"done" boolean DEFAULT false NOT NULL,
	"auto_added" boolean DEFAULT false NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cook_log" ADD CONSTRAINT "cook_log_recipe_id_recipes_id_fk" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pantry_adjustments" ADD CONSTRAINT "pantry_adjustments_pantry_item_id_pantry_items_id_fk" FOREIGN KEY ("pantry_item_id") REFERENCES "public"."pantry_items"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pantry_adjustments" ADD CONSTRAINT "pantry_adjustments_cook_log_id_cook_log_id_fk" FOREIGN KEY ("cook_log_id") REFERENCES "public"."cook_log"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_ingredients" ADD CONSTRAINT "recipe_ingredients_recipe_id_recipes_id_fk" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_ingredients" ADD CONSTRAINT "recipe_ingredients_pantry_item_id_pantry_items_id_fk" FOREIGN KEY ("pantry_item_id") REFERENCES "public"."pantry_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_steps" ADD CONSTRAINT "recipe_steps_recipe_id_recipes_id_fk" FOREIGN KEY ("recipe_id") REFERENCES "public"."recipes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shopping_list" ADD CONSTRAINT "shopping_list_pantry_item_id_pantry_items_id_fk" FOREIGN KEY ("pantry_item_id") REFERENCES "public"."pantry_items"("id") ON DELETE set null ON UPDATE no action;