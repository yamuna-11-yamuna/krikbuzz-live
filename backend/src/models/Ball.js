import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    seq: {
      type: Number,
      required: true,
    },
    edition: {
      type: Number,
      default: 1,
    },
    inningsNumber: {
      type: Number,
      default: 1,
    },
    // 1-indexed over number (Over 1 = 0.1 to 0.6)
    over: {
      type: Number,
      required: true,
    },
    // 1..6 for legal balls; for extras bowled within the over, keeps the upcoming legal ball slot
    ballInOver: {
      type: Number,
      required: true,
    },
    // Human-readable cricket notation e.g. "0.1", "3.6"
    overDisplay: {
      type: String,
      required: true,
    },
    legalBall: {
      type: Boolean,
      required: true,
      default: true,
    },
    // Runs off the bat
    runsOffBat: {
      type: Number,
      default: 0,
      min: 0,
      max: 6,
    },
    // Extra runs (e.g. 1 for wide/no-ball, or bye/leg-bye runs)
    extras: {
      type: Number,
      default: 0,
      min: 0,
    },
    extraType: {
      type: String,
      enum: ['none', 'wide', 'no-ball', 'bye', 'leg-bye'],
      default: 'none',
    },
    // Total runs added to team score on this delivery
    totalRuns: {
      type: Number,
      required: true,
      default: 0,
    },
    isWicket: {
      type: Boolean,
      default: false,
    },
    wicketType: {
      type: String,
      default: null,
    },
    batter: {
      type: String,
      required: true,
    },
    bowler: {
      type: String,
      required: true,
    },
    eventLabel: {
      type: String,
      required: true,
    },
    // Score snapshot immediately AFTER this delivery
    scoreSnapshot: {
      runs: { type: Number, required: true },
      wickets: { type: Number, required: true },
      legalBalls: { type: Number, required: true },
      overs: { type: String, required: true },
      runRate: { type: Number, required: true },
    },
    overCompleted: {
      type: Boolean,
      default: false,
    },
    commentary: {
      type: String,
      default: '',
    },
    commentarySource: {
      type: String,
      enum: ['fallback', 'gemini', 'groq'],
      default: 'fallback',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
  }
);

// Guarantee strictly unique sequence numbers per match
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, edition: 1, inningsNumber: 1, over: 1 });

ballSchema.methods.toDTO = function toDTO() {
  return {
    id: this._id.toString(),
    matchId: this.matchId,
    seq: this.seq,
    edition: this.edition,
    inningsNumber: this.inningsNumber,
    over: this.over,
    ballInOver: this.ballInOver,
    overDisplay: this.overDisplay,
    legalBall: this.legalBall,
    runs: this.totalRuns,
    runsOffBat: this.runsOffBat,
    extras: this.extras,
    extraType: this.extraType,
    totalRuns: this.totalRuns,
    isWicket: this.isWicket,
    wicketType: this.wicketType,
    batter: this.batter,
    bowler: this.bowler,
    eventLabel: this.eventLabel,
    scoreSnapshot: this.scoreSnapshot,
    overCompleted: this.overCompleted,
    commentary: this.commentary,
    commentarySource: this.commentarySource,
    timestamp: this.timestamp,
  };
};

export const Ball = mongoose.model('Ball', ballSchema);
