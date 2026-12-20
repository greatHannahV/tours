const express = require('express');

const bookingController = require('../controllers/bookingController');
const authController = require('../controllers/authController');

// mergeParams: also mounted at /tours/:tourId/bookings and /users/:userId/bookings
const router = express.Router({ mergeParams: true });

router.use(authController.protect);
router.get(
  '/checkout-session/:tourId/:dateId',
  bookingController.getCheckoutSession,
);
router.use(authController.restrictTo('admin', 'lead-guide'));
router
  .route('/')
  .get(bookingController.getAllBookings)
  .post(bookingController.setTourUserIds, bookingController.createBooking);
router
  .route('/:id')
  .get(bookingController.getBooking)
  .patch(bookingController.updateBooking)
  .delete(bookingController.deleteBooking);

module.exports = router;
