CREATE TABLE "contributions" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "contributions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"place_id" text NOT NULL,
	"author_id" uuid NOT NULL,
	"author_name" text,
	"title" text,
	"body" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"reviewer_id" uuid,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contributions_title_check" CHECK ("contributions"."title" is null or char_length(btrim("contributions"."title")) > 0),
	CONSTRAINT "contributions_title_length_check" CHECK (char_length("contributions"."title") <= 120),
	CONSTRAINT "contributions_body_check" CHECK (char_length(btrim("contributions"."body")) > 0),
	CONSTRAINT "contributions_body_length_check" CHECK (char_length("contributions"."body") <= 2000),
	CONSTRAINT "contributions_status_check" CHECK ("contributions"."status" in ('pending', 'approved', 'rejected')),
	CONSTRAINT "contributions_review_note_length_check" CHECK ("contributions"."review_note" is null or char_length("contributions"."review_note") <= 500),
	CONSTRAINT "contributions_review_check" CHECK (("contributions"."status" = 'pending' and "contributions"."reviewer_id" is null) or ("contributions"."status" <> 'pending' and "contributions"."reviewer_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_reviewer_id_users_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contributions_place_id_idx" ON "contributions" USING btree ("place_id");--> statement-breakpoint
CREATE INDEX "contributions_author_id_idx" ON "contributions" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "contributions_reviewer_id_idx" ON "contributions" USING btree ("reviewer_id");--> statement-breakpoint
CREATE INDEX "contributions_pending_idx" ON "contributions" USING btree ("created_at") WHERE "contributions"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "contributions_place_approved_idx" ON "contributions" USING btree ("place_id","created_at" DESC NULLS LAST) WHERE "contributions"."status" = 'approved' and "contributions"."active";