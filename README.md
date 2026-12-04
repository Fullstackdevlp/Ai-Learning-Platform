# LearnFlow AI — RAG Learning Platform

A starter monorepo for an AI-powered learning platform. Tutors upload lecture videos and documents; students ask questions grounded in those materials.

## Architecture
- `frontend/`: Next.js App Router + TypeScript + Tailwind UI
- `backend/`: Express API, Gemini, Neon PostgreSQL + pgvector
- Video ingestion: Gemini multimodal video understanding, producing timestamped transcript segments
- Document ingestion: PDF, DOCX and TXT extraction
- RAG: chunk -> Gemini embedding -> pgvector similarity search -> Gemini grounded answer

## Prerequisites
- Node.js 20+
- Neon PostgreSQL database
- Gemini API key
- `ffmpeg` is optional for future audio/video preprocessing extensions

## Setup
1. Create a Neon project and run `backend/src/db/schema.sql` in the Neon SQL Editor.
2. Copy `backend/.env.example` to `backend/.env` and add `GEMINI_API_KEY` and `DATABASE_URL`.
3. Copy `frontend/.env.example` to `frontend/.env.local`.
4. In one terminal:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
5. In another terminal:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
6. Open `http://localhost:3000`.

## Current starter scope
- Responsive learning workspace UI with library, upload area and AI tutor chat
- Upload endpoint for PDF, DOCX, TXT and common video formats
- Text extraction for PDF/DOCX/TXT
- Gemini video analysis into timestamped transcript segments
- Embedding and vector storage in Neon pgvector
- RAG question-answer endpoint returning source references

## Important implementation notes
- No login/signup is included, as requested. Anyone who can access the deployed app can upload content and query it. Do not upload private student or institutional data until access control is added.
- Large video uploads may exceed serverless request limits. Deploy the Express API on a Node hosting service with persistent upload handling, or use direct-to-object-storage uploads. Vercel is suitable for the Next.js frontend; do not assume a long-running Express server and large multipart uploads will work as a standard Vercel deployment.
- Gemini video support and supported file sizes/processing limits can change. For production, check current Gemini API limits and use asynchronous processing/queues for long videos.
- This is a learning-project foundation, not a production-hardened system. Add file validation/scanning, quotas, rate limiting, background jobs, storage lifecycle rules, and authorization before real deployment.
