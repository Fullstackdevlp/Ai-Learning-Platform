CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS materials (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  material_type TEXT NOT NULL CHECK (material_type IN ('video','document')),
  status TEXT NOT NULL DEFAULT 'processing',
  storage_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS material_chunks (
  id BIGSERIAL PRIMARY KEY,
  material_id UUID NOT NULL REFERENCES materials(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding VECTOR(768) NOT NULL,
  timestamp_start REAL,
  timestamp_end REAL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS material_chunks_material_id_idx ON material_chunks(material_id);
CREATE INDEX IF NOT EXISTS material_chunks_embedding_idx
  ON material_chunks USING hnsw (embedding vector_cosine_ops);
