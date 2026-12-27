CREATE TABLE "inspections" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "inspections_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"listing_id" bigint NOT NULL,
	"buyer_id" text NOT NULL,
	"seller_id" text NOT NULL,
	"date" date NOT NULL,
	"hour" smallint NOT NULL,
	"contact_name" text NOT NULL,
	"contact_phone" text NOT NULL,
	"note" text,
	"status" text DEFAULT 'requested' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inspections_status" CHECK ("inspections"."status" in ('requested', 'confirmed', 'declined', 'cancelled')),
	CONSTRAINT "inspections_hour" CHECK ("inspections"."hour" between 0 and 23),
	CONSTRAINT "inspections_note_length" CHECK ("inspections"."note" is null or char_length("inspections"."note") <= 500),
	CONSTRAINT "inspections_two_people" CHECK ("inspections"."buyer_id" <> "inspections"."seller_id")
);
--> statement-breakpoint
CREATE TABLE "listings" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "listings_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"seller_id" text NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"category" text NOT NULL,
	"property_type" text NOT NULL,
	"price" bigint NOT NULL,
	"price_unit" text NOT NULL,
	"negotiable" boolean DEFAULT false NOT NULL,
	"city" text NOT NULL,
	"area" text NOT NULL,
	"address" text,
	"estate" text,
	"bedrooms" smallint,
	"bathrooms" smallint,
	"toilets" smallint,
	"parking" smallint,
	"size_sqm" double precision,
	"plots" double precision,
	"furnishing" text,
	"condition" text,
	"document" text,
	"facilities" text[] DEFAULT '{}'::text[] NOT NULL,
	"agent_fee" bigint,
	"caution_fee" bigint,
	"service_charge" bigint,
	"description" text NOT NULL,
	"images" text[] DEFAULT '{}'::text[] NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"inspection_days" smallint[] DEFAULT '{1,2,3,4,5,6}'::smallint[] NOT NULL,
	"inspection_from" smallint DEFAULT 10 NOT NULL,
	"inspection_to" smallint DEFAULT 16 NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"rejection_reason" text,
	"tier" text,
	"views" integer DEFAULT 0 NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "listings_category" CHECK ("listings"."category" in ('houses-apartments-for-rent', 'houses-apartments-for-sale', 'land-plots-for-sale', 'land-plots-for-rent', 'short-let', 'commercial-property-for-rent', 'event-centres-venues')),
	CONSTRAINT "listings_price_unit" CHECK ("listings"."price_unit" in ('total', 'per annum', 'per month', 'per day', 'per plot', 'per sqm')),
	CONSTRAINT "listings_furnishing" CHECK ("listings"."furnishing" is null or "listings"."furnishing" in ('Furnished', 'Semi-Furnished', 'Unfurnished')),
	CONSTRAINT "listings_condition" CHECK ("listings"."condition" is null or "listings"."condition" in ('Newly-Built', 'Renovated', 'Fairly Used', 'Off-Plan')),
	CONSTRAINT "listings_status" CHECK ("listings"."status" in ('pending', 'active', 'unavailable', 'rejected', 'removed')),
	CONSTRAINT "listings_tier" CHECK ("listings"."tier" is null or "listings"."tier" in ('featured', 'top', 'boost')),
	CONSTRAINT "listings_title_length" CHECK (char_length("listings"."title") between 10 and 150),
	CONSTRAINT "listings_description_length" CHECK (char_length("listings"."description") between 30 and 5000),
	CONSTRAINT "listings_price" CHECK ("listings"."price" > 0),
	CONSTRAINT "listings_fees" CHECK (coalesce("listings"."agent_fee", 0) >= 0 and coalesce("listings"."caution_fee", 0) >= 0 and coalesce("listings"."service_charge", 0) >= 0),
	CONSTRAINT "listings_rooms" CHECK (coalesce("listings"."bedrooms", 0) between 0 and 50 and coalesce("listings"."bathrooms", 0) between 0 and 50 and coalesce("listings"."toilets", 0) between 0 and 50 and coalesce("listings"."parking", 0) between 0 and 500),
	CONSTRAINT "listings_size" CHECK (coalesce("listings"."size_sqm", 0) >= 0 and coalesce("listings"."plots", 0) >= 0),
	CONSTRAINT "listings_coordinates" CHECK ("listings"."lat" between -90 and 90 and "listings"."lng" between -180 and 180),
	CONSTRAINT "listings_images" CHECK (cardinality("listings"."images") between 1 and 20),
	CONSTRAINT "listings_inspection_window" CHECK (cardinality("listings"."inspection_days") between 1 and 7 and "listings"."inspection_days" <@ '{0,1,2,3,4,5,6}'::smallint[] and "listings"."inspection_from" between 0 and 23 and "listings"."inspection_to" between 1 and 24 and "listings"."inspection_from" < "listings"."inspection_to"),
	CONSTRAINT "listings_published" CHECK ("listings"."status" <> 'active' or "listings"."published_at" is not null)
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "messages_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"thread_id" bigint NOT NULL,
	"sender_id" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "messages_body_length" CHECK (char_length("messages"."body") between 1 and 4000)
);
--> statement-breakpoint
CREATE TABLE "places" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "places_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"label" text NOT NULL,
	"name" text NOT NULL,
	"city" text NOT NULL,
	"area" text,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "places_label" CHECK ("places"."label" in ('Church', 'Mosque', 'Work', 'School', 'Family', 'Gym', 'Other')),
	CONSTRAINT "places_name_length" CHECK (char_length("places"."name") between 1 and 80),
	CONSTRAINT "places_coordinates" CHECK ("places"."lat" between -90 and 90 and "places"."lng" between -180 and 180)
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"email" text,
	"seller_type" text,
	"city" text,
	"bio" text,
	"verified_at" timestamp with time zone,
	"enterprise" boolean DEFAULT false NOT NULL,
	"is_admin" boolean DEFAULT false NOT NULL,
	"banned_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_name_length" CHECK (char_length("profiles"."name") between 2 and 80),
	CONSTRAINT "profiles_seller_type" CHECK ("profiles"."seller_type" is null or "profiles"."seller_type" in ('Agent', 'Developer', 'Owner', 'Company')),
	CONSTRAINT "profiles_bio_length" CHECK ("profiles"."bio" is null or char_length("profiles"."bio") <= 1000)
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "reports_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"listing_id" bigint NOT NULL,
	"reporter_id" text,
	"reason" text NOT NULL,
	"details" text,
	"status" text DEFAULT 'open' NOT NULL,
	"resolved_by" text,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reports_status" CHECK ("reports"."status" in ('open', 'actioned', 'dismissed')),
	CONSTRAINT "reports_reason_length" CHECK (char_length("reports"."reason") between 2 and 80),
	CONSTRAINT "reports_details_length" CHECK ("reports"."details" is null or char_length("reports"."details") <= 1000)
);
--> statement-breakpoint
CREATE TABLE "saved_listings" (
	"user_id" text NOT NULL,
	"listing_id" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saved_listings_user_id_listing_id_pk" PRIMARY KEY("user_id","listing_id")
);
--> statement-breakpoint
CREATE TABLE "threads" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "threads_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"listing_id" bigint NOT NULL,
	"buyer_id" text NOT NULL,
	"seller_id" text NOT NULL,
	"buyer_read_at" timestamp with time zone,
	"seller_read_at" timestamp with time zone,
	"last_message_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "threads_two_people" CHECK ("threads"."buyer_id" <> "threads"."seller_id")
);
--> statement-breakpoint
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_buyer_id_profiles_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_seller_id_profiles_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_seller_id_profiles_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_thread_id_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."threads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_sender_id_profiles_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_profiles_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_resolved_by_profiles_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_listings" ADD CONSTRAINT "saved_listings_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_listings" ADD CONSTRAINT "saved_listings_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "threads" ADD CONSTRAINT "threads_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "threads" ADD CONSTRAINT "threads_buyer_id_profiles_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "threads" ADD CONSTRAINT "threads_seller_id_profiles_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inspections_slot_key" ON "inspections" USING btree ("listing_id","date","hour") WHERE "inspections"."status" in ('requested', 'confirmed');--> statement-breakpoint
CREATE INDEX "inspections_buyer_idx" ON "inspections" USING btree ("buyer_id","date");--> statement-breakpoint
CREATE INDEX "inspections_seller_idx" ON "inspections" USING btree ("seller_id","date");--> statement-breakpoint
CREATE INDEX "listings_browse_idx" ON "listings" USING btree ("city","category","published_at" DESC NULLS LAST) WHERE "listings"."status" = 'active';--> statement-breakpoint
CREATE INDEX "listings_seller_idx" ON "listings" USING btree ("seller_id");--> statement-breakpoint
CREATE INDEX "listings_pending_idx" ON "listings" USING btree ("created_at") WHERE "listings"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "messages_thread_idx" ON "messages" USING btree ("thread_id","created_at");--> statement-breakpoint
CREATE INDEX "places_user_idx" ON "places" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "profiles_phone_key" ON "profiles" USING btree ("phone");--> statement-breakpoint
CREATE UNIQUE INDEX "profiles_email_key" ON "profiles" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX "reports_open_idx" ON "reports" USING btree ("created_at") WHERE "reports"."status" = 'open';--> statement-breakpoint
CREATE INDEX "reports_listing_idx" ON "reports" USING btree ("listing_id");--> statement-breakpoint
CREATE INDEX "saved_listings_listing_idx" ON "saved_listings" USING btree ("listing_id");--> statement-breakpoint
CREATE UNIQUE INDEX "threads_listing_buyer_key" ON "threads" USING btree ("listing_id","buyer_id");--> statement-breakpoint
CREATE INDEX "threads_buyer_idx" ON "threads" USING btree ("buyer_id","last_message_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "threads_seller_idx" ON "threads" USING btree ("seller_id","last_message_at" DESC NULLS LAST);