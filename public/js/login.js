/* eslint-disable */
import axios from 'axios';
import { showAlert } from './alerts';

const errorMessage = (err) =>
  err.response?.data?.message || err.message || 'Something went wrong';

const loggedIn = () => {
  showAlert('success', 'Logged in successfully');
  window.setTimeout(() => {
    location.assign('/');
  }, 1500);
};

// Returns a twoFactorToken when the account needs a code as a second step
export const login = async (email, password) => {
  try {
    const res = await axios({
      method: 'POST',
      url: '/api/v1/users/login',
      data: {
        email,
        password,
      },
    });

    if (res.data.status === '2fa_required') return res.data.twoFactorToken;
    if (res.data.status === 'success') loggedIn();
  } catch (err) {
    showAlert('error', errorMessage(err));
  }
};

export const loginTwoFactor = async (twoFactorToken, code) => {
  try {
    const res = await axios({
      method: 'POST',
      url: '/api/v1/users/login/2fa',
      data: { twoFactorToken, code },
    });

    if (res.data.status === 'success') loggedIn();
  } catch (err) {
    showAlert('error', errorMessage(err));
  }
};

export const signup = async (name, email, password, passwordConfirm) => {
  try {
    const res = await axios({
      method: 'POST',
      url: '/api/v1/users/signup',
      data: { name, email, password, passwordConfirm },
    });

    if (res.data.status === 'success') {
      showAlert(
        'success',
        'Account created! Check your email and click the link to confirm it.',
      );
      return true;
    }
  } catch (err) {
    showAlert('error', errorMessage(err));
  }
  return false;
};

export const logout = async () => {
  try {
    const res = await axios({
      method: 'GET',
      url: '/api/v1/users/logout',
    });

    if (res.data.status === 'success') {
      location.assign('/');
    }
  } catch (err) {
    showAlert('error', 'Error logging out! Try again');
  }
};
