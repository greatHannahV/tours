/* eslint-disable no-bitwise */
// Time-based one-time passwords (RFC 6238), the algorithm used by
// Google Authenticator, Authy, 1Password and other authenticator apps.
const crypto = require('crypto');

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;
const DIGITS = 6;

const base32Encode = (buffer) => {
  let bits = '';
  buffer.forEach((byte) => {
    bits += byte.toString(2).padStart(8, '0');
  });
  let output = '';
  for (let i = 0; i < bits.length; i += 5) {
    output += ALPHABET[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
  }
  return output;
};

const base32Decode = (text) => {
  const clean = text.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = '';
  clean.split('').forEach((char) => {
    bits += ALPHABET.indexOf(char).toString(2).padStart(5, '0');
  });
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
};

// The code for one 30-second time step
const generateCode = (secret, counter) => {
  const message = Buffer.alloc(8);
  message.writeUInt32BE(Math.floor(counter / 2 ** 32), 0);
  message.writeUInt32BE(counter % 2 ** 32, 4);
  const hmac = crypto
    .createHmac('sha1', base32Decode(secret))
    .update(message)
    .digest();
  const offset = hmac[hmac.length - 1] & 0xf;
  const number = hmac.readUInt32BE(offset) & 0x7fffffff;
  return String(number % 10 ** DIGITS).padStart(DIGITS, '0');
};

exports.generateSecret = () => base32Encode(crypto.randomBytes(20));

exports.generateCode = (secret, time = Date.now()) =>
  generateCode(secret, Math.floor(time / 1000 / STEP_SECONDS));

// Accepts the current code and the ones just before and after it,
// so a slightly wrong phone clock still works.
exports.verify = (secret, code, time = Date.now()) => {
  const candidate = String(code || '').replace(/\s/g, '');
  if (!secret || !/^\d{6}$/.test(candidate)) return false;
  const counter = Math.floor(time / 1000 / STEP_SECONDS);
  return [-1, 0, 1].some((drift) =>
    crypto.timingSafeEqual(
      Buffer.from(generateCode(secret, counter + drift)),
      Buffer.from(candidate),
    ),
  );
};

// The link an authenticator app reads (usually from a QR code)
exports.otpauthUrl = (secret, email, issuer = 'Natours') =>
  `otpauth://totp/${encodeURIComponent(`${issuer}:${email}`)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}`;
