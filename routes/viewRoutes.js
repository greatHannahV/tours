const express = require('express');

const authController = require('../controllers/authController');
const {
  getOverview,
  getTour,
  getLoginForm,
  getSignupForm,
  getAccount,
  updateUserData,
  getMyTours,
  getMyFavourites,
  getMyReviews,
} = require('../controllers/viewsController');
const manageController = require('../controllers/manageController');
const { createBookingCheckout } = require('../controllers/bookingController');

const router = express.Router();

router.get('/', createBookingCheckout, authController.isLoggedIn, getOverview);
router.get('/tour/:slug', authController.isLoggedIn, getTour);
router.get('/login', authController.isLoggedIn, getLoginForm);
router.get('/signup', authController.isLoggedIn, getSignupForm);
router.get('/confirm-email/:token', authController.confirmEmailView);
router.get('/me', authController.protect, getAccount);
router.get('/my-tours', authController.protect, getMyTours);
router.get('/my-favourites', authController.protect, getMyFavourites);
router.get('/my-reviews', authController.protect, getMyReviews);

router.post('/submit-user-data', authController.protect, updateUserData);

// admin pages
router.use(
  '/manage',
  authController.protect,
  authController.restrictTo('admin'),
);
router.get('/manage/:resource', manageController.getList);
router.get('/manage/:resource/new', manageController.getCreateForm);
router.get('/manage/:resource/:id', manageController.getEditForm);

module.exports = router;
