/* eslint-disable */
import axios from 'axios';
import { showAlert } from './alerts';

// Returns the new state (true = in favourites), or the old one on failure
export const toggleFavourite = async (tourId, isFavourite) => {
  try {
    const res = await axios({
      method: isFavourite ? 'DELETE' : 'POST',
      url: `/api/v1/tours/${tourId}/favourite`,
    });
    return res.data.data.favourite;
  } catch (err) {
    showAlert('error', err.response?.data?.message || err.message);
    return isFavourite;
  }
};
