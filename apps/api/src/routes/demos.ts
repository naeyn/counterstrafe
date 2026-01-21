import { FastifyInstance } from 'fastify';
import { nanoid } from 'nanoid';
import { db } from '../db/schema.js';
import { saveDemoFile, saveParsedDemo, loadParsedDemo, deleteDemoFiles } from '../services/storage.js';
import { parseDemo } from '../services/parser.js';
import { analyzeDemo } from '../services/analysis.js';
import { detectPatterns } from '../services/patterns.js';
import { analyzeRoles } from '../services/roles.js';
import { analyzeMidRoundDecisions } from '../services/decisions.js';
import type {
  Demo,
  ApiResponse,
  DemoListResponse,
  UploadResponse,
  ParsedDemoResponse,
  DemoAnalysis,
  PatternLibrary,
  RoleAnalysis,
  MidRoundAnalysis,
} from '@counterstrafe/shared';

export async function demoRoutes(app: FastifyInstance) {
  // List all demos
  app.get<{
    Reply: ApiResponse<DemoListResponse>;
  }>('/demos', async (_request, reply) => {
    try {
      const demos = db.prepare(`
        SELECT
          id,
          filename,
          map_name as mapName,
          duration_seconds as durationSeconds,
          tick_rate as tickRate,
          played_at as playedAt,
          uploaded_at as uploadedAt,
          status,
          file_path as filePath,
          parsed_path as parsedPath,
          error_message as errorMessage
        FROM demos
        ORDER BY uploaded_at DESC
      `).all() as Demo[];

      return {
        success: true,
        data: {
          demos,
          total: demos.length,
        },
      };
    } catch (error) {
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch demos',
      });
    }
  });

  // Get single demo details
  app.get<{
    Params: { id: string };
    Reply: ApiResponse<Demo>;
  }>('/demos/:id', async (request, reply) => {
    try {
      const { id } = request.params;

      const demo = db.prepare(`
        SELECT
          id,
          filename,
          map_name as mapName,
          duration_seconds as durationSeconds,
          tick_rate as tickRate,
          played_at as playedAt,
          uploaded_at as uploadedAt,
          status,
          file_path as filePath,
          parsed_path as parsedPath,
          error_message as errorMessage
        FROM demos
        WHERE id = ?
      `).get(id) as Demo | undefined;

      if (!demo) {
        return reply.status(404).send({
          success: false,
          error: 'Demo not found',
        });
      }

      return {
        success: true,
        data: demo,
      };
    } catch (error) {
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch demo',
      });
    }
  });

  // Get parsed demo data for replay
  app.get<{
    Params: { id: string };
    Reply: ApiResponse<ParsedDemoResponse>;
  }>('/demos/:id/parsed', async (request, reply) => {
    try {
      const { id } = request.params;

      const demo = db.prepare(`
        SELECT
          id,
          filename,
          map_name as mapName,
          duration_seconds as durationSeconds,
          tick_rate as tickRate,
          played_at as playedAt,
          uploaded_at as uploadedAt,
          status,
          file_path as filePath,
          parsed_path as parsedPath,
          error_message as errorMessage
        FROM demos
        WHERE id = ?
      `).get(id) as Demo | undefined;

      if (!demo) {
        return reply.status(404).send({
          success: false,
          error: 'Demo not found',
        });
      }

      if (demo.status !== 'ready' || !demo.parsedPath) {
        return reply.status(400).send({
          success: false,
          error: 'Demo not yet parsed',
        });
      }

      const parsed = await loadParsedDemo(demo.parsedPath);

      return {
        success: true,
        data: {
          demo,
          parsed: parsed as ParsedDemoResponse['parsed'],
        },
      };
    } catch (error) {
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to load parsed demo',
      });
    }
  });

  // Upload a new demo
  app.post<{
    Reply: ApiResponse<UploadResponse>;
  }>('/demos/upload', async (request, reply) => {
    try {
      const data = await request.file();

      if (!data) {
        return reply.status(400).send({
          success: false,
          error: 'No file uploaded',
        });
      }

      const filename = data.filename;

      if (!filename.endsWith('.dem')) {
        return reply.status(400).send({
          success: false,
          error: 'Invalid file type. Only .dem files are allowed',
        });
      }

      // Generate demo ID
      const id = nanoid();

      // Read file buffer
      const chunks: Buffer[] = [];
      for await (const chunk of data.file) {
        chunks.push(chunk);
      }
      const fileBuffer = Buffer.concat(chunks);

      // Save file to disk
      const filePath = await saveDemoFile(id, fileBuffer);

      // Create database record
      db.prepare(`
        INSERT INTO demos (id, filename, file_path, status)
        VALUES (?, ?, ?, 'uploaded')
      `).run(id, filename, filePath);

      // Start parsing in background
      parseInBackground(id, filePath);

      return {
        success: true,
        data: {
          id,
          status: 'uploaded',
        },
      };
    } catch (error) {
      console.error('Upload error:', error);
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to upload demo',
      });
    }
  });

  // Delete a demo
  app.delete<{
    Params: { id: string };
    Reply: ApiResponse<{ deleted: boolean }>;
  }>('/demos/:id', async (request, reply) => {
    try {
      const { id } = request.params;

      // Delete from database
      const result = db.prepare('DELETE FROM demos WHERE id = ?').run(id);

      if (result.changes === 0) {
        return reply.status(404).send({
          success: false,
          error: 'Demo not found',
        });
      }

      // Delete files
      await deleteDemoFiles(id);

      return {
        success: true,
        data: { deleted: true },
      };
    } catch (error) {
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete demo',
      });
    }
  });

  // Get demo analysis (player stats, economy, heatmaps)
  app.get<{
    Params: { id: string };
    Reply: ApiResponse<DemoAnalysis>;
  }>('/demos/:id/analysis', async (request, reply) => {
    try {
      const { id } = request.params;

      const demo = db.prepare(`
        SELECT
          id,
          status,
          parsed_path as parsedPath
        FROM demos
        WHERE id = ?
      `).get(id) as { id: string; status: string; parsedPath: string | null } | undefined;

      if (!demo) {
        return reply.status(404).send({
          success: false,
          error: 'Demo not found',
        });
      }

      if (demo.status !== 'ready' || !demo.parsedPath) {
        return reply.status(400).send({
          success: false,
          error: 'Demo not yet parsed',
        });
      }

      // Load parsed demo and generate analysis
      const parsed = await loadParsedDemo(demo.parsedPath);
      const analysis = analyzeDemo(parsed, id);

      return {
        success: true,
        data: analysis,
      };
    } catch (error) {
      console.error('Analysis error:', error);
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to analyze demo',
      });
    }
  });

  // Get tactical pattern analysis
  app.get<{
    Params: { id: string };
    Reply: ApiResponse<PatternLibrary>;
  }>('/demos/:id/patterns', async (request, reply) => {
    try {
      const { id } = request.params;

      const demo = db.prepare(`
        SELECT
          id,
          status,
          parsed_path as parsedPath
        FROM demos
        WHERE id = ?
      `).get(id) as { id: string; status: string; parsedPath: string | null } | undefined;

      if (!demo) {
        return reply.status(404).send({
          success: false,
          error: 'Demo not found',
        });
      }

      if (demo.status !== 'ready' || !demo.parsedPath) {
        return reply.status(400).send({
          success: false,
          error: 'Demo not yet parsed',
        });
      }

      const parsed = await loadParsedDemo(demo.parsedPath);
      const patterns = detectPatterns(parsed, id);

      return {
        success: true,
        data: patterns,
      };
    } catch (error) {
      console.error('Pattern analysis error:', error);
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to analyze patterns',
      });
    }
  });

  // Get role and spacing analysis
  app.get<{
    Params: { id: string };
    Reply: ApiResponse<RoleAnalysis>;
  }>('/demos/:id/roles', async (request, reply) => {
    try {
      const { id } = request.params;

      const demo = db.prepare(`
        SELECT
          id,
          status,
          parsed_path as parsedPath
        FROM demos
        WHERE id = ?
      `).get(id) as { id: string; status: string; parsedPath: string | null } | undefined;

      if (!demo) {
        return reply.status(404).send({
          success: false,
          error: 'Demo not found',
        });
      }

      if (demo.status !== 'ready' || !demo.parsedPath) {
        return reply.status(400).send({
          success: false,
          error: 'Demo not yet parsed',
        });
      }

      const parsed = await loadParsedDemo(demo.parsedPath);
      const roles = analyzeRoles(parsed, id);

      return {
        success: true,
        data: roles,
      };
    } catch (error) {
      console.error('Role analysis error:', error);
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to analyze roles',
      });
    }
  });

  // Get mid-round decision analysis
  app.get<{
    Params: { id: string };
    Reply: ApiResponse<MidRoundAnalysis>;
  }>('/demos/:id/decisions', async (request, reply) => {
    try {
      const { id } = request.params;

      const demo = db.prepare(`
        SELECT
          id,
          status,
          parsed_path as parsedPath
        FROM demos
        WHERE id = ?
      `).get(id) as { id: string; status: string; parsedPath: string | null } | undefined;

      if (!demo) {
        return reply.status(404).send({
          success: false,
          error: 'Demo not found',
        });
      }

      if (demo.status !== 'ready' || !demo.parsedPath) {
        return reply.status(400).send({
          success: false,
          error: 'Demo not yet parsed',
        });
      }

      const parsed = await loadParsedDemo(demo.parsedPath);
      const decisions = analyzeMidRoundDecisions(parsed, id);

      return {
        success: true,
        data: decisions,
      };
    } catch (error) {
      console.error('Decision analysis error:', error);
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to analyze decisions',
      });
    }
  });

  // Reparse a demo
  app.post<{
    Params: { id: string };
    Reply: ApiResponse<{ status: string }>;
  }>('/demos/:id/reparse', async (request, reply) => {
    try {
      const { id } = request.params;

      const demo = db.prepare('SELECT file_path FROM demos WHERE id = ?').get(id) as
        { file_path: string } | undefined;

      if (!demo) {
        return reply.status(404).send({
          success: false,
          error: 'Demo not found',
        });
      }

      // Update status
      db.prepare('UPDATE demos SET status = ?, error_message = NULL WHERE id = ?')
        .run('parsing', id);

      // Start parsing in background
      parseInBackground(id, demo.file_path);

      return {
        success: true,
        data: { status: 'parsing' },
      };
    } catch (error) {
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to reparse demo',
      });
    }
  });
}

// Background parsing function
async function parseInBackground(id: string, filePath: string) {
  try {
    // Update status to parsing
    db.prepare('UPDATE demos SET status = ? WHERE id = ?').run('parsing', id);

    console.log(`Parsing demo ${id}...`);

    // Parse the demo
    const parsed = await parseDemo(filePath);

    // Save parsed data
    const parsedPath = await saveParsedDemo(id, parsed);

    // Update database with parsed info
    db.prepare(`
      UPDATE demos SET
        status = 'ready',
        map_name = ?,
        duration_seconds = ?,
        tick_rate = ?,
        parsed_path = ?
      WHERE id = ?
    `).run(
      parsed.metadata.mapName,
      Math.round(parsed.metadata.duration),
      parsed.metadata.tickRate,
      parsedPath,
      id
    );

    console.log(`Demo ${id} parsed successfully`);
  } catch (error) {
    console.error(`Failed to parse demo ${id}:`, error);

    // Update status to error
    db.prepare(`
      UPDATE demos SET
        status = 'error',
        error_message = ?
      WHERE id = ?
    `).run(
      error instanceof Error ? error.message : 'Unknown parsing error',
      id
    );
  }
}
