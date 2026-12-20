// The admin "Manage" pages. One list page and one form page serve all four
// resources: this file only describes which columns and form fields each
// resource has. The forms send their data to the normal JSON API.
const Tour = require('../models/tourModel');
const User = require('../models/userModel');
const Review = require('../models/reviewModel');
const Booking = require('../models/bookingModel');
const AppError = require('../utils/appError');
const catchAsync = require('../utils/catchAsync');

const shortDate = (date) =>
  new Date(date).toLocaleDateString('en-us', { dateStyle: 'medium' });

const loadTourOptions = async () =>
  (await Tour.find().select('name')).map((tour) => ({
    value: tour.id,
    label: tour.name,
  }));

const loadUserOptions = async () =>
  (await User.find().select('name email')).map((user) => ({
    value: user.id,
    label: `${user.name} (${user.email})`,
  }));

// one option per date of every tour: choosing it sets both tour and startDate
const loadTourDateOptions = async () => {
  const tours = await Tour.find().select('name maxGroupSize startDates');
  return tours.flatMap((tour) =>
    tour.startDates.map((el) => ({
      value: `${tour.id}|${el.id}`,
      label: `${tour.name}, ${shortDate(el.date)} (${el.participants}/${tour.maxGroupSize})`,
      disabled: el.soldOut,
    })),
  );
};

// Field types are turned into JSON values by public/js/manage.js.
// "createOnly" fields are left out of the edit form.
const RESOURCES = {
  tours: {
    Model: Tour,
    title: 'tours',
    api: '/api/v1/tours',
    columns: [
      { label: 'Name', path: 'name' },
      { label: 'Price', path: 'price' },
      { label: 'Difficulty', path: 'difficulty' },
      { label: 'Days', path: 'duration' },
      { label: 'Group size', path: 'maxGroupSize' },
      { label: 'Rating', path: 'ratingsAverage' },
    ],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      {
        name: 'duration',
        label: 'Duration (days)',
        type: 'number',
        required: true,
      },
      {
        name: 'maxGroupSize',
        label: 'Maximum group size',
        type: 'number',
        required: true,
      },
      {
        name: 'difficulty',
        label: 'Difficulty',
        type: 'select',
        options: ['easy', 'medium', 'difficult'],
        required: true,
      },
      { name: 'price', label: 'Price', type: 'number', required: true },
      { name: 'summary', label: 'Summary', type: 'text', required: true },
      { name: 'description', label: 'Description', type: 'textarea' },
      {
        name: 'imageCover',
        label: 'Cover image (file name in /img/tours)',
        type: 'text',
        required: true,
      },
      { name: 'startLocation.type', type: 'hidden', value: 'Point' },
      {
        name: 'startLocation.description',
        label: 'Start location',
        type: 'text',
      },
      {
        name: 'startLocation.address',
        label: 'Start address',
        type: 'text',
      },
      {
        name: 'startLocation.coordinates',
        label: 'Start coordinates (longitude, latitude)',
        type: 'numbers',
        required: true,
      },
      {
        name: 'startDates',
        label: 'Start dates (one per line, YYYY-MM-DD)',
        type: 'dates',
      },
      {
        name: 'guides',
        label: 'Guides (user IDs, comma separated)',
        type: 'ids',
      },
      { name: 'locations', label: 'Locations (JSON array)', type: 'json' },
    ],
  },
  users: {
    Model: User,
    title: 'users',
    api: '/api/v1/users',
    columns: [
      { label: 'Name', path: 'name' },
      { label: 'Email', path: 'email' },
      { label: 'Role', path: 'role' },
    ],
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'email', label: 'Email address', type: 'email', required: true },
      {
        name: 'role',
        label: 'Role',
        type: 'select',
        options: ['user', 'guide', 'lead-guide', 'admin'],
        required: true,
      },
      {
        name: 'password',
        label: 'Password',
        type: 'password',
        required: true,
        createOnly: true,
      },
      {
        name: 'passwordConfirm',
        label: 'Confirm password',
        type: 'password',
        required: true,
        createOnly: true,
      },
    ],
  },
  reviews: {
    Model: Review,
    title: 'reviews',
    api: '/api/v1/reviews',
    populate: { path: 'tour', select: 'name' },
    columns: [
      { label: 'Tour', path: 'tour.name' },
      { label: 'User', path: 'user.name' },
      { label: 'Rating', path: 'rating' },
      { label: 'Review', path: 'review' },
    ],
    fields: [
      {
        name: 'tour',
        label: 'Tour',
        type: 'select',
        loadOptions: loadTourOptions,
        required: true,
        createOnly: true,
      },
      {
        name: 'user',
        label: 'User',
        type: 'select',
        loadOptions: loadUserOptions,
        required: true,
        createOnly: true,
      },
      {
        name: 'rating',
        label: 'Rating',
        type: 'select',
        options: ['5', '4', '3', '2', '1'],
        valueType: 'number',
        required: true,
      },
      { name: 'review', label: 'Review', type: 'textarea', required: true },
    ],
  },
  bookings: {
    Model: Booking,
    title: 'bookings',
    api: '/api/v1/bookings',
    columns: [
      { label: 'Tour', path: 'tour.name' },
      { label: 'User', path: 'user.name' },
      { label: 'Tour date', path: 'date' },
      { label: 'Price', path: 'price' },
      { label: 'Paid', path: 'paid' },
    ],
    fields: [
      {
        name: 'tourDate',
        label: 'Tour and date',
        type: 'select',
        valueType: 'tourDate',
        loadOptions: loadTourDateOptions,
        required: true,
        createOnly: true,
      },
      {
        name: 'user',
        label: 'User',
        type: 'select',
        loadOptions: loadUserOptions,
        required: true,
        createOnly: true,
      },
      { name: 'price', label: 'Price', type: 'number', required: true },
      { name: 'paid', label: 'Paid', type: 'checkbox', value: true },
    ],
  },
};

const getPath = (doc, path) =>
  path
    .split('.')
    .reduce((value, key) => (value == null ? value : value[key]), doc);

const formatCell = (value) => {
  if (value == null || value === '') return '-';
  if (value instanceof Date) return shortDate(value);
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  const text = String(value);
  return text.length > 70 ? `${text.slice(0, 70)}...` : text;
};

// the text shown in a form input for a value stored in the database
const formatFieldValue = (field, value) => {
  if (value == null) return '';
  switch (field.type) {
    case 'dates':
      return value
        .map((el) => el.date.toISOString().slice(0, 10))
        .join('\n');
    case 'ids':
      return value.map((el) => el.id || String(el)).join(', ');
    case 'numbers':
      return value.join(', ');
    case 'json':
      return JSON.stringify(value, null, 2);
    case 'checkbox':
      return !!value;
    default:
      return String(value);
  }
};

const buildFields = async (resource, doc) => {
  const fields = resource.fields.filter(
    (field) => !(doc && field.createOnly),
  );
  return Promise.all(
    fields.map(async (field) => {
      const built = { ...field, valueType: field.valueType || field.type };
      if (field.loadOptions) built.options = await field.loadOptions();
      if (built.options) {
        built.options = built.options.map((option) =>
          typeof option === 'string'
            ? { value: option, label: option }
            : option,
        );
      }
      if (doc && field.type !== 'hidden') {
        built.value = formatFieldValue(field, getPath(doc, field.name));
      }
      // the browser needs the stored dates to keep their seat counts on save
      if (doc && field.type === 'dates') {
        built.existing = JSON.stringify(doc.startDates);
      }
      return built;
    }),
  );
};

const getResource = (req, next) => {
  const resource = RESOURCES[req.params.resource];
  if (!resource) {
    next(new AppError('There is no such page', 404));
    return null;
  }
  return resource;
};

exports.getList = catchAsync(async (req, res, next) => {
  const resource = getResource(req, next);
  if (!resource) return;

  let query = resource.Model.find().sort('-_id').limit(200);
  if (resource.populate) query = query.populate(resource.populate);
  const docs = await query;

  res.status(200).render('manageList', {
    title: `Manage ${resource.title}`,
    activeNav: `manage-${req.params.resource}`,
    resourceName: req.params.resource,
    resource,
    rows: docs.map((doc) => ({
      id: doc.id,
      cells: resource.columns.map((column) =>
        formatCell(getPath(doc, column.path)),
      ),
    })),
  });
});

exports.getCreateForm = catchAsync(async (req, res, next) => {
  const resource = getResource(req, next);
  if (!resource) return;

  res.status(200).render('manageForm', {
    title: `New ${resource.title.slice(0, -1)}`,
    activeNav: `manage-${req.params.resource}`,
    resourceName: req.params.resource,
    method: 'POST',
    url: resource.api,
    fields: await buildFields(resource, null),
  });
});

exports.getEditForm = catchAsync(async (req, res, next) => {
  const resource = getResource(req, next);
  if (!resource) return;

  const doc = await resource.Model.findById(req.params.id);
  if (!doc) {
    return next(new AppError('No document found with that ID', 404));
  }

  res.status(200).render('manageForm', {
    title: `Edit ${resource.title.slice(0, -1)}`,
    activeNav: `manage-${req.params.resource}`,
    resourceName: req.params.resource,
    method: 'PATCH',
    url: `${resource.api}/${doc.id}`,
    fields: await buildFields(resource, doc),
  });
});
