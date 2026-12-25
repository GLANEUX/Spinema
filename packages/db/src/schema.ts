/**
 * Database schema. The Better Auth tables (user, session, account, verification,
 * rate_limit) follow what its Drizzle adapter expects for the options in
 * apps/api/src/auth.ts; the Spinema tables come after. See docs/comptes.md.
 */
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

// --- Better Auth ---

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at')
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
  /** Pseudo, lowercased by the username plugin (unique whatever the case). */
  username: text('username').unique(),
  /** Pseudo as typed. */
  displayUsername: text('display_username'),
  /** `YYYY-MM-DD`, private: only the computed age is ever shown. */
  birthDate: text('birth_date').notNull(),
});

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at').notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .$onUpdate(() => new Date())
      .notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (table) => [index('session_userId_idx').on(table.userId)],
);

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at'),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index('account_userId_idx').on(table.userId)],
);

export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index('verification_identifier_idx').on(table.identifier)],
);

export const rateLimit = pgTable('rate_limit', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  count: integer('count').notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
});

// --- Spinema ---

export const spaceKind = pgEnum('space_kind', ['personal', 'salon']);

/** Personal space (one per user, created at sign-up) or salon. Deleted with its owner. */
export const space = pgTable(
  'space',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    kind: spaceKind('kind').notNull(),
    name: text('name').notNull(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('space_owner_idx').on(table.ownerId),
    uniqueIndex('space_one_personal_per_owner')
      .on(table.ownerId)
      .where(sql`kind = 'personal'`),
  ],
);

/** `blocker` blocked `blocked`: no invitation, no finding by pseudo. */
export const block = pgTable(
  'block',
  {
    blockerId: text('blocker_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    blockedId: text('blocked_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.blockerId, table.blockedId] }),
    index('block_blocked_idx').on(table.blockedId),
  ],
);

// --- Films (step 4) ---

export const certification = pgEnum('certification', ['TP', '10', '12', '16', '18']);

/**
 * TMDB cache: what the app shows of a film, refreshed when older than a week (apps/api/src/films.ts).
 * Lists point here, so a listed film is always known.
 */
export const movie = pgTable('movie', {
  tmdbId: integer('tmdb_id').primaryKey(),
  title: text('title').notNull(),
  originalTitle: text('original_title').notNull(),
  releaseDate: date('release_date'),
  year: integer('year'),
  posterPath: text('poster_path'),
  backdropPath: text('backdrop_path'),
  runtime: integer('runtime'),
  genres: integer('genres')
    .array()
    .notNull()
    .default(sql`'{}'`),
  overview: text('overview').notNull().default(''),
  voteAverage: real('vote_average'),
  originalLanguage: text('original_language'),
  countries: text('countries')
    .array()
    .notNull()
    .default(sql`'{}'`),
  directors: jsonb('directors').$type<{ id: number; name: string }[]>().notNull().default([]),
  cast: jsonb('cast')
    .$type<{ id: number; name: string; character: string }[]>()
    .notNull()
    .default([]),
  /** null = not rated: shown to adults only. */
  certification: certification('certification'),
  trailerYoutubeKey: text('trailer_youtube_key'),
  /** Where to watch it in France (JustWatch, through TMDB); null = TMDB did not say. */
  watchOffers: jsonb('watch_offers').$type<
    {
      id: number;
      name: string;
      logoPath: string | null;
      kinds: ('abonnement' | 'gratuit' | 'pub' | 'location' | 'achat')[];
    }[]
  >(),
  /** Films TMDB recommends after this one, the closest first; null = TMDB did not say. */
  recommended: integer('recommended').array(),
  refreshedAt: timestamp('refreshed_at').notNull(),
});

/** A film in a space's « À voir » (personal space: my list; salon: the shared list). */
export const libraryItem = pgTable(
  'library_item',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    spaceId: uuid('space_id')
      .notNull()
      .references(() => space.id, { onDelete: 'cascade' }),
    tmdbId: integer('tmdb_id')
      .notNull()
      .references(() => movie.tmdbId),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('library_item_space_film').on(table.spaceId, table.tmdbId)],
);

/** Who added a film to a list: the « ajouté par » badges of a salon. */
export const libraryAdder = pgTable(
  'library_adder',
  {
    libraryItemId: uuid('library_item_id')
      .notNull()
      .references(() => libraryItem.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    addedAt: timestamp('added_at').defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.libraryItemId, table.userId] }),
    index('library_adder_user_idx').on(table.userId),
  ],
);

// --- Collections and seen films (step 5) ---

/** Films a person has seen: one yes per person, the same in every space (PLAN.md « Vu »). */
export const watched = pgTable(
  'watched',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    tmdbId: integer('tmdb_id')
      .notNull()
      .references(() => movie.tmdbId),
    watchedAt: timestamp('watched_at').defaultNow().notNull(),
    /** « J'ai aimé » or « Pas pour moi »; null = not said. « Pour toi » learns from it. */
    liked: boolean('liked'),
    /** 'app' for now; Letterboxd later (PLAN.md §3). */
    source: text('source').notNull().default('app'),
  },
  (table) => [primaryKey({ columns: [table.userId, table.tmdbId] })],
);

/** A named box of films in a space (« DVD », « Soirée horreur »…). */
export const collection = pgTable(
  'collection',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    spaceId: uuid('space_id')
      .notNull()
      .references(() => space.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    createdBy: text('created_by')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('collection_space_name').on(table.spaceId, sql`lower(${table.name})`)],
);

/** A film in a collection; it need not be in the space's « À voir ». */
export const collectionItem = pgTable(
  'collection_item',
  {
    collectionId: uuid('collection_id')
      .notNull()
      .references(() => collection.id, { onDelete: 'cascade' }),
    tmdbId: integer('tmdb_id')
      .notNull()
      .references(() => movie.tmdbId),
    addedAt: timestamp('added_at').defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.collectionId, table.tmdbId] })],
);

// --- Slot machine (step 6) ---

/**
 * « À l'affiche »: the film a space accepted from the machine, one per space. Accepting another
 * replaces it; it leaves when someone saw it or ejects it (PLAN.md « Résultat »).
 */
export const nowShowing = pgTable('now_showing', {
  spaceId: uuid('space_id')
    .primaryKey()
    .references(() => space.id, { onDelete: 'cascade' }),
  tmdbId: integer('tmdb_id')
    .notNull()
    .references(() => movie.tmdbId),
  acceptedAt: timestamp('accepted_at').defaultNow().notNull(),
});
