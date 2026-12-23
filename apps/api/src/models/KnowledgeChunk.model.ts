import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { USER_ROLES, type UserRole } from '@stayfinder/shared';

export interface IKnowledgeChunk extends Document {
  _id: Types.ObjectId;
  sourceId: string;
  chunkId: string;
  sequence: number;
  sourceTitle: string;
  sourcePath: string;
  sectionHeading: string;
  category: 'policy' | 'how_to' | 'safety' | 'hosting' | 'faq' | 'admin';
  visibility: 'public' | 'admin';
  allowedRoles: UserRole[];
  text: string;
  contentHash: string;
  embedding: number[];
  embeddingModel: string;
  embeddingVersion: string;
  embeddingDimensions: number;
  sourceUpdatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const knowledgeChunkSchema = new Schema<IKnowledgeChunk>(
  {
    sourceId: { type: String, required: true, trim: true },
    chunkId: { type: String, required: true, trim: true },
    sequence: { type: Number, required: true, min: 0 },
    sourceTitle: { type: String, required: true, trim: true },
    sourcePath: { type: String, required: true, trim: true },
    sectionHeading: { type: String, default: '', trim: true },
    category: {
      type: String,
      enum: ['policy', 'how_to', 'safety', 'hosting', 'faq', 'admin'],
      required: true,
    },
    visibility: { type: String, enum: ['public', 'admin'], default: 'public', required: true },
    allowedRoles: { type: [String], enum: USER_ROLES, default: ['user', 'admin'], required: true },
    text: { type: String, required: true },
    contentHash: { type: String, required: true },
    embedding: { type: [Number], required: true, select: false },
    embeddingModel: { type: String, required: true },
    embeddingVersion: { type: String, default: '001', required: true },
    embeddingDimensions: { type: Number, required: true },
    sourceUpdatedAt: { type: Date, required: true },
  },
  { timestamps: true, strict: true }
);

knowledgeChunkSchema.index({ chunkId: 1 }, { unique: true });
knowledgeChunkSchema.index({ sourceId: 1, sequence: 1 });
knowledgeChunkSchema.index({ visibility: 1, allowedRoles: 1 });

export const KnowledgeChunkModel =
  (mongoose.models.KnowledgeChunk as mongoose.Model<IKnowledgeChunk>) ||
  mongoose.model<IKnowledgeChunk>('KnowledgeChunk', knowledgeChunkSchema);
