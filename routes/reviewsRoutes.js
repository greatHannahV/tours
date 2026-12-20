const express = require('express');

const reviewsController = require('../controllers/reviewController');
const authController = require('../controllers/authController');

const router = express.Router({ mergeParams: true });

router.use(authController.protect);

router
  .route('/')
  .get(reviewsController.getAllReviews)
  .post(
    authController.restrictTo('user', 'admin'),
    reviewsController.setTourUserIds,
    reviewsController.checkBooked,
    reviewsController.createReview,
  );

router
  .route('/:id')
  .get(reviewsController.getReview)
  .patch(
    authController.restrictTo('user', 'admin'),
    reviewsController.checkOwner,
    reviewsController.updateReview,
  )
  .delete(
    authController.restrictTo('user', 'admin'),
    reviewsController.checkOwner,
    reviewsController.deleteReview,
  );

module.exports = router;
