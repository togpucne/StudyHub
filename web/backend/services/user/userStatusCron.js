import User from '../../models/user/user.model.js';

/**
 * Migration helper to initialize is_online = false and last_active_at = null for all legacy users
 */
export const migrateUserOnlineStatus = async () => {
  try {
    const result = await User.updateMany(
      { $or: [{ is_online: { $exists: false } }, { is_online: true }] },
      { $set: { is_online: false } }
    );
    console.log('🔄 User online status migration executed:', result.modifiedCount, 'users reset to offline.');
  } catch (err) {
    console.error('Error executing user online status migration:', err);
  }
};

/**
 * Background Cron Job: Runs every 30 seconds to clean up inactive users.
 * Users with is_online = true but last_active_at older than 60 seconds will be set to is_online = false.
 */
export const startUserStatusCron = () => {
  const CHECK_INTERVAL_MS = 30 * 1000; // Run every 30s
  const TIMEOUT_THRESHOLD_MS = 60 * 1000; // Inactive threshold 60s

  const checkInactiveUsers = async () => {
    try {
      const cutoffTime = new Date(Date.now() - TIMEOUT_THRESHOLD_MS);

      const result = await User.updateMany(
        {
          is_online: true,
          $or: [
            { last_active_at: { $lt: cutoffTime } },
            { last_active_at: null },
          ],
        },
        {
          $set: { is_online: false },
        }
      );

      if (result.modifiedCount > 0) {
        console.log(`⏱️ Cron worker: Set ${result.modifiedCount} inactive user(s) to is_online = false.`);
      }
    } catch (err) {
      console.error('Error in user status cron worker:', err);
    }
  };

  // Run initial check immediately, then schedule recurring checks
  checkInactiveUsers();
  setInterval(checkInactiveUsers, CHECK_INTERVAL_MS);
  console.log('🚀 User Online/Offline background cron worker started (Interval: 30s, Timeout: 60s).');
};
