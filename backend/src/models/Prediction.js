import mongoose from 'mongoose';

const predictionSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    edition: {
      type: Number,
      default: 1,
    },
    inningsNumber: {
      type: Number,
      default: 1,
    },
    // 1-indexed over number the user is predicting
    over: {
      type: Number,
      required: true,
      min: 1,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    userName: {
      type: String,
      required: true,
    },
    bucket: {
      type: String,
      enum: ['0-5', '6-10', '11+'],
      required: true,
    },
    locked: {
      type: Boolean,
      default: false,
    },
    scored: {
      type: Boolean,
      default: false,
      index: true,
    },
    actualRuns: {
      type: Number,
      default: null,
    },
    actualBucket: {
      type: String,
      enum: ['0-5', '6-10', '11+', null],
      default: null,
    },
    pointsAwarded: {
      type: Number,
      default: 0,
    },
    resultType: {
      type: String,
      enum: ['pending', 'exact', 'adjacent', 'miss'],
      default: 'pending',
    },
  },
  {
    timestamps: true,
  }
);

// One prediction per fan per over (per edition + innings)
predictionSchema.index(
  { matchId: 1, edition: 1, inningsNumber: 1, over: 1, userId: 1 },
  { unique: true }
);
predictionSchema.index({ matchId: 1, scored: 1, pointsAwarded: -1 });

export const Prediction = mongoose.model('Prediction', predictionSchema);
