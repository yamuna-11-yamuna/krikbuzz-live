import { env } from '../config/env.js';

const ABUSIVE_PATTERNS = [
  /\b(fuck|fucking|fucker|shit|bitch|bastard|asshole|dickhead|motherfucker|cunt|whore|slut)\b/i,
  /\b(idiot|moron|stupid\s+loser|kill\s+yourself|kys|die\s+loser|hate\s+you\s+all)\b/i,
  /\b(nigger|faggot|retard|spic|chink|kike)\b/i,
  /\b(scam|phishing|free\s+crypto|buy\s+followers|click\s+here\s+http)\b/i,
  /\b(madarchod|behenchod|bhosdike|chutiya|gaandu|harami|randi)\b/i,
];

const SPAM_REGEX = /(.)\1{9,}/; // 10+ identical characters repeated

function getProviderOrder() {
  if (env.aiProvider === 'gemini') return ['gemini'];
  if (env.aiProvider === 'groq') return ['groq'];
  if (env.aiProvider === 'none' || env.aiProvider === 'fallback') return [];
  return ['gemini', 'groq'];
}

async function callGemini({ systemPrompt, userPrompt, temperature = 0.4, maxOutputTokens = 220 }) {
  if (!env.geminiApiKey) return null;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${env.geminiModel}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature,
          maxOutputTokens,
        },
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return text || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function callGroq({ systemPrompt, userPrompt, temperature = 0.4, maxOutputTokens = 220 }) {
  if (!env.groqApiKey) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.groqApiKey}`,
      },
      body: JSON.stringify({
        model: env.groqModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature,
        max_tokens: maxOutputTokens,
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    return text || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function generateWithAI(options) {
  for (const provider of getProviderOrder()) {
    if (provider === 'gemini' && env.geminiApiKey) {
      const text = await callGemini(options);
      if (text) return { text, source: 'gemini' };
    }
    if (provider === 'groq' && env.groqApiKey) {
      const text = await callGroq(options);
      if (text) return { text, source: 'groq' };
    }
  }
  return null;
}

/**
 * Deterministic instant fallback commentary for every delivery outcome.
 */
export function buildFallbackCommentary(ball) {
  const { batter, bowler, overDisplay, runsOffBat, extraType, extras, isWicket, wicketType, scoreSnapshot } = ball;
  const score = `${scoreSnapshot.runs}/${scoreSnapshot.wickets}`;

  if (isWicket) {
    return `WICKET! ${bowler} strikes at ${overDisplay} — ${batter} is ${wicketType || 'out'}! The stadium erupts with the score on ${score}.`;
  }
  if (extraType === 'wide') {
    return `${overDisplay}: Wide called! ${bowler} drifts down the line, ${extras} extra run${extras > 1 ? 's' : ''} added. Score moves to ${score}.`;
  }
  if (extraType === 'no-ball') {
    return `${overDisplay}: No-ball! ${bowler} oversteps, giving away ${1 + runsOffBat} run${1 + runsOffBat > 1 ? 's' : ''} and a free hit. Score ${score}.`;
  }
  if (extraType === 'bye' || extraType === 'leg-bye') {
    return `${overDisplay}: ${extras} ${extraType} taken as ${batter} plays past the line against ${bowler}. Total ${score}.`;
  }
  if (runsOffBat === 6) {
    return `SIX! Monstrous hit from ${batter} off ${bowler} at ${overDisplay}! Cleared the ropes effortlessly. Score ${score}.`;
  }
  if (runsOffBat === 4) {
    return `FOUR! Crisp timing by ${batter} against ${bowler} at ${overDisplay} — races away to the boundary. Score ${score}.`;
  }
  if (runsOffBat === 0) {
    return `${overDisplay}: Dot ball. Tight line from ${bowler}, ${batter} defends solidly. Score stays ${score}.`;
  }
  if (runsOffBat === 1) {
    return `${overDisplay}: ${batter} nudges ${bowler} into the gap for a quick single. Score ticks to ${score}.`;
  }
  return `${overDisplay}: Well-placed by ${batter} off ${bowler} for ${runsOffBat} runs with sharp running between the wickets. Score ${score}.`;
}

/**
 * Generates enriched ball commentary via AI (with instant graceful fallback).
 */
export async function generateAICommentary(ball, matchContext = {}) {
  const systemPrompt =
    'You are an energetic live cricket commentator. Write ONE concise, vivid commentary sentence (max 28 words). Use ONLY the exact numbers, names, and outcome provided.';
  const userPrompt = `Match: ${matchContext.title || 'Live T20'}
Over: ${ball.overDisplay}
Bowler: ${ball.bowler}
Batter: ${ball.batter}
Outcome: ${ball.eventLabel} (runsOffBat=${ball.runsOffBat}, extras=${ball.extras}, extraType=${ball.extraType}, wicket=${ball.isWicket}, wicketType=${ball.wicketType || 'none'})
New Score: ${ball.scoreSnapshot.runs}/${ball.scoreSnapshot.wickets} in ${ball.scoreSnapshot.overs} overs (RR ${ball.scoreSnapshot.runRate}).`;

  const result = await generateWithAI({ systemPrompt, userPrompt, temperature: 0.7, maxOutputTokens: 80 });
  if (result) {
    return { commentary: result.text.replace(/^["']|["']$/g, ''), source: result.source };
  }
  return { commentary: buildFallbackCommentary(ball), source: 'fallback' };
}

/**
 * Checks fan chat messages locally first, then optionally via AI moderation.
 */
export async function moderateChatMessage(text) {
  const trimmed = String(text || '').trim();

  for (const pattern of ABUSIVE_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        allowed: false,
        reason: 'Message contains abusive, hateful, or inappropriate language.',
        source: 'local',
      };
    }
  }

  if (SPAM_REGEX.test(trimmed)) {
    return {
      allowed: false,
      reason: 'Message flagged as repetitive spam.',
      source: 'local',
    };
  }

  // Optional LLM moderation for nuanced abuse/harassment when API key is present
  const aiResult = await generateWithAI({
    systemPrompt:
      'You are a strict live sports chat moderator. Reply ONLY with valid JSON: {"allowed":true,"reason":""} or {"allowed":false,"reason":"short reason"}. Block slurs, hate speech, threats, severe profanity, harassment, or spam. Allow friendly sports banter.',
    userPrompt: `Moderate this fan chat message: ${JSON.stringify(trimmed)}`,
    temperature: 0,
    maxOutputTokens: 60,
  });

  if (aiResult) {
    try {
      const jsonMatch = aiResult.text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (typeof parsed.allowed === 'boolean') {
          return {
            allowed: parsed.allowed,
            reason: parsed.allowed ? '' : parsed.reason || 'Message flagged by AI moderation.',
            source: aiResult.source,
          };
        }
      }
    } catch {
      // If AI returns unparseable output, keep the clean local pass result
    }
  }

  return { allowed: true, reason: '', source: 'local' };
}

/**
 * Grounded deterministic Q&A fallback strictly derived from MongoDB match facts.
 */
export function answerMatchQuestionFromFacts(question, facts) {
  const q = question.toLowerCase();
  const team = facts.battingTeam || 'The batting team';
  const bowlTeam = facts.bowlingTeam || 'the bowling team';

  if (/\b(score|runs|total|standing|how many runs|current score)\b/.test(q) && !/\b(last over|extras|fours|sixes|boundar|batter|striker|bowler|required)\b/.test(q)) {
    const chaseNote = facts.target
      ? ` Chasing a target of ${facts.target} (needs ${Math.max(0, facts.target - facts.runs)} more runs${facts.requiredRunRate != null ? ` at RRR ${facts.requiredRunRate}` : ''}).`
      : '';
    return `${team} are currently ${facts.runs}/${facts.wickets} in ${facts.overs} overs (run rate: ${facts.runRate}).${chaseNote}`;
  }

  if (/\b(wicket|wickets|out|dismissal|fall of)\b/.test(q)) {
    if (!facts.fallOfWickets || facts.fallOfWickets.length === 0) {
      return `No wickets have fallen yet in the current innings (${team} ${facts.runs}/0 in ${facts.overs} overs).`;
    }
    const list = facts.fallOfWickets
      .slice(-5)
      .map((w) => `${w.wicketNumber}. ${w.batter} (${w.dismissal}) at ${w.score} in ${w.overs}`)
      .join('; ');
    return `${facts.wickets} wicket${facts.wickets === 1 ? '' : 's'} have fallen so far. Recent fall of wickets: ${list}.`;
  }

  if (/\b(run rate|rr|rrr|required|chase|target|need)\b/.test(q)) {
    if (facts.target != null) {
      const needed = Math.max(0, facts.target - facts.runs);
      const ballsLeft = Math.max(0, facts.oversLimit * 6 - facts.legalBalls);
      return `Current run rate is ${facts.runRate}. Target is ${facts.target} — ${team} need ${needed} runs from ${ballsLeft} balls${facts.requiredRunRate != null ? ` (required run rate: ${facts.requiredRunRate})` : ''}.`;
    }
    return `Current run rate is ${facts.runRate} (${facts.runs} runs in ${facts.overs} overs). This is the 1st innings, so there is no target yet.`;
  }

  if (/\b(four|fours|six|sixes|boundar)\b/.test(q)) {
    return `In the current innings, ${team} have hit ${facts.fours} four${facts.fours === 1 ? '' : 's'} and ${facts.sixes} six${facts.sixes === 1 ? '' : 'es'} (${facts.fours + facts.sixes} total boundaries).`;
  }

  if (/\b(extra|extras|wide|wides|no ball|no-ball|bye|leg-bye)\b/.test(q)) {
    const e = facts.extras || { total: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 };
    return `Total extras conceded by ${bowlTeam}: ${e.total} (wides: ${e.wides}, no-balls: ${e.noBalls}, byes: ${e.byes}, leg-byes: ${e.legByes}).`;
  }

  if (/\b(last ball|latest ball|previous ball|what just happened|recent ball)\b/.test(q)) {
    const last = facts.recentBalls?.[0];
    if (!last) return 'No deliveries have been bowled in this match yet.';
    return `Latest ball (#${last.seq}, ${last.overDisplay}): ${last.bowler} to ${last.batter} — ${last.eventLabel}. ${last.commentary}`;
  }

  if (/\b(last over|previous over|completed over)\b/.test(q)) {
    if (!facts.lastCompletedOver) {
      return `No over has been completed yet in the current innings (${facts.overs} overs bowled).`;
    }
    return `Over ${facts.lastCompletedOver.over} produced ${facts.lastCompletedOver.runs} runs and ${facts.lastCompletedOver.wickets} wicket${facts.lastCompletedOver.wickets === 1 ? '' : 's'} (${facts.lastCompletedOver.balls.join(' ')}).`;
  }

  if (/\b(batter|batsman|batting|striker|crease|top scorer|highest scorer)\b/.test(q)) {
    const top = [...(facts.batters || [])].sort((a, b) => b.runs - a.runs)[0];
    const striker = facts.striker ? `${facts.striker.name} (${facts.striker.runs}* off ${facts.striker.balls})` : 'N/A';
    const nonStriker = facts.nonStriker ? `${facts.nonStriker.name} (${facts.nonStriker.runs}* off ${facts.nonStriker.balls})` : 'N/A';
    const topStr = top ? ` Top scorer so far: ${top.name} with ${top.runs} runs (${top.balls} balls, ${top.fours}×4, ${top.sixes}×6).` : '';
    return `At the crease: ${striker} and ${nonStriker}.${topStr}`;
  }

  if (/\b(bowler|bowling|best bowler|most wickets)\b/.test(q)) {
    const best = [...(facts.bowlers || [])].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)[0];
    const cur = facts.currentBowler
      ? `${facts.currentBowler.name} (${facts.currentBowler.wickets}/${facts.currentBowler.runsConceded} in ${facts.currentBowler.overs})`
      : 'N/A';
    const bestStr = best
      ? ` Leading bowler: ${best.name} with ${best.wickets}/${best.runsConceded} in ${best.overs} overs.`
      : '';
    return `Current bowler: ${cur}.${bestStr}`;
  }

  if (/\b(over|overs)\b/.test(q)) {
    return `${team} have bowled ${facts.overs} out of ${facts.oversLimit} overs in innings ${facts.inningsNumber} (score: ${facts.runs}/${facts.wickets}, RR: ${facts.runRate}).`;
  }

  if (/\b(team|playing|who|match|venue|series|summary|status)\b/.test(q)) {
    return `${facts.title} at ${facts.venue} — Status: ${facts.status}. Innings ${facts.inningsNumber}: ${team} ${facts.runs}/${facts.wickets} in ${facts.overs} overs (RR ${facts.runRate}), ${facts.fours} fours, ${facts.sixes} sixes, ${facts.extras?.total || 0} extras.`;
  }

  // Honest grounded response when the question asks for stats outside recorded data
  return `Based on recorded match data for ${facts.title}: ${team} are ${facts.runs}/${facts.wickets} in ${facts.overs} overs (RR ${facts.runRate}), with ${facts.fours} fours, ${facts.sixes} sixes, and ${facts.extras?.total || 0} extras. Ask about score, wickets, overs, run rate, boundaries, extras, batters, bowlers, last ball, or last over for exact figures.`;
}

/**
 * Answers "Ask the Match" strictly grounded in stored MongoDB statistics.
 */
export async function askMatchAssistant(question, facts) {
  const systemPrompt = `You are "Ask the Match", an analytical cricket assistant.
STRICT RULES:
1. Answer using ONLY the facts inside MATCH_FACTS JSON below.
2. NEVER invent, guess, or hallucinate any statistic, player, score, over, or event not present in MATCH_FACTS.
3. If the requested information is not present in MATCH_FACTS, clearly state that it is not recorded in the current match statistics.
4. Keep answers concise (1-3 sentences), factual, and easy to read.`;

  const userPrompt = `MATCH_FACTS:
${JSON.stringify(facts, null, 2)}

FAN QUESTION:
${question}`;

  const aiResult = await generateWithAI({
    systemPrompt,
    userPrompt,
    temperature: 0.1,
    maxOutputTokens: 200,
  });

  if (aiResult) {
    return {
      answer: aiResult.text,
      source: aiResult.source,
      grounded: true,
    };
  }

  return {
    answer: answerMatchQuestionFromFacts(question, facts),
    source: 'fallback',
    grounded: true,
  };
}
