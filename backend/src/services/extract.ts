
import fs from 'node:fs/promises';
import path from 'node:path';
import pdf from 'pdf-parse';
import mammoth from 'mammoth';
import { GoogleGenAI } from '@google/genai';

import type { TextChunk } from './chunking.js';

// Extract text from PDF, DOCX and TXT documents
export async function extractDocument(
  filePath: string,
  mimeType: string
): Promise<TextChunk[]> {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === '.txt') {
    const content = await fs.readFile(filePath, 'utf8');

    return [{ content }];
  }

  if (ext === '.pdf') {
    const buffer = await fs.readFile(filePath);
    const data = await pdf(buffer);

    if (!data.text.trim()) {
      throw new Error('No readable text found in PDF.');
    }

    return [{ content: data.text }];
  }

  if (ext === '.docx') {
    const data = await mammoth.extractRawText({
      path: filePath
    });

    if (!data.value.trim()) {
      throw new Error('No readable text found in DOCX.');
    }

    return [{ content: data.value }];
  }

  throw new Error(`Unsupported document format: ${mimeType}`);
}

// Extract educational video content using Gemini
export async function extractVideoWithGemini(
  filePath: string,
  mimeType: string
): Promise<TextChunk[]> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is missing');
  }

  const genAI = new GoogleGenAI({
    apiKey
  });

  const bytes = await fs.readFile(filePath);

  if (bytes.length === 0) {
    throw new Error('Uploaded video file is empty.');
  }

  const prompt = `
You are an educational video content extraction assistant.

Analyze the supplied educational video.

Extract meaningful learning segments in chronological order.

Return ONLY a valid JSON array.

Each array item must contain:

{
  "timestampStart": 0,
  "timestampEnd": 60,
  "content": "Detailed explanation of the video content"
}

Rules:
- timestampStart must be the starting time in seconds.
- timestampEnd must be the ending time in seconds.
- Keep segments in chronological order.
- Create segments approximately 30-90 seconds long.
- Include important spoken explanations and visible educational information.
- Preserve the original meaning.
- Do not invent information.
- Do not include Markdown code fences.
- Return an empty array only if no meaningful content can be extracted.
`;

  console.log('Starting video extraction with gemini-3.8-flash');

  const result = await genAI.models.generateContent({
    model: 'gemini-3.8-flash',
    contents: [
      {
        inlineData: {
          data: bytes.toString('base64'),
          mimeType
        }
      },
      {
        text: prompt
      }
    ]
  });

  const raw = result.text
    ?.replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  if (!raw) {
    throw new Error(
      'Gemini returned an empty video extraction response.'
    );
  }

  let parsed: Array<{
    timestampStart: number;
    timestampEnd: number;
    content: string;
  }>;

  try {
    parsed = JSON.parse(raw);
  } catch {
    console.error('Gemini response:', raw);

    throw new Error(
      'Could not parse Gemini video extraction response as JSON.'
    );
  }

  if (!Array.isArray(parsed)) {
    throw new Error('Invalid video extraction response format.');
  }

  const chunks: TextChunk[] = parsed
    .filter(item =>
      typeof item.content === 'string' &&
      item.content.trim().length > 0 &&
      Number.isFinite(item.timestampStart) &&
      Number.isFinite(item.timestampEnd) &&
      item.timestampStart >= 0 &&
      item.timestampEnd > item.timestampStart
    )
    .map(item => ({
      content: item.content.trim(),
      timestampStart: item.timestampStart,
      timestampEnd: item.timestampEnd
    }));

  if (chunks.length === 0) {
    throw new Error(
      'No meaningful learning segments were extracted from the video.'
    );
  }

  console.log(`Video extraction completed: ${chunks.length} segments`);

  return chunks;
}
