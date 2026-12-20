const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const Tour = require('../models/tourModel');
const Booking = require('../models/bookingModel');
const AppError = require('../utils/appError');
const catchAsync = require('../utils/catchAsync');
const factory = require('./handlerFactory');

exports.getCheckoutSession = catchAsync(async (req, res, next) => {
  const tour = await Tour.findById(req.params.tourId);
  if (!tour) {
    return next(new AppError('There is no tour with that ID', 404));
  }

  // the user books one specific date, so check it before taking payment
  const tourDate = tour.startDates.id(req.params.dateId);
  if (!tourDate) {
    return next(new AppError('This tour does not have the selected date', 400));
  }
  if (tourDate.soldOut || tourDate.participants >= tour.maxGroupSize) {
    return next(new AppError('Sorry, this date is sold out', 400));
  }
  if (await Booking.exists({ tour: tour.id, user: req.user.id })) {
    return next(new AppError('You have already booked this tour', 400));
  }

  const session = await stripe.checkout.sessions.create({
    allowed_payment_method_types: ['card'],
    success_url: `${req.protocol}://${req.get('host')}/?tour=${req.params.tourId}&user=${req.user.id}&price=${tour.price}&date=${tourDate.id}`,
    cancel_url: `${req.protocol}://${req.get('host')}/tour/${tour.slug}`,
    customer_email: req.user.email,
    client_reference_id: req.params.tourId,
    mode: 'payment',
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: Math.round(tour.price * 100),
          product_data: {
            name: `${tour.name} Tour (${tourDate.date.toLocaleDateString('en-us', { dateStyle: 'medium' })})`,
            description: tour.summary,
          },
        },
      },
    ],
  });
  res.status(200).json({
    status: 'success',
    session,
  });
});

exports.createBookingCheckout = catchAsync(async (req, res, next) => {
  const { tour, user, price, date } = req.query;
  if (!tour || !user || !price || !date) {
    return next();
  }
  // the Booking model takes the seat on that date (or fails if it is full)
  await Booking.create({ tour, user, price, startDate: date });
  res.redirect(req.originalUrl.split('?')[0]);
});

// for POST /tours/:tourId/bookings and POST /users/:userId/bookings
exports.setTourUserIds = (req, res, next) => {
  if (req.params.tourId) req.body.tour = req.params.tourId;
  if (req.params.userId) req.body.user = req.params.userId;
  next();
};

exports.createBooking = factory.createOne(Booking);
exports.getBooking = factory.getOne(Booking);
exports.getAllBookings = factory.getAll(Booking);
exports.updateBooking = factory.updateOne(Booking);
exports.deleteBooking = factory.deleteOne(Booking);
