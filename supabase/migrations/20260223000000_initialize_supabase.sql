-- The news source (outlet)
CREATE TABLE sources (
  id          SERIAL PRIMARY KEY,
  name        TEXT UNIQUE NOT NULL  -- SourceCommonName e.g. "bbc.co.uk"
);

-- One row per article per 15-min batch
CREATE TABLE articles (
  id                  SERIAL PRIMARY KEY,
  source_id           INT REFERENCES sources(id),
  gkg_record_id       TEXT UNIQUE NOT NULL,  -- GKGRECORDID, prevents duplicates on re-run
  url                 TEXT NOT NULL,          -- DocumentIdentifier
  published_at        TIMESTAMPTZ,            -- parsed from DATE field
  tone_score          FLOAT,                  -- V2Tone[0] overall tone
  positive_score      FLOAT,                  -- V2Tone[1]
  negative_score      FLOAT,                  -- V2Tone[2]
  fetched_at          TIMESTAMPTZ DEFAULT NOW()
);

-- Themes per article (KILL, TERROR, SANCTIONS etc.)
CREATE TABLE article_themes (
  id          SERIAL PRIMARY KEY,
  article_id  INT REFERENCES articles(id) ON DELETE CASCADE,
  theme       TEXT NOT NULL
);

-- Persons mentioned per article
CREATE TABLE article_persons (
  id          SERIAL PRIMARY KEY,
  article_id  INT REFERENCES articles(id) ON DELETE CASCADE,
  person      TEXT NOT NULL
);

-- Organizations mentioned per article
CREATE TABLE article_organizations (
  id          SERIAL PRIMARY KEY,
  article_id  INT REFERENCES articles(id) ON DELETE CASCADE,
  organization TEXT NOT NULL
);
