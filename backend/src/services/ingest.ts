import { pool } from '../db/pool.js';
import { embedText } from './gemini.js';
import { chunkText, type TextChunk } from './chunking.js';

export async function saveChunks(materialId: string, sourceChunks: TextChunk[]) {
  const normalized = sourceChunks.flatMap(c => c.timestampStart === undefined ? chunkText(c.content) : [{content:c.content,timestampStart:c.timestampStart,timestampEnd:c.timestampEnd}]);
  for (let i=0;i<normalized.length;i++) {
    const chunk = normalized[i];
    const embedding = await embedText(chunk.content);
    await pool.query(
      `INSERT INTO material_chunks(material_id,chunk_index,content,embedding,timestamp_start,timestamp_end)
       VALUES($1,$2,$3,$4::vector,$5,$6)`,
      [materialId,i,chunk.content,`[${embedding.join(',')}]`,chunk.timestampStart ?? null,chunk.timestampEnd ?? null]
    );
  }
}
