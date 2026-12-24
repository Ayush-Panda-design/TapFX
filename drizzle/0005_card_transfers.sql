CREATE TABLE "card_transfers" (
	"id" text PRIMARY KEY NOT NULL,
	"number" integer GENERATED ALWAYS AS IDENTITY (sequence name "card_transfers_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"to_user_id" text,
	"to_email" text NOT NULL,
	"to_role" text NOT NULL,
	"contact_number" text,
	"sale_amount" integer,
	"transfer_date" text NOT NULL,
	"note" text,
	"count" integer NOT NULL,
	"first_serial" text NOT NULL,
	"last_serial" text NOT NULL,
	"created_by" text,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "transfer_id" text;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "activation_code" text;--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "activation_fails" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "card_transfers" ADD CONSTRAINT "card_transfers_to_user_id_users_id_fk" FOREIGN KEY ("to_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "card_transfers" ADD CONSTRAINT "card_transfers_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "card_transfers_number_idx" ON "card_transfers" USING btree ("number");--> statement-breakpoint
CREATE INDEX "card_transfers_to_idx" ON "card_transfers" USING btree ("to_user_id","created_at");--> statement-breakpoint
CREATE INDEX "card_transfers_created_idx" ON "card_transfers" USING btree ("created_at");--> statement-breakpoint
ALTER TABLE "cards" ADD CONSTRAINT "cards_transfer_id_card_transfers_id_fk" FOREIGN KEY ("transfer_id") REFERENCES "public"."card_transfers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cards_transfer_idx" ON "cards" USING btree ("transfer_id","number");