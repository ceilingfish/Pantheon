// The source of truth for the database schema. Export tables from here, then run
// `pnpm db:generate` to create a migration and `pnpm db:migrate` to apply it.
// https://orm.drizzle.team/docs/sql-schema-declaration
import {
  type AnyPgColumn,
  customType,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { MonsterStats } from "../monsters/stats";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const monsters = pgTable("monsters", {
  id: uuid().primaryKey(),
  // These stay null until the AI has answered the first message.
  name: text(),
  biography: text(),
  stats: jsonb().$type<MonsterStats>(),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const participant = pgEnum("participant", ["user", "system"]);

/** The conversation: what the user said, and summaries of what changed. */
export const monsterPrompts = pgTable(
  "monster_prompts",
  {
    id: uuid().primaryKey().defaultRandom(),
    monsterId: uuid("monster_id")
      .notNull()
      .references(() => monsters.id, { onDelete: "cascade" }),
    participant: participant().notNull(),
    text: text().notNull(),
    // Set on system rows. Unique, so retrying a prompt can't apply it twice.
    replyTo: uuid("reply_to")
      .unique()
      .references((): AnyPgColumn => monsterPrompts.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (table) => [index().on(table.monsterId, table.createdAt)],
);

/** Pictures the user attached to a prompt for the monster to look like. */
export const promptImages = pgTable(
  "monster_prompt_images",
  {
    id: uuid().primaryKey().defaultRandom(),
    promptId: uuid("prompt_id")
      .notNull()
      .references(() => monsterPrompts.id, { onDelete: "cascade" }),
    position: integer().notNull(),
    mediaType: text("media_type").notNull(),
    data: bytea().notNull(),
  },
  (table) => [index().on(table.promptId)],
);

export const imageStatus = pgEnum("image_status", ["pending", "ready", "failed"]);

export const monsterImages = pgTable(
  "monster_images",
  {
    id: uuid().primaryKey().defaultRandom(),
    monsterId: uuid("monster_id")
      .notNull()
      .references(() => monsters.id, { onDelete: "cascade" }),
    status: imageStatus().notNull().default("pending"),
    /** The prompt that asked for it, whose attached pictures it should follow. */
    promptId: uuid("prompt_id").references(() => monsterPrompts.id, {
      onDelete: "set null",
    }),
    /** What the monster looks like in this picture. */
    description: text().notNull(),
    /** The picture this one is an edit of, if it isn't a fresh drawing. */
    editOf: uuid("edit_of").references((): AnyPgColumn => monsterImages.id, {
      onDelete: "set null",
    }),
    mediaType: text("media_type"),
    data: bytea(),
    /** When painting last began, to spot paintings a server restart cut off. */
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: createdAt(),
  },
  (table) => [index().on(table.monsterId, table.createdAt)],
);
