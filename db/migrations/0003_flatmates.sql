CREATE TABLE "flatmate_contacts" (
	"post_id" bigint NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "flatmate_contacts_post_id_user_id_pk" PRIMARY KEY("post_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "flatmate_posts" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "flatmate_posts_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"city" text NOT NULL,
	"area" text,
	"campus" text,
	"space" text NOT NULL,
	"rent" bigint NOT NULL,
	"rent_unit" text NOT NULL,
	"move_in" date,
	"gender" text NOT NULL,
	"wanted_gender" text NOT NULL,
	"occupation" text NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"about" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"bumped_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone DEFAULT now() + interval '30 days' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "flatmate_posts_kind" CHECK ("flatmate_posts"."kind" in ('offer', 'seek')),
	CONSTRAINT "flatmate_posts_space" CHECK ("flatmate_posts"."space" in ('room', 'bedspace', 'flat', 'any')),
	CONSTRAINT "flatmate_posts_offer" CHECK ("flatmate_posts"."kind" <> 'offer' or ("flatmate_posts"."space" in ('room', 'bedspace') and "flatmate_posts"."area" is not null)),
	CONSTRAINT "flatmate_posts_rent_unit" CHECK ("flatmate_posts"."rent_unit" in ('per annum', 'per month')),
	CONSTRAINT "flatmate_posts_gender" CHECK ("flatmate_posts"."gender" in ('male', 'female')),
	CONSTRAINT "flatmate_posts_wanted_gender" CHECK ("flatmate_posts"."wanted_gender" in ('male', 'female', 'any')),
	CONSTRAINT "flatmate_posts_occupation" CHECK ("flatmate_posts"."occupation" in ('student', 'working', 'corper', 'other')),
	CONSTRAINT "flatmate_posts_status" CHECK ("flatmate_posts"."status" in ('active', 'closed', 'removed')),
	CONSTRAINT "flatmate_posts_rent" CHECK ("flatmate_posts"."rent" between 1000 and 100000000),
	CONSTRAINT "flatmate_posts_about_length" CHECK (char_length("flatmate_posts"."about") between 30 and 1000),
	CONSTRAINT "flatmate_posts_tags" CHECK (cardinality("flatmate_posts"."tags") <= 8 and "flatmate_posts"."tags" <@ array['Non-smoker', 'Clean and tidy', 'Quiet', 'Early riser', 'Night owl', 'Cooks often', 'Works from home', 'Pet-friendly', 'Furnished', 'Inverter or solar', 'Running water', 'Gated compound']::text[])
);
--> statement-breakpoint
ALTER TABLE "reports" ALTER COLUMN "listing_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "flatmate_post_id" bigint;--> statement-breakpoint
ALTER TABLE "flatmate_contacts" ADD CONSTRAINT "flatmate_contacts_post_id_flatmate_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."flatmate_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flatmate_contacts" ADD CONSTRAINT "flatmate_contacts_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flatmate_posts" ADD CONSTRAINT "flatmate_posts_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "flatmate_contacts_user_idx" ON "flatmate_contacts" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "flatmate_posts_browse_idx" ON "flatmate_posts" USING btree ("city","bumped_at" DESC NULLS LAST) WHERE "flatmate_posts"."status" = 'active';--> statement-breakpoint
CREATE INDEX "flatmate_posts_user_idx" ON "flatmate_posts" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_flatmate_post_id_flatmate_posts_id_fk" FOREIGN KEY ("flatmate_post_id") REFERENCES "public"."flatmate_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reports_flatmate_post_idx" ON "reports" USING btree ("flatmate_post_id");--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_target" CHECK (num_nonnulls("reports"."listing_id", "reports"."flatmate_post_id") = 1);