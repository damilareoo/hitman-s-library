-- 035: one free use of each Pro feature, per account, for good.
-- subject is what the try was spent on: the Refine query, or the site id for
-- History and Watch. Using the same subject again stays free. Re-runnable.
CREATE TABLE IF NOT EXISTS pro_tries (
  user_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  feature  text NOT NULL CHECK (feature IN ('refine', 'history', 'watch')),
  subject  text NOT NULL,
  used_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, feature)
);
