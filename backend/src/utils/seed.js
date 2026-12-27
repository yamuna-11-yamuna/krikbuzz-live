import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { Match } from '../models/Match.js';
import { User } from '../models/User.js';

export const DEFAULT_TEAMS = {
  teamA: {
    name: 'Mumbai Mavericks',
    shortName: 'MUM',
    color: '#3b82f6',
    players: [
      'Aarav Sharma',
      'Rohan Verma',
      'Vikram Iyer',
      'Karthik Nair',
      'Siddharth Rao',
      'Dev Patel',
      'Nikhil Joshi',
      'Arjun Menon',
      'Pranav Kulkarni',
      'Harsh Desai',
      'Kabir Malhotra',
    ],
  },
  teamB: {
    name: 'Bengaluru Titans',
    shortName: 'BLR',
    color: '#ef4444',
    players: [
      'Ishaan Reddy',
      'Kunal Bhatia',
      'Rishabh Sen',
      'Varun Kapoor',
      'Tarun Shetty',
      'Aditya Gupta',
      'Manish Gowda',
      'Surya Krishnan',
      'Deepak Chahar',
      'Mohit Yadav',
      'Zaid Khan',
    ],
  },
};

export function createInitialInningsStats(teamA, teamB, battingKey = 'teamA') {
  const bowlingKey = battingKey === 'teamA' ? 'teamB' : 'teamA';
  const battingTeam = battingKey === 'teamA' ? teamA : teamB;
  const bowlingTeam = bowlingKey === 'teamA' ? teamA : teamB;

  const batters = battingTeam.players.map((name) => ({
    name,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    isOut: false,
  }));

  // Last 5 players serve as the bowling attack rotation
  const bowlers = bowlingTeam.players.slice(-5).map((name) => ({
    name,
    legalBalls: 0,
    runsConceded: 0,
    wickets: 0,
    wides: 0,
    noBalls: 0,
  }));

  return {
    battingTeamKey: battingKey,
    bowlingTeamKey: bowlingKey,
    batters,
    bowlers,
    strikerIndex: 0,
    nonStrikerIndex: 1,
    nextBatterIndex: 2,
    currentBowlerIndex: 0,
  };
}

export async function ensureDemoMatch(matchId = env.defaultMatchId || 'demo') {
  const normalizedId = String(matchId).trim().toLowerCase();
  let match = await Match.findOne({ matchId: normalizedId });

  if (!match) {
    const initialStats = createInitialInningsStats(DEFAULT_TEAMS.teamA, DEFAULT_TEAMS.teamB, 'teamA');
    match = await Match.create({
      matchId: normalizedId,
      title: 'Mumbai Mavericks vs Bengaluru Titans',
      series: 'Krikbuzz Live Showcase T20',
      venue: 'M. Chinnaswamy Stadium, Bengaluru',
      status: 'live',
      format: 'T20',
      oversLimit: 20,
      edition: 1,
      inningsNumber: 1,
      target: null,
      teams: DEFAULT_TEAMS,
      ...initialStats,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      startedOver: 0,
      completedOver: 0,
      currentSeq: 0,
    });
    console.log(`[SEED] Created match "${normalizedId}"`);
  }

  return match;
}

export async function ensureDefaultUsers() {
  if (!env.seedDefaultUsers) return;

  const adminEmail = env.adminEmail.toLowerCase();
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(env.adminPassword, 10);
    await User.create({
      name: 'Krikbuzz Admin',
      email: adminEmail,
      passwordHash,
      role: 'admin',
    });
    console.log(`[SEED] Created default admin user (${adminEmail})`);
  }
}
