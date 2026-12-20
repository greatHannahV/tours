/* eslint-disable */
import axios from 'axios';
import { showAlert } from './alerts';

export const bookTour = async (tourId, dateId) => {
  try {
    const session = await axios(
      `/api/v1/bookings/checkout-session/${tourId}/${dateId}`,
    );

    window.location.assign(session.data.session.url);
    return true;
  } catch (err) {
    showAlert('error', err.response?.data?.message || err.message);
    return false;
  }
};
