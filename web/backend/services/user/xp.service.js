import User from '../../models/user/user.model.js';

/**
 * Calculates XP required to advance from `level` to `level + 1`.
 */
export function xpRequired(level) {
  const targetLevel = level <= 0 ? 1 : level;
  if (targetLevel <= 15) {
    return Math.round(25 * Math.pow(targetLevel, 1.2));
  }
  const base = Math.round(25 * Math.pow(15, 1.2));
  return base + (targetLevel - 15) * 50;
}

/**
 * Calculates coin reward granted when reaching `level`.
 */
export function coinReward(level) {
  if (level <= 0) return 0;
  return 20 + 2 * level;
}

/**
 * Adds XP to a user, processes potential level-ups, and awards coins into database `coinBalance`.
 * @param {String} userId 
 * @param {Number} amount 
 * @param {String} source ('activity' | 'quiz' | 'flashcard' | 'course')
 */
export async function addXpToUser(userId, amount, source = 'activity') {
  if (!userId || !amount || amount <= 0) {
    return null;
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new Error('User not found');
  }

  // Level & XP gamification is strictly for students only!
  if (user.role !== 'student') {
    return {
      user: user.toPublicJSON(),
      gainedXp: 0,
      leveledUp: false,
      oldLevel: 0,
      newLevel: 0,
      earnedCoins: 0,
      coinBalance: user.coinBalance || 0,
      source
    };
  }

  let currentLevel = user.level !== undefined && user.level !== null ? user.level : 0;
  let currentXp = user.xp || 0;
  let coinBalance = user.coinBalance || 0;
  let totalCoinsEarned = 0;
  let leveledUp = false;
  const initialLevel = currentLevel;

  currentXp += amount;
  user.totalXp = (user.totalXp || 0) + amount;

  while (currentXp >= xpRequired(currentLevel)) {
    currentXp -= xpRequired(currentLevel);
    currentLevel += 1;
    leveledUp = true;
    const reward = coinReward(currentLevel);
    coinBalance += reward;
    totalCoinsEarned += reward;
  }

  user.level = currentLevel;
  user.xp = currentXp;
  user.coinBalance = coinBalance;
  user.lastActiveAt = new Date();

  await user.save();

  return {
    user: user.toPublicJSON(),
    gainedXp: amount,
    leveledUp,
    oldLevel: initialLevel,
    newLevel: currentLevel,
    earnedCoins: totalCoinsEarned,
    coinBalance: user.coinBalance,
    source
  };
}
