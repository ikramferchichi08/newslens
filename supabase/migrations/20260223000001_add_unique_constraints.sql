ALTER TABLE sources ADD CONSTRAINT sources_name_unique UNIQUE (name);
ALTER TABLE articles ADD CONSTRAINT articles_gkg_record_id_unique UNIQUE (gkg_record_id);
