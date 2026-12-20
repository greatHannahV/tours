const Booking = require('../models/bookingModel');
const Review = require('../models/reviewModel');
const catchAsync = require('../utils/catchAsync');
const Tour = require('../models/tourModel');
const User = require('../models/userModel');
const AppError = require('../utils/appError');

exports.getOverview = catchAsync(async (req, res, next) => {
  const tours = await Tour.find();

  res.status(200).render('overview', {
    title: 'All Tours',
    tours,
  });
});

exports.getTour = catchAsync(async (req, res, next) => {
  const tour = await Tour.findOne({ slug: req.params.slug }).populate({
    path: 'reviews',
    fields: 'review rating user',
  });
  if (!tour) {
    return next(new AppError('There is no tour with that name', 404));
  }

  // what the page shows depends on the visitor's history with this tour
  const { user } = res.locals;
  let hasBooked = false;
  let canReview = false;
  let isFavourite = false;
  if (user) {
    hasBooked = !!(await Booking.exists({ tour: tour.id, user: user.id }));
    const hasReviewed = tour.reviews.some(
      (review) => review.user && review.user.id === user.id,
    );
    canReview = hasBooked && !hasReviewed && user.role === 'user';
    isFavourite = user.favouriteTours.some((id) => id.equals(tour._id));
  }

  res.status(200).render('tour', {
    title: `${tour.name} Tour`,
    tour,
    hasBooked,
    canReview,
    isFavourite,
    mapboxToken: process.env.MAPBOX_ACCESS_TOKEN,
  });
});

exports.getLoginForm = catchAsync(async (req, res, next) => {
  res.status(200).render('login', {
    title: 'Log into your account',
  });
});

exports.getSignupForm = catchAsync(async (req, res, next) => {
  res.status(200).render('signup', {
    title: 'Create your account',
  });
});

exports.getAccount = catchAsync(async (req, res, next) => {
  res.status(200).render('account', {
    title: 'Your account',
    activeNav: 'settings',
    user: req.user,
  });
});
exports.updateUserData = catchAsync(async (req, res, next) => {
  const updatedUser = await User.findByIdAndUpdate(
    req.user.id,
    {
      name: req.body.name,
      email: req.body.email,
    },
    {
      new: true,
      runValidators: true,
    },
  );
  res.status(200).render('account', {
    title: 'Your account ',
    activeNav: 'settings',
    user: updatedUser,
  });
});

exports.getMyTours = catchAsync(async (req, res, next) => {
  const bookings = await Booking.find({ user: req.user.id });
  const tourIds = bookings.map((el) => el.tour);
  const tours = await Tour.find({ _id: { $in: tourIds } });
  res.status(200).render('overview', {
    title: 'My Tours',
    tours,
  });
});

exports.getMyFavourites = catchAsync(async (req, res, next) => {
  const tours = await Tour.find({ _id: { $in: req.user.favouriteTours } });
  res.status(200).render('overview', {
    title: 'My favourite tours',
    tours,
    emptyMessage: 'You have no favourite tours yet.',
  });
});

exports.getMyReviews = catchAsync(async (req, res, next) => {
  const reviews = await Review.find({ user: req.user.id })
    .populate({ path: 'tour', select: 'name slug' })
    .sort('-createdAt');
  res.status(200).render('myReviews', {
    title: 'My reviews',
    activeNav: 'reviews',
    reviews,
  });
});
