ALTER TABLE "listings" DROP CONSTRAINT "listings_fees";--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "agent_fee_percent" double precision;--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_fees" CHECK (coalesce("listings"."agent_fee_percent", 0) between 0 and 100 and coalesce("listings"."caution_fee", 0) >= 0 and coalesce("listings"."service_charge", 0) >= 0);