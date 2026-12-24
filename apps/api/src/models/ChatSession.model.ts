import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IChatMessage {
  role: 'user' | 'assistant';
  content: string;
  citations?: Array<{
    chunkId: string;
    sourceTitle: string;
    sectionHeading: string;
  }>;
  listingIds?: Types.ObjectId[];
  createdAt: Date;
}

export interface IChatSession extends Document {
  _id: Types.ObjectId;
  user?: Types.ObjectId | null;
  anonSessionHash?: string | null;
  agent: 'concierge' | 'search_concierge' | 'help_assistant';
  title: string;
  messages: IChatMessage[];
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const chatMessageSchema = new Schema<IChatMessage>(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true, maxlength: 4000 },
    citations: {
      type: [
        {
          chunkId: String,
          sourceTitle: String,
          sectionHeading: String,
        },
      ],
      default: undefined,
      _id: false,
    },
    listingIds: { type: [Schema.Types.ObjectId], default: undefined },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const chatSessionSchema = new Schema<IChatSession>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    anonSessionHash: { type: String, default: null },
    agent: {
      type: String,
      enum: ['concierge', 'search_concierge', 'help_assistant'],
      required: true,
    },
    title: { type: String, maxlength: 100, default: 'Conversation' },
    messages: { type: [chatMessageSchema], default: [] },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, strict: true }
);

chatSessionSchema.index({ user: 1, agent: 1, updatedAt: -1 });
chatSessionSchema.index({ anonSessionHash: 1, updatedAt: -1 });
chatSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const ChatSessionModel =
  (mongoose.models.ChatSession as mongoose.Model<IChatSession>) ||
  mongoose.model<IChatSession>('ChatSession', chatSessionSchema);
