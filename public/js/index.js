/* eslint-disable */
import '@babel/polyfill';
import { login, loginTwoFactor, signup, logout } from './login';
import { displayMap } from './mapbox';
import { updateSettings } from './updateSettings';
import { bookTour } from './stripe';
import { createReview, updateReview, deleteReview } from './reviews';
import { toggleFavourite } from './favourites';
import { submitManageForm, deleteResource } from './manage';

const mapBox = document.getElementById('map');
const loginForm = document.querySelector('.form--login');
const logoutBtn = document.querySelector('.nav__el--logout');
const userDataForm = document.querySelector('.form-user-data');
const userPasswordForm = document.querySelector('.form-user-password');
const btnSavePassword = document.querySelector('.btn-save-password ');
const bookBtn = document.getElementById('book-tour');
const signupForm = document.querySelector('.form--signup');
const reviewForm = document.querySelector('.form--review');
const reviewEditForms = document.querySelectorAll('.form--review-edit');
const favouriteBtn = document.getElementById('favourite-btn');
const manageForm = document.querySelector('.form--manage');
const manageDeleteBtns = document.querySelectorAll('.btn-manage-delete');

if (mapBox) {
  const locations = JSON.parse(mapBox.dataset.locations);
  if (locations.length === 0) {
    mapBox.textContent = 'This tour has no locations yet.';
  } else if (mapBox.dataset.mapboxToken) {
    displayMap(locations, mapBox.dataset.mapboxToken);
  } else {
    mapBox.textContent =
      'Map is unavailable. Configure MAPBOX_ACCESS_TOKEN to enable it.';
  }
}
if (loginForm) {
  // set after the password step when the account uses two-factor authentication
  let twoFactorToken;

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const codeInput = document.getElementById('two-factor-code');
    if (twoFactorToken) {
      return loginTwoFactor(twoFactorToken, codeInput.value);
    }

    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    twoFactorToken = await login(email, password);
    if (twoFactorToken) {
      document.getElementById('two-factor-group').hidden = false;
      codeInput.required = true;
      codeInput.focus();
    }
  });
}

if (signupForm) {
  signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.querySelector('.btn-signup');
    btn.textContent = 'Creating account...';
    const created = await signup(
      document.getElementById('name').value,
      document.getElementById('email').value,
      document.getElementById('password').value,
      document.getElementById('password-confirm').value,
    );
    btn.textContent = 'Sign up';
    if (created) signupForm.reset();
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener('click', logout);
}
if (userDataForm) {
  userDataForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = new FormData();
    form.append('name', document.getElementById('name').value);
    form.append('email', document.getElementById('email').value);
    form.append('photo', document.getElementById('photo').files[0]);

    updateSettings(form, 'data');
  });
}
if (userPasswordForm) {
  userPasswordForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const passwordCurrent = document.getElementById('password-current').value;
    const password = document.getElementById('password').value;
    const passwordConfirm = document.getElementById('password-confirm').value;
    if (btnSavePassword) btnSavePassword.textContent = 'Updating...';
    await updateSettings(
      { passwordCurrent, password, passwordConfirm },
      'password',
    );
    if (btnSavePassword) btnSavePassword.textContent = 'Save password';
    document.getElementById('password-current').value = '';
    document.getElementById('password').value = '';
    document.getElementById('password-confirm').value = '';
  });
}

if (bookBtn) {
  bookBtn.addEventListener('click', async (e) => {
    e.target.textContent = 'Processing...';
    const { tourId } = e.target.dataset;
    const dateId = document.getElementById('book-date').value;
    const redirecting = await bookTour(tourId, dateId);
    if (!redirecting) e.target.textContent = 'Book tour now!';
  });
}

// reviews carousel: the arrows move the list one card at a time
const reviewsList = document.querySelector('.reviews');
if (reviewsList) {
  const prevBtn = document.querySelector('.reviews__arrow--prev');
  const nextBtn = document.querySelector('.reviews__arrow--next');

  const move = (direction) => {
    const card = reviewsList.querySelector('.reviews__card');
    if (!card) return;
    const gap = parseFloat(getComputedStyle(reviewsList).columnGap) || 0;
    reviewsList.scrollBy({
      left: direction * (card.offsetWidth + gap),
      behavior: 'smooth',
    });
  };

  // an arrow is hidden when there is nothing more on that side
  const updateArrows = () => {
    const maxScroll = reviewsList.scrollWidth - reviewsList.clientWidth;
    prevBtn.hidden = reviewsList.scrollLeft <= 1;
    nextBtn.hidden = reviewsList.scrollLeft >= maxScroll - 1;
  };

  prevBtn.addEventListener('click', () => move(-1));
  nextBtn.addEventListener('click', () => move(1));
  reviewsList.addEventListener('scroll', updateArrows);
  window.addEventListener('resize', updateArrows);
  window.addEventListener('load', updateArrows);
  updateArrows();
}

if (reviewForm) {
  reviewForm.addEventListener('submit', (e) => {
    e.preventDefault();
    createReview(
      reviewForm.dataset.tourId,
      Number(document.getElementById('review-rating').value),
      document.getElementById('review-text').value,
    );
  });
}

reviewEditForms.forEach((form) => {
  const { reviewId } = form.dataset;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    updateReview(
      reviewId,
      Number(form.elements.rating.value),
      form.elements.review.value,
    );
  });
  form.querySelector('.btn-review-delete').addEventListener('click', () => {
    if (window.confirm('Delete this review?')) deleteReview(reviewId);
  });
});

if (favouriteBtn) {
  favouriteBtn.addEventListener('click', async () => {
    const wasFavourite = favouriteBtn.dataset.favourite === 'true';
    const isFavourite = await toggleFavourite(
      favouriteBtn.dataset.tourId,
      wasFavourite,
    );
    favouriteBtn.dataset.favourite = `${isFavourite}`;
    favouriteBtn.textContent = isFavourite
      ? 'Remove from favourites'
      : 'Add to favourites';
    favouriteBtn.classList.toggle('btn--outline', isFavourite);
    favouriteBtn.classList.toggle('btn--green', !isFavourite);
    favouriteBtn.blur();
  });
}

if (manageForm) {
  manageForm.addEventListener('submit', (e) => {
    e.preventDefault();
    submitManageForm(manageForm);
  });
}

manageDeleteBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (window.confirm('Delete this permanently?')) {
      deleteResource(btn.dataset.url);
    }
  });
});
