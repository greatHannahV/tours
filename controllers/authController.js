const crypto = require('crypto');
const { promisify } = require('util');
const jwt = require('jsonwebtoken');
const catchAsync = require('../utils/catchAsync');
const User = require('../models/userModel');
const RefreshToken = require('../models/refreshTokenModel');
const AppError = require('../utils/appError');
const Email = require('../utils/email');
const totp = require('../utils/totp');

// The access token (JWT) is short-lived. The long-lived refresh token is what
// keeps a user logged in: it is exchanged for a new access token when needed.
const ACCESS_TOKEN_MS =
  (Number(process.env.JWT_ACCESS_EXPIRES_IN_MINUTES) || 15) * 60 * 1000;
const TWO_FACTOR_TOKEN_SECONDS = 5 * 60;

const signAccessToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_MS / 1000,
  });

// "secure" cookies are only sent over https. Behind the host's proxy the
// original protocol is in the x-forwarded-proto header.
const cookieOptions = (req, lifetimeMs) => ({
  expires: new Date(Date.now() + lifetimeMs),
  httpOnly: true,
  sameSite: 'lax',
  secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
});

// Issues a new access + refresh token pair and stores both in cookies
const startSession = async (user, req, res) => {
  const token = signAccessToken(user._id);
  const refreshToken = await RefreshToken.issue(user._id);

  res.cookie('jwt', token, cookieOptions(req, ACCESS_TOKEN_MS));
  res.cookie(
    'refreshToken',
    refreshToken,
    cookieOptions(req, RefreshToken.LIFETIME_MS),
  );
  return { token, refreshToken };
};

const createSendToken = async (user, statusCode, req, res) => {
  const tokens = await startSession(user, req, res);
  user.password = undefined;
  user.twoFactorSecret = undefined;

  res.status(statusCode).json({
    status: 'success',
    ...tokens,
    data: {
      user: user,
    },
  });
};

const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

const sendConfirmationEmail = async (user, req) => {
  const confirmToken = user.createEmailConfirmToken();
  await user.save({ validateBeforeSave: false });
  const url = `${req.protocol}://${req.get('host')}/confirm-email/${confirmToken}`;
  await new Email(user, url).sendEmailConfirmation();
};

exports.signup = catchAsync(async (req, res, next) => {
  const newUser = await User.create({
    name: req.body.name,
    email: req.body.email,
    password: req.body.password,
    passwordConfirm: req.body.passwordConfirm,
    passwordChangedAt: req.body.passwordChangedAt,
    emailConfirmed: false,
  });

  try {
    await sendConfirmationEmail(newUser, req);
  } catch (err) {
    return next(
      new AppError(
        'Your account was created, but the confirmation email could not be sent. Request a new one at /api/v1/users/resendConfirmation',
        500,
      ),
    );
  }

  // no tokens yet: the user has to confirm the email address first
  res.status(201).json({
    status: 'success',
    message: 'Account created. Please confirm your email address to log in.',
  });
});

exports.resendConfirmation = catchAsync(async (req, res, next) => {
  const user = await User.findOne({ email: req.body.email });
  if (user && user.emailConfirmed === false) {
    await sendConfirmationEmail(user, req);
  }
  // same answer either way, so this cannot be used to find out who has an account
  res.status(200).json({
    status: 'success',
    message:
      'If this account is waiting for confirmation, a new email has been sent.',
  });
});

const confirmEmailToken = async (token, req) => {
  const user = await User.findOne({
    emailConfirmToken: hashToken(token),
    emailConfirmExpires: { $gt: Date.now() },
  });
  if (!user) return null;

  user.emailConfirmed = true;
  user.emailConfirmToken = undefined;
  user.emailConfirmExpires = undefined;
  await user.save({ validateBeforeSave: false });

  // a failed welcome email must not undo the confirmation
  const url = `${req.protocol}://${req.get('host')}/me`;
  new Email(user, url).sendWelcome().catch(() => {});
  return user;
};

exports.confirmEmail = catchAsync(async (req, res, next) => {
  const user = await confirmEmailToken(req.params.token, req);
  if (!user) {
    return next(new AppError('The token is invalid or expired', 400));
  }
  await createSendToken(user, 200, req, res);
});

// the link in the email opens this one in the browser
exports.confirmEmailView = catchAsync(async (req, res, next) => {
  const user = await confirmEmailToken(req.params.token, req);
  if (!user) {
    return next(
      new AppError('This confirmation link is invalid or has expired', 400),
    );
  }
  await startSession(user, req, res);
  res.redirect('/me');
});

exports.login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return next(new AppError('Please provide email and password', 400));
  }
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.correctPassword(password, user.password))) {
    return next(new AppError('Incorrect email or password', 401));
  }
  if (user.emailConfirmed === false) {
    return next(
      new AppError(
        'Please confirm your email address first. Check your inbox for the link.',
        403,
      ),
    );
  }

  // Password is correct, but with 2FA that is only step one. The client gets a
  // short-lived token that proves step one and is useless for anything else.
  if (user.twoFactorEnabled) {
    const twoFactorToken = jwt.sign(
      { id: user._id, purpose: '2fa' },
      process.env.JWT_SECRET,
      { expiresIn: TWO_FACTOR_TOKEN_SECONDS },
    );
    return res.status(200).json({
      status: '2fa_required',
      twoFactorToken,
    });
  }

  await createSendToken(user, 200, req, res);
});

exports.loginTwoFactor = catchAsync(async (req, res, next) => {
  const { twoFactorToken, code } = req.body;
  if (!twoFactorToken || !code) {
    return next(
      new AppError('Please provide the twoFactorToken and the code', 400),
    );
  }
  const decoded = await promisify(jwt.verify)(
    twoFactorToken,
    process.env.JWT_SECRET,
  );
  const user =
    decoded.purpose === '2fa' &&
    (await User.findById(decoded.id).select('+twoFactorSecret'));

  if (
    !user ||
    !user.twoFactorEnabled ||
    !totp.verify(user.twoFactorSecret, code)
  ) {
    return next(new AppError('Invalid authentication code', 401));
  }
  await createSendToken(user, 200, req, res);
});

exports.refresh = catchAsync(async (req, res, next) => {
  const refreshToken =
    (req.body && req.body.refreshToken) || req.cookies.refreshToken;
  const userId = refreshToken && (await RefreshToken.rotate(refreshToken));
  const user = userId && (await User.findById(userId));
  if (!user) {
    return next(
      new AppError('Invalid or expired refresh token. Please log in!', 401),
    );
  }
  await createSendToken(user, 200, req, res);
});

exports.logout = catchAsync(async (req, res, next) => {
  const refreshToken =
    req.cookies.refreshToken || (req.body && req.body.refreshToken);
  if (refreshToken) await RefreshToken.revoke(refreshToken);

  res.clearCookie('jwt');
  res.clearCookie('refreshToken');
  res.status(200).json({ status: 'success' });
});

const verifyAccessToken = async (token) => {
  const decoded = await promisify(jwt.verify)(token, process.env.JWT_SECRET);

  // a token from the first login step of 2FA is not an access token
  if (decoded.purpose) {
    throw new AppError('Invalid token, please log in again', 401);
  }

  const currentUser = await User.findById(decoded.id);

  if (!currentUser) {
    throw new AppError(
      'The user belonging to this token does no longer exist',
      401,
    );
  }
  if (currentUser.changedPasswordAfter(decoded.iat)) {
    throw new AppError(
      'User recently changed password! Please log in again.',
      401,
    );
  }
  return currentUser;
};

// Finds the logged in user for a request, or returns null.
const authenticate = async (req, res) => {
  // API clients send the access token in the header and call /refresh themselves
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    return verifyAccessToken(req.headers.authorization.split(' ')[1]);
  }

  if (req.cookies.jwt) {
    try {
      return await verifyAccessToken(req.cookies.jwt);
    } catch (err) {
      // fall through and try the refresh token
    }
  }

  // Browser: the access cookie is gone or expired, so quietly swap the
  // refresh token for a new pair. The user stays logged in.
  if (req.cookies.refreshToken) {
    const userId = await RefreshToken.rotate(req.cookies.refreshToken);
    const user = userId && (await User.findById(userId));
    if (user) {
      await startSession(user, req, res);
      return user;
    }
  }
  return null;
};

exports.protect = catchAsync(async (req, res, next) => {
  const currentUser = await authenticate(req, res);

  if (!currentUser) {
    return next(new AppError('You are not logged in! Please log in!', 401));
  }
  req.user = currentUser;
  res.locals.user = currentUser;
  next();
});
//only for rendered pages, no errors
exports.isLoggedIn = async (req, res, next) => {
  try {
    const currentUser = await authenticate(req, res);
    if (currentUser) {
      req.user = currentUser;
      res.locals.user = currentUser;
    }
  } catch (err) {
    // not logged in
  }
  next();
};

exports.restrictTo =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError("You don't have permission to perform this action", 403),
      );
    }
    next();
  };

exports.forgotPassword = catchAsync(async (req, res, next) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user) {
    return next(new AppError('The user does no exist', 404));
  }
  const resetToken = user.createPasswordResetToken();
  await user.save({ validateBeforeSave: false });

  try {
    const resetURL = `${req.protocol}://${req.get('host')}/api/v1/users/resetPassword/${resetToken}`;
    await new Email(user, resetURL).sendPasswordReset();

    res.status(200).json({
      status: 'success',
      message: 'Token sent to email',
    });
  } catch (err) {
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save({ validateBeforeSave: false });
    return next(
      new AppError('There was an error sending the email! Try again!', 500),
    );
  }
});

exports.resetPassword = catchAsync(async (req, res, next) => {
  const user = await User.findOne({
    passwordResetToken: hashToken(req.params.token),
    passwordResetExpires: { $gt: Date.now() },
  });

  if (!user) {
    return next(new AppError('The token is invalid or expired', 404));
  }
  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;

  await user.save();
  // a changed password logs out every device
  await RefreshToken.revokeAllForUser(user._id);

  // a reset link must not be a way around two-factor authentication
  if (user.twoFactorEnabled) {
    return res.status(200).json({
      status: 'success',
      message: 'Password updated. Please log in.',
    });
  }
  await createSendToken(user, 200, req, res);
});

exports.updatePassword = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id).select('+password');

  if (!(await user.correctPassword(req.body.passwordCurrent, user.password))) {
    return next(new AppError('The current password is invalid', 401));
  }
  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;

  await user.save();
  await RefreshToken.revokeAllForUser(user._id);

  await createSendToken(user, 200, req, res);
});

// Two-factor step 1: create a secret and show it to the user, who adds it to
// an authenticator app. 2FA is not active until a code is confirmed.
exports.setupTwoFactor = catchAsync(async (req, res, next) => {
  if (req.user.twoFactorEnabled) {
    return next(
      new AppError('Two-factor authentication is already enabled', 400),
    );
  }
  const secret = totp.generateSecret();
  await User.findByIdAndUpdate(req.user.id, { twoFactorSecret: secret });

  res.status(200).json({
    status: 'success',
    data: {
      secret,
      otpauthUrl: totp.otpauthUrl(secret, req.user.email),
    },
  });
});

// Two-factor step 2: a correct code proves the app was set up
exports.enableTwoFactor = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id).select('+twoFactorSecret');
  if (!user.twoFactorSecret) {
    return next(
      new AppError('Please call /api/v1/users/2fa/setup first', 400),
    );
  }
  if (!totp.verify(user.twoFactorSecret, req.body.code)) {
    return next(new AppError('Invalid authentication code', 401));
  }
  user.twoFactorEnabled = true;
  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    status: 'success',
    message: 'Two-factor authentication is enabled',
  });
});

exports.disableTwoFactor = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user.id).select('+twoFactorSecret');
  if (!user.twoFactorEnabled) {
    return next(new AppError('Two-factor authentication is not enabled', 400));
  }
  if (!totp.verify(user.twoFactorSecret, req.body.code)) {
    return next(new AppError('Invalid authentication code', 401));
  }
  user.twoFactorEnabled = false;
  user.twoFactorSecret = undefined;
  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    status: 'success',
    message: 'Two-factor authentication is disabled',
  });
});
