ALTER TABLE "cards" ADD COLUMN "origin" text DEFAULT 'generated' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "for_card_id" text;