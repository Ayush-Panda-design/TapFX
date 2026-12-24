CREATE TABLE "card_pages" (
	"card_id" text PRIMARY KEY NOT NULL,
	"draft" jsonb NOT NULL,
	"published" jsonb,
	"published_at" bigint,
	"powered_by" boolean DEFAULT true NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_by" text,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "link_platforms" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"url_format" text,
	"icon_image_id" text,
	"hidden" boolean DEFAULT false NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "page_images" (
	"id" text PRIMARY KEY NOT NULL,
	"card_id" text,
	"mime" text NOT NULL,
	"bytes" "bytea" NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "page_taps" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "page_taps_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"card_id" text NOT NULL,
	"link_id" text NOT NULL,
	"platform" text NOT NULL,
	"ts" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cards" ADD COLUMN "opens" text DEFAULT 'link' NOT NULL;--> statement-breakpoint
ALTER TABLE "card_pages" ADD CONSTRAINT "card_pages_card_id_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "card_pages" ADD CONSTRAINT "card_pages_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "link_platforms" ADD CONSTRAINT "link_platforms_icon_image_id_page_images_id_fk" FOREIGN KEY ("icon_image_id") REFERENCES "public"."page_images"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_images" ADD CONSTRAINT "page_images_card_id_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_taps" ADD CONSTRAINT "page_taps_card_id_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "page_images_card_idx" ON "page_images" USING btree ("card_id");--> statement-breakpoint
CREATE INDEX "page_taps_card_ts_idx" ON "page_taps" USING btree ("card_id","ts");