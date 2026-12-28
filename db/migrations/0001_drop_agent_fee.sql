ALTER TABLE "listings" DROP CONSTRAINT "listings_fees";--> statement-breakpoint
ALTER TABLE "listings" DROP COLUMN "agent_fee";--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_fees" CHECK (coalesce("listings"."caution_fee", 0) >= 0 and coalesce("listings"."service_charge", 0) >= 0);