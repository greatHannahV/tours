const mongoose = require('mongoose');
const Tour = require('./tourModel');
const AppError = require('../utils/appError');

const bookingSchema = new mongoose.Schema({
  tour: {
    type: mongoose.Schema.ObjectId,
    ref: 'Tour',
    required: [true, 'Booking must belong to a Tour'],
  },
  user: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: [true, 'Booking must belong to a User'],
  },
  // _id of one of the entries in tour.startDates
  startDate: {
    type: mongoose.Schema.ObjectId,
    required: [true, 'Booking must be for one of the tour dates'],
  },
  // copy of that entry's date, filled in when the booking is created
  date: Date,
  price: {
    type: Number,

    required: [true, 'Booking must have a price'],
  },
  createdAt: {
    type: Date,
    default: Date.now(),
  },
  paid: {
    type: Boolean,
    default: true,
  },
});

// a user can book a tour only once
bookingSchema.index({ tour: 1, user: 1 }, { unique: true });

bookingSchema.statics.releaseSeat = function (tourId, startDateId) {
  return Tour.updateOne(
    {
      _id: tourId,
      startDates: {
        $elemMatch: { _id: startDateId, participants: { $gt: 0 } },
      },
    },
    {
      $inc: { 'startDates.$.participants': -1 },
      $set: { 'startDates.$.soldOut': false },
    },
  );
};

// Every new booking takes one seat on the chosen date. This lives in the
// model so it also applies to bookings created through the admin API.
bookingSchema.pre('save', async function () {
  if (!this.isNew) return;

  if (await this.constructor.exists({ tour: this.tour, user: this.user })) {
    throw new AppError('This tour is already booked by this user', 400);
  }

  const tour = await Tour.findById(this.tour);
  const tourDate = tour && tour.startDates.id(this.startDate);
  if (!tourDate) {
    throw new AppError('This tour does not have the selected date', 400);
  }

  // The seat check and the increment are one database operation, so two
  // people booking the last seat at the same time cannot both get it.
  const reserved = await Tour.findOneAndUpdate(
    {
      _id: tour._id,
      startDates: {
        $elemMatch: {
          _id: tourDate._id,
          participants: { $lt: tour.maxGroupSize },
        },
      },
    },
    { $inc: { 'startDates.$.participants': 1 } },
    { new: true },
  );
  if (!reserved) {
    throw new AppError('Sorry, this date is sold out', 400);
  }
  this.$locals.seatReserved = true;
  this.date = tourDate.date;

  if (
    reserved.startDates.id(tourDate._id).participants >= reserved.maxGroupSize
  ) {
    await Tour.updateOne(
      { _id: tour._id, 'startDates._id': tourDate._id },
      { $set: { 'startDates.$.soldOut': true } },
    );
  }
});

// If saving fails after the seat was taken (for example the unique index
// rejects a duplicate), give the seat back.
bookingSchema.post('save', (error, doc, next) => {
  if (!doc.$locals.seatReserved) return next(error);
  doc.constructor
    .releaseSeat(doc.tour, doc.startDate)
    .then(() => next(error), () => next(error));
});

// Deleting a booking frees its seat
bookingSchema.post('findOneAndDelete', async (doc) => {
  const tourId = doc && doc.tour && (doc.tour._id || doc.tour);
  if (tourId && doc.startDate) {
    await doc.constructor.releaseSeat(tourId, doc.startDate);
  }
});

bookingSchema.pre(/^find/, function (next) {
  this.populate('user').populate({ path: 'tour', select: 'name' });

  next();
});
const Booking = mongoose.model('Booking', bookingSchema);
module.exports = Booking;
