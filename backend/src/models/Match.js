import mongoose from 'mongoose';

const playerStatsSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    runs: { type: Number, default: 0 },
    balls: { type: Number, default: 0 },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    isOut: { type: Boolean, default: false },
  },
  { _id: false }
);

const bowlerStatsSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    legalBalls: { type: Number, default: 0 },
    runsConceded: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    wides: { type: Number, default: 0 },
    noBalls: { type: Number, default: 0 },
  },
  { _id: false }
);

const teamInfoSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    shortName: { type: String, required: true },
    color: { type: String, default: '#10b981' },
    players: [{ type: String }],
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
    },
    series: {
      type: String,
      default: 'Krikbuzz Live Showcase T20',
    },
    venue: {
      type: String,
      default: 'M. Chinnaswamy Stadium, Bengaluru',
    },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'innings_break', 'completed'],
      default: 'live',
      index: true,
    },
    format: {
      type: String,
      default: 'T20',
    },
    oversLimit: {
      type: Number,
      default: 20,
      min: 1,
      max: 50,
    },
    edition: {
      type: Number,
      default: 1,
    },
    inningsNumber: {
      type: Number,
      default: 1,
      enum: [1, 2],
    },
    target: {
      type: Number,
      default: null,
    },
    firstInningsSummary: {
      battingTeam: { type: String, default: null },
      runs: { type: Number, default: 0 },
      wickets: { type: Number, default: 0 },
      overs: { type: String, default: '0.0' },
      legalBalls: { type: Number, default: 0 },
    },
    teams: {
      teamA: { type: teamInfoSchema, required: true },
      teamB: { type: teamInfoSchema, required: true },
    },
    battingTeamKey: {
      type: String,
      enum: ['teamA', 'teamB'],
      default: 'teamA',
    },
    bowlingTeamKey: {
      type: String,
      enum: ['teamA', 'teamB'],
      default: 'teamB',
    },
    // Monotonically increasing sequence across entire match lifetime (for ?since= replay)
    currentSeq: {
      type: Number,
      default: 0,
    },
    // Current innings scoreboard state
    runs: {
      type: Number,
      default: 0,
    },
    wickets: {
      type: Number,
      default: 0,
    },
    legalBalls: {
      type: Number,
      default: 0,
    },
    extras: {
      total: { type: Number, default: 0 },
      wides: { type: Number, default: 0 },
      noBalls: { type: Number, default: 0 },
      byes: { type: Number, default: 0 },
      legByes: { type: Number, default: 0 },
    },
    fours: {
      type: Number,
      default: 0,
    },
    sixes: {
      type: Number,
      default: 0,
    },
    // Highest 1-indexed over that has started (any ball bowled in that over locks predictions)
    startedOver: {
      type: Number,
      default: 0,
    },
    // Highest 1-indexed over fully completed in the current innings
    completedOver: {
      type: Number,
      default: 0,
    },
    runRate: {
      type: Number,
      default: 0,
    },
    requiredRunRate: {
      type: Number,
      default: null,
    },
    strikerIndex: {
      type: Number,
      default: 0,
    },
    nonStrikerIndex: {
      type: Number,
      default: 1,
    },
    nextBatterIndex: {
      type: Number,
      default: 2,
    },
    currentBowlerIndex: {
      type: Number,
      default: 0,
    },
    batters: {
      type: [playerStatsSchema],
      default: [],
    },
    bowlers: {
      type: [bowlerStatsSchema],
      default: [],
    },
    fallOfWickets: {
      type: [
        {
          wicketNumber: Number,
          score: String,
          overs: String,
          batter: String,
          dismissal: String,
        },
      ],
      default: [],
    },
    lastResult: {
      type: String,
      default: '',
    },
    simulatorPaused: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

matchSchema.methods.toSummaryObject = function toSummaryObject() {
  const battingTeam = this.teams[this.battingTeamKey];
  const bowlingTeam = this.teams[this.bowlingTeamKey];
  const oversCompleted = Math.floor(this.legalBalls / 6);
  const ballsInCurrentOver = this.legalBalls % 6;
  const overs = `${oversCompleted}.${ballsInCurrentOver}`;
  const currentOver = this.startedOver > this.completedOver
    ? this.startedOver
    : Math.min(this.oversLimit, this.completedOver + 1);
  const nextPredictableOver = Math.min(
    this.oversLimit,
    Math.max(1, this.startedOver + 1)
  );

  return {
    matchId: this.matchId,
    title: this.title,
    series: this.series,
    venue: this.venue,
    status: this.status,
    format: this.format,
    oversLimit: this.oversLimit,
    edition: this.edition,
    inningsNumber: this.inningsNumber,
    target: this.target,
    firstInningsSummary: this.firstInningsSummary,
    teams: this.teams,
    battingTeam: battingTeam
      ? { key: this.battingTeamKey, name: battingTeam.name, shortName: battingTeam.shortName, color: battingTeam.color }
      : null,
    bowlingTeam: bowlingTeam
      ? { key: this.bowlingTeamKey, name: bowlingTeam.name, shortName: bowlingTeam.shortName, color: bowlingTeam.color }
      : null,
    currentSeq: this.currentSeq,
    score: {
      runs: this.runs,
      wickets: this.wickets,
      legalBalls: this.legalBalls,
      overs,
      runRate: this.runRate,
      requiredRunRate: this.requiredRunRate,
      fours: this.fours,
      sixes: this.sixes,
      extras: this.extras,
    },
    runs: this.runs,
    wickets: this.wickets,
    legalBalls: this.legalBalls,
    overs,
    runRate: this.runRate,
    requiredRunRate: this.requiredRunRate,
    startedOver: this.startedOver,
    completedOver: this.completedOver,
    currentOver,
    nextPredictableOver,
    striker: this.batters[this.strikerIndex] || null,
    nonStriker: this.batters[this.nonStrikerIndex] || null,
    currentBowler: this.bowlers[this.currentBowlerIndex] || null,
    batters: this.batters,
    bowlers: this.bowlers,
    fallOfWickets: this.fallOfWickets,
    lastResult: this.lastResult,
    simulatorPaused: this.simulatorPaused,
    updatedAt: this.updatedAt,
  };
};

export const Match = mongoose.model('Match', matchSchema);
