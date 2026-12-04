
import { Router } from 'express';
import { pool } from '../db/pool.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { randomUUID } from 'node:crypto';

import {
  extractDocument,
  extractVideoWithGemini
} from '../services/extract.js';

import { saveChunks } from '../services/ingest.js';

const router = Router();

const uploadDir = path.resolve(
  process.env.UPLOAD_DIR || './uploads'
);

await fs.mkdir(uploadDir, { recursive: true });

const allowedExtensions = [
  '.pdf',
  '.docx',
  '.txt',
  '.mp4',
  '.mov',
  '.webm',
  '.mkv'
];

const videoExtensions = [
  '.mp4',
  '.mov',
  '.webm',
  '.mkv'
];

const mimeTypes: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.pdf': 'application/pdf',
  '.docx':
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain'
};

// MULTER CONFIGURATION

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, uploadDir);
  },

  filename: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();

    callback(
      null,
      `${randomUUID()}${extension}`
    );
  }
});

const upload = multer({
  storage,

  limits: {
    fileSize: 100 * 1024 * 1024
  },

  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();

    if (!allowedExtensions.includes(extension)) {
      return callback(
        new Error(
          'Unsupported file format. Upload PDF, DOCX, TXT or a supported video.'
        )
      );
    }

    callback(null, true);
  }
});

// GET ALL MATERIALS

router.get('/', async (_req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT
        id,
        name,
        material_type AS type,
        status,
        created_at
      FROM materials
      ORDER BY created_at DESC
    `);

    return res.status(200).json(result.rows);

  } catch (error) {
    next(error);
  }
});

// UPLOAD AND PROCESS MATERIAL

router.post(
  '/upload',
  upload.single('file'),
  async (req, res) => {

    let materialId: string | null = null;

    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'Please select a file.'
        });
      }

      const file = req.file;

      const extension = path.extname(
        file.originalname
      ).toLowerCase();

      const isVideo = videoExtensions.includes(extension);

      const materialType = isVideo
        ? 'video'
        : 'document';

      const mimeType =
        file.mimetype &&
        file.mimetype !== 'application/octet-stream'
          ? file.mimetype
          : mimeTypes[extension];

      if (!mimeType) {
        throw new Error('Could not determine file MIME type.');
      }

      // Generate material UUID
      const newMaterialId = randomUUID();

      // Insert material into Neon
      const result = await pool.query(
        `INSERT INTO materials (
          id,
          name,
          mime_type,
          material_type,
          status,
          storage_path
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING
          id,
          name,
          material_type AS type,
          status,
          created_at`,
        [
          newMaterialId,
          file.originalname,
          mimeType,
          materialType,
          'processing',
          file.path
        ]
      );

      materialId = String(result.rows[0].id);

      // Extract content
      const chunks = isVideo
        ? await extractVideoWithGemini(file.path, mimeType)
        : await extractDocument(file.path, mimeType);

      if (!chunks || chunks.length === 0) {
        throw new Error(
          'No readable content was found in this file.'
        );
      }

      if (!materialId) {
        throw new Error('Material ID was not generated.');
      }

      // Generate embeddings and save chunks
      await saveChunks(materialId, chunks);

      // Update status
      const updated = await pool.query(
        `UPDATE materials
         SET status = $1
         WHERE id = $2
         RETURNING
           id,
           name,
           material_type AS type,
           status,
           created_at`,
        ['ready', materialId]
      );

      return res.status(201).json({
        success: true,
        message: 'Material uploaded and processed successfully.',
        material: updated.rows[0]
      });

    } catch (error) {
      console.error('Material upload error:', error);

      if (materialId) {
        await pool.query(
          `UPDATE materials
           SET status = $1
           WHERE id = $2`,
          ['failed', materialId]
        ).catch(console.error);
      }

      // Remove uploaded file if processing failed
      if (req.file) {
        await fs.unlink(req.file.path).catch(() => {});
      }

      return res.status(500).json({
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Material upload or processing failed.'
      });
    }
  }
);

// DELETE MATERIAL AND ASSOCIATED CHUNKS

router.delete('/:id', async (req, res, next) => {
  let client;

  try {
    client = await pool.connect();

    const materialId = req.params.id;

    await client.query('BEGIN');

    const result = await client.query(
      `SELECT id, storage_path
       FROM materials
       WHERE id = $1`,
      [materialId]
    );

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');

      return res.status(404).json({
        success: false,
        error: 'Material not found.'
      });
    }

    const material = result.rows[0];

    // ON DELETE CASCADE removes associated chunks
    await client.query(
      'DELETE FROM materials WHERE id = $1',
      [materialId]
    );

    await client.query('COMMIT');

    // Delete physical file
    if (material.storage_path) {
      const filePath = path.resolve(
        uploadDir,
        path.basename(material.storage_path)
      );

      if (filePath.startsWith(uploadDir + path.sep)) {
        await fs.unlink(filePath).catch((error) => {
          if (error.code !== 'ENOENT') {
            console.error('File deletion error:', error);
          }
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Material deleted successfully.'
    });

  } catch (error) {
    if (client) {
      await client.query('ROLLBACK').catch(() => {});
    }

    next(error);

  } finally {
    client?.release();
  }
});

export default router;
