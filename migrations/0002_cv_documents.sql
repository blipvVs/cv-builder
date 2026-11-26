-- 0002 — several encrypted cloud copies per account.
--
-- RETIRED (v0.3, 2026-11-26). The product owner removed encrypted cloud
-- backup entirely: the app and Worker no longer read or write `cv_backups` or
-- `cv_documents`, and `/api/cv*` answers 404. This file is kept only as
-- history and must NOT be applied to the remote database. Do not delete the
-- `cv_documents` table on a database where this file already ran before the
-- removal shipped; it is empty and unread, and dropping it is a separate,
-- deliberate cleanup.
--
-- Original rationale follows.
--
-- Why a composite primary key: the migrated single-copy row is always
-- `id = 'legacy'`, which is the same string for every account. A single-column
-- `id PRIMARY KEY` would make the second account's migration collide. Making
-- `user_id` part of the key also means every lookup has to name the owner, so a
-- cross-account read is a structural impossibility rather than a convention.
--
-- This migration is additive only: `cv_backups` keeps its rows (T4/D10 only
-- marks `migrated_at`), so a Worker rollback still finds the old data. Dropping
-- the table or the column is deliberately left to a later release.
--
-- `ALTER TABLE ... ADD COLUMN` has no `IF NOT EXISTS` in SQLite. Wrangler's
-- `d1_migrations` table records this file, so it runs once per database.
--
-- The CREATE below is not redundant on a deployed database: `cv_backups` is
-- normally created by `ensureAppTables()` on the first Worker request, but a
-- fresh database that only runs `wrangler d1 migrations apply` (CI, a new
-- environment, this local check) would otherwise fail on the ALTER. The shape
-- matches `ensureAppTables()` exactly; `IF NOT EXISTS` makes it a no-op when
-- the table is already there.

CREATE TABLE IF NOT EXISTS cv_backups (
  user_id    TEXT PRIMARY KEY,
  ciphertext TEXT NOT NULL,
  iv         TEXT NOT NULL,
  salt       TEXT NOT NULL,
  version    INTEGER NOT NULL DEFAULT 1,
  name       TEXT,
  updated_at INTEGER NOT NULL
);

ALTER TABLE cv_backups ADD COLUMN migrated_at INTEGER;

CREATE TABLE IF NOT EXISTS cv_documents (
  user_id    TEXT    NOT NULL,
  id         TEXT    NOT NULL,
  ciphertext TEXT    NOT NULL,
  iv         TEXT    NOT NULL,
  salt       TEXT    NOT NULL,
  name       TEXT,
  version    INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS cv_documents_user_updated
  ON cv_documents (user_id, updated_at DESC);

-- Rollback (manual — wrangler D1 migrations are forward-only). Run only after
-- `wrangler d1 export` on the production database, and only after the Worker
-- has been rolled back to a version that does not read cv_documents:
--
--   DROP INDEX IF EXISTS cv_documents_user_updated;
--   DROP TABLE IF EXISTS cv_documents;
--   ALTER TABLE cv_backups DROP COLUMN migrated_at;
--
-- `DROP COLUMN` needs SQLite 3.35+; D1 ships newer, but if the statement is
-- refused, leave `migrated_at` in place — an unused nullable column is harmless
-- to the old code. Do NOT delete cv_backups rows: T4 never deletes them, so
-- there is nothing to restore there.
