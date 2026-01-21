import { FastifyInstance } from 'fastify';
import { nanoid } from 'nanoid';
import { db } from '../db/schema.js';
import type {
  ApiResponse,
  ReviewFlag,
  ReviewReply,
  CreateReviewFlagInput,
  UpdateReviewFlagInput,
  CreateReviewReplyInput,
  ReviewFlagsResponse,
} from '@counterstrafe/shared';

export async function reviewRoutes(app: FastifyInstance) {
  // List review flags for a demo
  app.get<{
    Params: { id: string };
    Querystring: { status?: string };
    Reply: ApiResponse<ReviewFlagsResponse>;
  }>('/demos/:id/review-flags', async (request, reply) => {
    try {
      const { id } = request.params;
      const { status } = request.query;

      // Check demo exists
      const demo = db.prepare('SELECT id FROM demos WHERE id = ?').get(id);
      if (!demo) {
        return reply.status(404).send({
          success: false,
          error: 'Demo not found',
        });
      }

      // Build query with optional status filter
      let query = `
        SELECT
          id,
          demo_id as demoId,
          tick,
          round_number as roundNumber,
          category,
          note,
          status,
          created_by as createdBy,
          created_at as createdAt
        FROM review_flags
        WHERE demo_id = ?
      `;
      const params: (string | undefined)[] = [id];

      if (status) {
        query += ' AND status = ?';
        params.push(status);
      }

      query += ' ORDER BY tick ASC';

      const flags = db.prepare(query).all(...params) as ReviewFlag[];

      // Fetch replies for each flag
      const flagsWithReplies = flags.map((flag) => {
        const replies = db.prepare(`
          SELECT
            id,
            flag_id as flagId,
            author_id as authorId,
            body,
            created_at as createdAt
          FROM review_replies
          WHERE flag_id = ?
          ORDER BY created_at ASC
        `).all(flag.id) as ReviewReply[];
        return { ...flag, replies };
      });

      return {
        success: true,
        data: { flags: flagsWithReplies },
      };
    } catch (error) {
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch review flags',
      });
    }
  });

  // Create a review flag
  app.post<{
    Params: { id: string };
    Body: CreateReviewFlagInput;
    Reply: ApiResponse<ReviewFlag>;
  }>('/demos/:id/review-flags', async (request, reply) => {
    try {
      const { id } = request.params;
      const { tick, roundNumber, category, note, createdBy } = request.body;

      // Validate input
      if (tick === undefined || !roundNumber || !category || !note?.trim()) {
        return reply.status(400).send({
          success: false,
          error: 'Missing required fields: tick, roundNumber, category, note',
        });
      }

      // Check demo exists
      const demo = db.prepare('SELECT id FROM demos WHERE id = ?').get(id);
      if (!demo) {
        return reply.status(404).send({
          success: false,
          error: 'Demo not found',
        });
      }

      // Validate category
      const validCategories = ['mistake', 'good_decision', 'spacing', 'utility', 'timing', 'comms'];
      if (!validCategories.includes(category)) {
        return reply.status(400).send({
          success: false,
          error: `Invalid category. Must be one of: ${validCategories.join(', ')}`,
        });
      }

      const flagId = nanoid();

      db.prepare(`
        INSERT INTO review_flags (id, demo_id, tick, round_number, category, note, status, created_by)
        VALUES (?, ?, ?, ?, ?, ?, 'flagged', ?)
      `).run(flagId, id, tick, roundNumber, category, note.trim(), createdBy || null);

      const flag = db.prepare(`
        SELECT
          id,
          demo_id as demoId,
          tick,
          round_number as roundNumber,
          category,
          note,
          status,
          created_by as createdBy,
          created_at as createdAt
        FROM review_flags
        WHERE id = ?
      `).get(flagId) as ReviewFlag;

      return {
        success: true,
        data: { ...flag, replies: [] },
      };
    } catch (error) {
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create review flag',
      });
    }
  });

  // Update a review flag (status, category, note)
  app.patch<{
    Params: { id: string };
    Body: UpdateReviewFlagInput;
    Reply: ApiResponse<ReviewFlag>;
  }>('/review-flags/:id', async (request, reply) => {
    try {
      const { id } = request.params;
      const { category, note, status } = request.body;

      // Check flag exists
      const existingFlag = db.prepare('SELECT id FROM review_flags WHERE id = ?').get(id);
      if (!existingFlag) {
        return reply.status(404).send({
          success: false,
          error: 'Review flag not found',
        });
      }

      // Build update query dynamically
      const updates: string[] = [];
      const params: (string | undefined)[] = [];

      if (category) {
        const validCategories = ['mistake', 'good_decision', 'spacing', 'utility', 'timing', 'comms'];
        if (!validCategories.includes(category)) {
          return reply.status(400).send({
            success: false,
            error: `Invalid category. Must be one of: ${validCategories.join(', ')}`,
          });
        }
        updates.push('category = ?');
        params.push(category);
      }

      if (note !== undefined) {
        updates.push('note = ?');
        params.push(note.trim());
      }

      if (status) {
        const validStatuses = ['flagged', 'reviewed', 'acknowledged'];
        if (!validStatuses.includes(status)) {
          return reply.status(400).send({
            success: false,
            error: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
          });
        }
        updates.push('status = ?');
        params.push(status);
      }

      if (updates.length === 0) {
        return reply.status(400).send({
          success: false,
          error: 'No fields to update',
        });
      }

      params.push(id);
      db.prepare(`UPDATE review_flags SET ${updates.join(', ')} WHERE id = ?`).run(...params);

      const flag = db.prepare(`
        SELECT
          id,
          demo_id as demoId,
          tick,
          round_number as roundNumber,
          category,
          note,
          status,
          created_by as createdBy,
          created_at as createdAt
        FROM review_flags
        WHERE id = ?
      `).get(id) as ReviewFlag;

      // Fetch replies
      const replies = db.prepare(`
        SELECT
          id,
          flag_id as flagId,
          author_id as authorId,
          body,
          created_at as createdAt
        FROM review_replies
        WHERE flag_id = ?
        ORDER BY created_at ASC
      `).all(id) as ReviewReply[];

      return {
        success: true,
        data: { ...flag, replies },
      };
    } catch (error) {
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update review flag',
      });
    }
  });

  // Delete a review flag
  app.delete<{
    Params: { id: string };
    Reply: ApiResponse<{ deleted: boolean }>;
  }>('/review-flags/:id', async (request, reply) => {
    try {
      const { id } = request.params;

      const result = db.prepare('DELETE FROM review_flags WHERE id = ?').run(id);

      if (result.changes === 0) {
        return reply.status(404).send({
          success: false,
          error: 'Review flag not found',
        });
      }

      return {
        success: true,
        data: { deleted: true },
      };
    } catch (error) {
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete review flag',
      });
    }
  });

  // Add a reply to a review flag
  app.post<{
    Params: { id: string };
    Body: CreateReviewReplyInput;
    Reply: ApiResponse<ReviewReply>;
  }>('/review-flags/:id/replies', async (request, reply) => {
    try {
      const { id } = request.params;
      const { authorId, body } = request.body;

      // Validate input
      if (!body?.trim()) {
        return reply.status(400).send({
          success: false,
          error: 'Reply body is required',
        });
      }

      // Check flag exists
      const flag = db.prepare('SELECT id FROM review_flags WHERE id = ?').get(id);
      if (!flag) {
        return reply.status(404).send({
          success: false,
          error: 'Review flag not found',
        });
      }

      const replyId = nanoid();

      db.prepare(`
        INSERT INTO review_replies (id, flag_id, author_id, body)
        VALUES (?, ?, ?, ?)
      `).run(replyId, id, authorId || null, body.trim());

      const createdReply = db.prepare(`
        SELECT
          id,
          flag_id as flagId,
          author_id as authorId,
          body,
          created_at as createdAt
        FROM review_replies
        WHERE id = ?
      `).get(replyId) as ReviewReply;

      return {
        success: true,
        data: createdReply,
      };
    } catch (error) {
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create reply',
      });
    }
  });

  // List replies for a review flag
  app.get<{
    Params: { id: string };
    Reply: ApiResponse<ReviewReply[]>;
  }>('/review-flags/:id/replies', async (request, reply) => {
    try {
      const { id } = request.params;

      // Check flag exists
      const flag = db.prepare('SELECT id FROM review_flags WHERE id = ?').get(id);
      if (!flag) {
        return reply.status(404).send({
          success: false,
          error: 'Review flag not found',
        });
      }

      const replies = db.prepare(`
        SELECT
          id,
          flag_id as flagId,
          author_id as authorId,
          body,
          created_at as createdAt
        FROM review_replies
        WHERE flag_id = ?
        ORDER BY created_at ASC
      `).all(id) as ReviewReply[];

      return {
        success: true,
        data: replies,
      };
    } catch (error) {
      return reply.status(500).send({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch replies',
      });
    }
  });
}
