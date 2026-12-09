import mongoose from 'mongoose';

const chatMessageSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'AIConversation', required: true, index: true },
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true, trim: true, maxlength: 5000 },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

chatMessageSchema.index({ user: 1, conversation: 1, createdAt: 1 });
export const AIChatMessage = mongoose.model('AIChatMessage', chatMessageSchema);
