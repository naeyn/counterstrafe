// Coach Review Highlights types

export type ReviewCategory =
  | 'mistake'
  | 'good_decision'
  | 'spacing'
  | 'utility'
  | 'timing'
  | 'comms';

export type ReviewStatus = 'flagged' | 'reviewed' | 'acknowledged';

export interface ReviewFlag {
  id: string;
  demoId: string;
  tick: number;
  roundNumber: number;
  category: ReviewCategory;
  note: string;
  status: ReviewStatus;
  createdBy: string | null;
  createdAt: string;
  replies?: ReviewReply[];
}

export interface ReviewReply {
  id: string;
  flagId: string;
  authorId: string | null;
  body: string;
  createdAt: string;
}

export interface CreateReviewFlagInput {
  tick: number;
  roundNumber: number;
  category: ReviewCategory;
  note: string;
  createdBy?: string;
}

export interface UpdateReviewFlagInput {
  category?: ReviewCategory;
  note?: string;
  status?: ReviewStatus;
}

export interface CreateReviewReplyInput {
  authorId?: string;
  body: string;
}

export interface ReviewFlagsResponse {
  flags: ReviewFlag[];
}
