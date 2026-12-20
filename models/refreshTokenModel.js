const crypto = require('crypto');
const mongoose = require('mongoose');

const LIFETIME_MS =
  (Number(process.env.JWT_REFRESH_EXPIRES_IN_DAYS) || 30) * 24 * 60 * 60 * 1000;
// Two requests sent at the same moment (two tabs) can both carry the same
// refresh token. Within this window the second one is refused quietly
// instead of being treated as a stolen token.
const REUSE_GRACE_MS = 10 * 1000;

const refreshTokenSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  // only the hash is stored, like the password reset token
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
  revokedAt: Date,
  createdAt: { type: Date, default: Date.now },
});

// MongoDB removes expired tokens by itself
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const hash = (token) => crypto.createHash('sha256').update(token).digest('hex');

refreshTokenSchema.statics.LIFETIME_MS = LIFETIME_MS;

refreshTokenSchema.statics.issue = async function (userId) {
  const token = crypto.randomBytes(40).toString('hex');
  await this.create({
    user: userId,
    tokenHash: hash(token),
    expiresAt: new Date(Date.now() + LIFETIME_MS),
  });
  return token;
};

// A refresh token works once. Returns the user id, or null when the token is
// unknown, expired or already used.
refreshTokenSchema.statics.rotate = async function (token) {
  const tokenHash = hash(String(token));
  const current = await this.findOneAndUpdate(
    { tokenHash, revokedAt: null, expiresAt: { $gt: new Date() } },
    { revokedAt: new Date() },
  );
  if (current) return current.user;

  // An already used token showing up again long after means it was copied:
  // end every session of that user.
  const used = await this.findOne({ tokenHash });
  if (used && used.revokedAt && Date.now() - used.revokedAt > REUSE_GRACE_MS) {
    await this.deleteMany({ user: used.user });
  }
  return null;
};

refreshTokenSchema.statics.revoke = function (token) {
  return this.deleteOne({ tokenHash: hash(String(token)) });
};

refreshTokenSchema.statics.revokeAllForUser = function (userId) {
  return this.deleteMany({ user: userId });
};

const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema);
module.exports = RefreshToken;
