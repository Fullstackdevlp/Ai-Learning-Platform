
import { GoogleGenAI } from '@google/genai';

const key = process.env.GEMINI_API_KEY;

if (!key) {
  throw new Error('GEMINI_API_KEY is missing');
}

const genAI = new GoogleGenAI({ apiKey: key });

export async function embedText(text: string): Promise<number[]> {
  const result = await genAI.models.embedContent({
    model: 'gemini-embedding-001',
    contents: text,
    config: {
      outputDimensionality: 768
    }
  });

  const values = result.embeddings?.[0]?.values;

  if (!values || values.length !== 768) {
    throw new Error('Invalid embedding returned by Gemini');
  }

  return values;
}

export async function answerWithContext(
  question: string,
  context: string
): Promise<string> {
  const prompt = `
You are LearnFlow, a helpful learning tutor.

Rules:
- Answer using ONLY the supplied course context.
- Never invent facts.
- If the answer is missing, say you could not find enough information in the uploaded materials.
- Explain clearly and simply.

COURSE CONTEXT:
${context}

STUDENT QUESTION:
${question}
`;

  const result = await genAI.models.generateContent({
    model: 'gemini-3.8-flash',
    contents: prompt
  });

  return result.text || 'I could not generate an answer.';
}
