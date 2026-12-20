const express = require('express');

const router = express.Router();
const userController = require('../controllers/userController');
const authController = require('../controllers/authController');
const bookingRouter = require('./bookingRoutes');

// GET /users/:userId/bookings (the booking router does its own access checks)
router.use('/:userId/bookings', bookingRouter);

router.post('/signup', authController.signup);
router.get('/confirmEmail/:token', authController.confirmEmail);
router.post('/resendConfirmation', authController.resendConfirmation);
router.post('/login', authController.login);
router.post('/login/2fa', authController.loginTwoFactor);
router.post('/refresh', authController.refresh);
router.get('/logout', authController.logout);
router.post('/forgotPassword', authController.forgotPassword);
router.patch('/resetPassword/:token', authController.resetPassword);

router.use(authController.protect);

router.patch(
  '/updateMyPassword',

  authController.updatePassword,
);
router.post('/2fa/setup', authController.setupTwoFactor);
router.post('/2fa/enable', authController.enableTwoFactor);
router.post('/2fa/disable', authController.disableTwoFactor);
router.get('/me', userController.getMe, userController.getUser);
router.get('/me/favourites', userController.getMyFavourites);
router.patch(
  '/updateMe',
  userController.uploadUserPhoto,
  userController.resizeUserPhoto,
  userController.updateMe,
);
router.delete('/deleteMe', userController.deleteMe);

router.use(authController.restrictTo('admin'));

router
  .route('/')
  .get(userController.getAllUsers)
  .post(userController.createUser);
router
  .route('/:id')
  .get(userController.getUser)
  .patch(userController.updateUser)
  .delete(userController.deleteUser);

module.exports = router;
