/* eslint-disable */
import axios from 'axios';
import { showAlert } from './alerts';

const errorMessage = (err) =>
  err.response?.data?.message || err.message || 'Something went wrong';

export const createReview = async (tourId, rating, review) => {
  try {
    await axios({
      method: 'POST',
      url: `/api/v1/tours/${tourId}/reviews`,
      data: { rating, review },
    });
    showAlert('success', 'Thank you for your review!');
    window.setTimeout(() => location.reload(), 1500);
  } catch (err) {
    showAlert('error', errorMessage(err));
  }
};

export const updateReview = async (reviewId, rating, review) => {
  try {
    await axios({
      method: 'PATCH',
      url: `/api/v1/reviews/${reviewId}`,
      data: { rating, review },
    });
    showAlert('success', 'Review updated');
  } catch (err) {
    showAlert('error', errorMessage(err));
  }
};

export const deleteReview = async (reviewId) => {
  try {
    await axios({
      method: 'DELETE',
      url: `/api/v1/reviews/${reviewId}`,
    });
    showAlert('success', 'Review deleted');
    window.setTimeout(() => location.reload(), 1000);
  } catch (err) {
    showAlert('error', errorMessage(err));
  }
};
