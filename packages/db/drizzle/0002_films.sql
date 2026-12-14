CREATE TYPE "public"."certification" AS ENUM('TP', '10', '12', '16', '18');--> statement-breakpoint
CREATE TABLE "library_adder" (
	"library_item_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"added_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "library_adder_library_item_id_user_id_pk" PRIMARY KEY("library_item_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "library_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"space_id" uuid NOT NULL,
	"tmdb_id" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "movie" (
	"tmdb_id" integer PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"original_title" text NOT NULL,
	"release_date" date,
	"year" integer,
	"poster_path" text,
	"backdrop_path" text,
	"runtime" integer,
	"genres" integer[] DEFAULT '{}' NOT NULL,
	"overview" text DEFAULT '' NOT NULL,
	"vote_average" real,
	"original_language" text,
	"countries" text[] DEFAULT '{}' NOT NULL,
	"directors" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"cast" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"certification" "certification",
	"trailer_youtube_key" text,
	"refreshed_at" timestamp NOT NULL
);
--> statement-breakpoint
ALTER TABLE "library_adder" ADD CONSTRAINT "library_adder_library_item_id_library_item_id_fk" FOREIGN KEY ("library_item_id") REFERENCES "public"."library_item"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_adder" ADD CONSTRAINT "library_adder_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_item" ADD CONSTRAINT "library_item_space_id_space_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."space"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_item" ADD CONSTRAINT "library_item_tmdb_id_movie_tmdb_id_fk" FOREIGN KEY ("tmdb_id") REFERENCES "public"."movie"("tmdb_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "library_adder_user_idx" ON "library_adder" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "library_item_space_film" ON "library_item" USING btree ("space_id","tmdb_id");