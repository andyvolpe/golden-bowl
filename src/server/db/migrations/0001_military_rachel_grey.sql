ALTER TABLE "cook_log" ADD COLUMN "client_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX "cook_log_client_id_unique" ON "cook_log" USING btree ("client_id");