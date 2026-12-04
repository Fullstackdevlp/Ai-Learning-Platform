export type TextChunk = { content: string; timestampStart?: number; timestampEnd?: number };
export function chunkText(text: string, size = 900, overlap = 140): TextChunk[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const chunks: TextChunk[] = [];
  let start = 0;
  while (start < clean.length) {
    const end = Math.min(start + size, clean.length);
    chunks.push({ content: clean.slice(start, end) });
    if (end === clean.length) break;
    start = Math.max(0, end - overlap);
  }
  return chunks;
}
