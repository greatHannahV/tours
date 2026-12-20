const Review = require('../models/reviewModel');
const Booking = require('../models/bookingModel');
const AppError = require('../utils/appError');
const catchAsync = require('../utils/catchAsync');
const factory = require('./handlerFactory');

exports.setTourUserIds = (req, res, next) => {
  if (!req.body.tour) req.body.tour = req.params.tourId;
  // only an admin may write a review in the name of another user
  if (req.user.role !== 'admin' || !req.body.user) req.body.user = req.user.id;
  next();
};

// users can only review a tour they have booked
exports.checkBooked = catchAsync(async (req, res, next) => {
  if (req.user.role === 'admin') return next();
  if (!req.body.tour) {
    return next(new AppError('Review must belong to a tour', 400));
  }
  const booked = await Booking.exists({
    tour: req.body.tour,
    user: req.user.id,
  });
  if (!booked) {
    return next(
      new AppError('You can only review a tour that you have booked', 403),
    );
  }
  next();
});

// users can only change or delete their own reviews
exports.checkOwner = catchAsync(async (req, res, next) => {
  if (req.user.role === 'admin') return next();
  const review = await Review.findById(req.params.id);
  if (!review) {
    return next(new AppError('No document found with that ID', 404));
  }
  if (!review.user || review.user.id !== req.user.id) {
    return next(new AppError('You can only change your own reviews', 403));
  }
  if (req.body) {
    // the tour and the author of a review cannot be changed
    const { review: text, rating } = req.body;
    req.body = {};
    if (text !== undefined) req.body.review = text;
    if (rating !== undefined) req.body.rating = rating;
  }
  next();
});

exports.getAllReviews = factory.getAll(Review);
exports.createReview = factory.createOne(Review);
exports.deleteReview = factory.deleteOne(Review);
exports.updateReview = factory.updateOne(Review);
exports.getReview = factory.getOne(Review);
