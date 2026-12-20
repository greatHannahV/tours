// One-off migration: turns tour.startDates from plain dates into
// { date, participants, soldOut } objects.
// Run once from the project root: node dev-data/data/migrate-start-dates.js
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const Tour = require('../../models/tourModel');

dotenv.config({
  path: './config.env',
});

const DB = process.env.DATABASE.replace(
  '<PASSWORD>',
  process.env.DATABASE_PASSWORD,
);

const migrate = async () => {
  await mongoose.connect(DB);
  // the raw collection is used so Mongoose does not try to read the old shape
  const tours = await Tour.collection.find({}).toArray();
  let changed = 0;

  await Promise.all(
    tours.map(async (tour) => {
      const dates = tour.startDates || [];
      const isOldShape = (el) => el instanceof Date || typeof el === 'string';
      if (!dates.some(isOldShape)) return;

      const startDates = dates.map((el) =>
        isOldShape(el)
          ? {
              _id: new mongoose.Types.ObjectId(),
              date: new Date(el),
              participants: 0,
              soldOut: false,
            }
          : el,
      );
      await Tour.collection.updateOne(
        { _id: tour._id },
        { $set: { startDates } },
      );
      changed += 1;
    }),
  );

  console.log(`${changed} of ${tours.length} tours migrated`);
  process.exit();
};

migrate().catch((err) => {
  console.log(err);
  process.exit(1);
});
