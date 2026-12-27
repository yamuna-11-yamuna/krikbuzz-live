import mongoose from 'mongoose';

const chatMessageSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    userName: {
      type: String,
      required: true,
    },
    userRole: {
      type: String,
      enum: ['fan', 'admin'],
      default: 'fan',
    },
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    moderationStatus: {
      type: String,
      enum: ['approved'],
      default: 'approved',
    },
    moderationSource: {
      type: String,
      enum: ['local', 'gemini', 'groq'],
      default: 'local',
    },
  },
  {
    timestamps: true,
  }
);

chatMessageSchema.index({ matchId: 1, createdAt: -1 });

chatMessageSchema.methods.toDTO = function toDTO() {
  return {
    id: this._id.toString(),
    matchId: this.matchId,
    userId: this.userId.toString(),
    userName: this.userName,
    userRole: this.userRole,
    text: this.text,
    message: this.text,
    moderationStatus: this.moderationStatus,
    moderationSource: this.moderationSource,
    createdAt: this.createdAt,
  };
};

export const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema);
