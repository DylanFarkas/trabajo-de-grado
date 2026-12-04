CREATE TABLE "campus_segments" (
	"key" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"name" text,
	"highway" text,
	"vehicle" boolean DEFAULT false NOT NULL,
	"length_m" double precision,
	"geometry" jsonb NOT NULL,
	CONSTRAINT "campus_segments_key_check" CHECK ("campus_segments"."key" ~ '^(osm|pasillo):[0-9]+$'),
	CONSTRAINT "campus_segments_kind_check" CHECK ("campus_segments"."kind" in ('osm', 'pasillo'))
);
--> statement-breakpoint
CREATE TABLE "closure_segments" (
	"closure_id" bigint NOT NULL,
	"segment_key" text NOT NULL,
	CONSTRAINT "closure_segments_closure_id_segment_key_pk" PRIMARY KEY("closure_id","segment_key"),
	CONSTRAINT "closure_segments_key_check" CHECK ("closure_segments"."segment_key" ~ '^(osm|pasillo):[0-9]+$')
);
--> statement-breakpoint
CREATE TABLE "closure_votes" (
	"closure_id" bigint NOT NULL,
	"voter_id" uuid NOT NULL,
	"vote" text NOT NULL,
	"on_site" boolean DEFAULT false NOT NULL,
	"position_source" text DEFAULT 'simulated' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "closure_votes_closure_id_voter_id_pk" PRIMARY KEY("closure_id","voter_id"),
	CONSTRAINT "closure_votes_vote_check" CHECK ("closure_votes"."vote" in ('still_closed', 'now_open')),
	CONSTRAINT "closure_votes_position_source_check" CHECK ("closure_votes"."position_source" in ('simulated', 'gps'))
);
--> statement-breakpoint
CREATE TABLE "road_closures" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "road_closures_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"reported_by" uuid NOT NULL,
	"source" text DEFAULT 'community' NOT NULL,
	"category" text NOT NULL,
	"description" text NOT NULL,
	"status" text DEFAULT 'candidate' NOT NULL,
	"on_site_report" boolean DEFAULT false NOT NULL,
	"position_source" text DEFAULT 'simulated' NOT NULL,
	"estimated_hours" integer,
	"confirm_score" integer DEFAULT 0 NOT NULL,
	"deny_score" integer DEFAULT 0 NOT NULL,
	"review_note" text,
	"resolved_by" uuid,
	"resolved_at" timestamp with time zone,
	"confirmed_at" timestamp with time zone,
	"last_confirmed_at" timestamp with time zone,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "road_closures_source_check" CHECK ("road_closures"."source" in ('community', 'admin')),
	CONSTRAINT "road_closures_category_check" CHECK ("road_closures"."category" in ('obra', 'evento', 'inundacion', 'dano', 'otro')),
	CONSTRAINT "road_closures_description_check" CHECK (char_length(btrim("road_closures"."description")) between 10 and 500),
	CONSTRAINT "road_closures_status_check" CHECK ("road_closures"."status" in ('candidate', 'provisional', 'confirmed', 'expired', 'reopened', 'rejected')),
	CONSTRAINT "road_closures_position_source_check" CHECK ("road_closures"."position_source" in ('simulated', 'gps')),
	CONSTRAINT "road_closures_estimated_hours_check" CHECK ("road_closures"."estimated_hours" is null or "road_closures"."estimated_hours" between 1 and 720),
	CONSTRAINT "road_closures_scores_check" CHECK ("road_closures"."confirm_score" >= 0 and "road_closures"."deny_score" >= 0),
	CONSTRAINT "road_closures_review_note_check" CHECK ("road_closures"."review_note" is null or char_length("road_closures"."review_note") <= 500),
	CONSTRAINT "road_closures_expires_check" CHECK ("road_closures"."expires_at" > "road_closures"."created_at")
);
--> statement-breakpoint
ALTER TABLE "closure_segments" ADD CONSTRAINT "closure_segments_closure_id_road_closures_id_fk" FOREIGN KEY ("closure_id") REFERENCES "public"."road_closures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "closure_votes" ADD CONSTRAINT "closure_votes_closure_id_road_closures_id_fk" FOREIGN KEY ("closure_id") REFERENCES "public"."road_closures"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "closure_votes" ADD CONSTRAINT "closure_votes_voter_id_users_id_fk" FOREIGN KEY ("voter_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "road_closures" ADD CONSTRAINT "road_closures_reported_by_users_id_fk" FOREIGN KEY ("reported_by") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "road_closures" ADD CONSTRAINT "road_closures_resolved_by_users_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "closure_segments_segment_key_idx" ON "closure_segments" USING btree ("segment_key");--> statement-breakpoint
CREATE INDEX "closure_votes_voter_id_idx" ON "closure_votes" USING btree ("voter_id");--> statement-breakpoint
CREATE INDEX "road_closures_reported_by_idx" ON "road_closures" USING btree ("reported_by");--> statement-breakpoint
CREATE INDEX "road_closures_resolved_by_idx" ON "road_closures" USING btree ("resolved_by");--> statement-breakpoint
CREATE INDEX "road_closures_open_idx" ON "road_closures" USING btree ("expires_at") WHERE "road_closures"."status" in ('candidate', 'provisional', 'confirmed');