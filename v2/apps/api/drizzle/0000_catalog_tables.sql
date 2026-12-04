CREATE TABLE "categories" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"tone" text NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "categories_id_check" CHECK ("categories"."id" ~ '^[a-z0-9_]+$'),
	CONSTRAINT "categories_tone_check" CHECK ("categories"."tone" in ('food', 'sport', 'library', 'culture', 'academic')),
	CONSTRAINT "categories_name_check" CHECK (char_length(btrim("categories"."name")) > 0)
);
--> statement-breakpoint
CREATE TABLE "place_categories" (
	"place_id" text NOT NULL,
	"category_id" text NOT NULL,
	CONSTRAINT "place_categories_place_id_category_id_pk" PRIMARY KEY("place_id","category_id")
);
--> statement-breakpoint
CREATE TABLE "places" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"description" text,
	"official" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "places_id_check" CHECK ("places"."id" ~ '^[A-Za-z0-9][A-Za-z0-9_-]*$'),
	CONSTRAINT "places_kind_check" CHECK ("places"."kind" in ('building', 'space')),
	CONSTRAINT "places_name_check" CHECK (char_length(btrim("places"."name")) > 0)
);
--> statement-breakpoint
CREATE TABLE "route_stops" (
	"route_id" bigint NOT NULL,
	"place_id" text NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "route_stops_route_id_position_pk" PRIMARY KEY("route_id","position"),
	CONSTRAINT "route_stops_place_unique" UNIQUE("route_id","place_id"),
	CONSTRAINT "route_stops_position_check" CHECK ("route_stops"."position" >= 0)
);
--> statement-breakpoint
CREATE TABLE "routes" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "routes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"description" text,
	"published" boolean DEFAULT false NOT NULL,
	"image_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "routes_name_check" CHECK (char_length(btrim("routes"."name")) > 0),
	CONSTRAINT "routes_image_url_check" CHECK ("routes"."image_url" is null or char_length(btrim("routes"."image_url")) > 0)
);
--> statement-breakpoint
ALTER TABLE "place_categories" ADD CONSTRAINT "place_categories_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "place_categories" ADD CONSTRAINT "place_categories_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route_stops" ADD CONSTRAINT "route_stops_route_id_routes_id_fk" FOREIGN KEY ("route_id") REFERENCES "public"."routes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route_stops" ADD CONSTRAINT "route_stops_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "place_categories_category_id_idx" ON "place_categories" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "route_stops_place_id_idx" ON "route_stops" USING btree ("place_id");--> statement-breakpoint
CREATE INDEX "routes_published_idx" ON "routes" USING btree ("id") WHERE "routes"."published";