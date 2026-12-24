CREATE TABLE "card_batches" (
	"id" text PRIMARY KEY NOT NULL,
	"number" integer GENERATED ALWAYS AS IDENTITY (sequence name "card_batches_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"type" text NOT NULL,
	"count" integer NOT NULL,
	"first_serial" text NOT NULL,
	"last_serial" text NOT NULL,
	"design" jsonb NOT NULL,
	"logo" text,
	"order_id" text,
	"created_by" text,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "batch_id" text;--> statement-breakpoint
ALTER TABLE "card_batches" ADD CONSTRAINT "card_batches_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "card_batches" ADD CONSTRAINT "card_batches_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "card_batches_number_idx" ON "card_batches" USING btree ("number");--> statement-breakpoint
CREATE INDEX "card_batches_created_idx" ON "card_batches" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "card_batches_order_idx" ON "card_batches" USING btree ("order_id");--> statement-breakpoint
ALTER TABLE "cards" ADD CONSTRAINT "cards_batch_id_card_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."card_batches"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cards_batch_idx" ON "cards" USING btree ("batch_id","number");