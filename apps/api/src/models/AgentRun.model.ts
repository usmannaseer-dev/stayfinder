import mongoose, { Schema, type Types } from 'mongoose';
import { AI_AGENTS, type AiAgentType } from '@stayfinder/shared';

export type AgentRunOutcome =
  | 'success'
  | 'fallback'
  | 'quota_exhausted'
  | 'provider_error'
  | 'validation_error'
  | 'permission_denied'
  | 'timeout';

export interface IAgentRun {
  _id: Types.ObjectId;
  requestId: string;
  user?: Types.ObjectId | null;
  agent: AiAgentType;
  provider: string;
  model: string;
  toolNames: string[];
  stepCount: number;
  promptTokens?: number | null;
  completionTokens?: number | null;
  latencyMs: number;
  outcome: AgentRunOutcome;
  degradedMode: boolean;
  errorCode?: string;
  feedback?: {
    rating: 'helpful' | 'unhelpful';
    comment?: string;
    submittedAt: Date;
  };
  expiresAt: Date;
  createdAt: Date;
}

const agentRunSchema = new Schema<IAgentRun>(
  {
    requestId: { type: String, required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    agent: { type: String, enum: AI_AGENTS, required: true },
    provider: { type: String, required: true },
    model: { type: String, required: true },
    toolNames: { type: [String], default: [] },
    stepCount: { type: Number, default: 0, min: 0, max: 10 },
    promptTokens: { type: Number, default: null },
    completionTokens: { type: Number, default: null },
    latencyMs: { type: Number, required: true, min: 0 },
    outcome: {
      type: String,
      enum: [
        'success',
        'fallback',
        'quota_exhausted',
        'provider_error',
        'validation_error',
        'permission_denied',
        'timeout',
      ],
      required: true,
    },
    degradedMode: { type: Boolean, default: false },
    errorCode: { type: String, maxlength: 80 },
    feedback: {
      type: {
        rating: { type: String, enum: ['helpful', 'unhelpful'], required: true },
        comment: { type: String, maxlength: 300 },
        submittedAt: { type: Date, default: Date.now },
      },
      default: undefined,
      _id: false,
    },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now, required: true },
  },
  { strict: true }
);

agentRunSchema.index({ user: 1, createdAt: -1 });
agentRunSchema.index({ createdAt: -1, provider: 1, outcome: 1 });
agentRunSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AgentRunModel =
  (mongoose.models.AgentRun as mongoose.Model<IAgentRun>) ||
  mongoose.model<IAgentRun>('AgentRun', agentRunSchema);
