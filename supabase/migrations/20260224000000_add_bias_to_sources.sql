-- Add bias and factuality columns to sources table
ALTER TABLE sources ADD COLUMN IF NOT EXISTS bias_score FLOAT;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS factuality_score FLOAT;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS url TEXT;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS country TEXT;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS language TEXT;
ALTER TABLE sources ADD COLUMN IF NOT EXISTS category TEXT;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_sources_bias_score ON sources(bias_score);
