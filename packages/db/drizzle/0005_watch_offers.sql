ALTER TABLE "movie" ADD COLUMN "watch_offers" jsonb;--> statement-breakpoint
-- The films already in the cache are asked again to TMDB, each the next time it is needed.
UPDATE "movie" SET "refreshed_at" = '1970-01-01';
