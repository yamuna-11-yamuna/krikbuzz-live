import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { signToken } from '../middleware/auth.js';
import { validateLoginInput, validateSignupInput } from '../utils/validators.js';

export async function signup(req, res, next) {
  try {
    const validation = validateSignupInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        error: validation.errors[0],
        details: validation.errors,
      });
    }

    const existing = await User.findOne({ email: validation.email });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    // Enforce server-side authorization: self-signup always creates a fan unless a valid server invite code is supplied
    let role = 'fan';
    if (
      req.body?.role === 'admin' &&
      env.adminSignupCode &&
      req.body?.adminInviteCode === env.adminSignupCode
    ) {
      role = 'admin';
    }

    const passwordHash = await bcrypt.hash(validation.password, 10);
    const user = await User.create({
      name: validation.name,
      email: validation.email,
      passwordHash,
      role,
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const validation = validateLoginInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        error: validation.errors[0],
        details: validation.errors,
      });
    }

    const user = await User.findOne({ email: validation.email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const validPassword = await bcrypt.compare(validation.password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);
    return res.status(200).json({
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res) {
  return res.status(200).json({
    user: req.user.toSafeObject(),
  });
}
