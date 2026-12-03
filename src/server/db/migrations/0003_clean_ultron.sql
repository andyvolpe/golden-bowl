ALTER TABLE "dinners" ADD COLUMN "source" text DEFAULT 'ui' NOT NULL;--> statement-breakpoint
ALTER TABLE "shopping_list" ADD COLUMN "status" text DEFAULT 'open' NOT NULL;--> statement-breakpoint
ALTER TABLE "shopping_list" ADD COLUMN "order_url" text;--> statement-breakpoint
ALTER TABLE "shopping_list" ADD COLUMN "ordered_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "shopping_list" ADD COLUMN "source" text DEFAULT 'ui' NOT NULL;--> statement-breakpoint
ALTER TABLE "shopping_list" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
UPDATE "shopping_list" SET "status" = 'bought' WHERE "done" = true;--> statement-breakpoint
ALTER TABLE "shopping_list" DROP COLUMN "done";