CREATE TABLE "now_showing" (
	"space_id" uuid PRIMARY KEY NOT NULL,
	"tmdb_id" integer NOT NULL,
	"accepted_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "now_showing" ADD CONSTRAINT "now_showing_space_id_space_id_fk" FOREIGN KEY ("space_id") REFERENCES "public"."space"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "now_showing" ADD CONSTRAINT "now_showing_tmdb_id_movie_tmdb_id_fk" FOREIGN KEY ("tmdb_id") REFERENCES "public"."movie"("tmdb_id") ON DELETE no action ON UPDATE no action;