/* eslint-disable */
// The admin "Manage" pages: turns a form into JSON for the API
import axios from 'axios';
import { showAlert } from './alerts';

const errorMessage = (err) =>
  err.response?.data?.message || err.message || 'Something went wrong';

// 'startLocation.address' -> { startLocation: { address: ... } }
const setPath = (obj, path, value) => {
  const keys = path.split('.');
  const last = keys.pop();
  let target = obj;
  keys.forEach((key) => {
    target[key] = target[key] || {};
    target = target[key];
  });
  target[last] = value;
};

const splitList = (text, separator) =>
  text
    .split(separator)
    .map((el) => el.trim())
    .filter(Boolean);

const readForm = (form) => {
  const isCreate = form.dataset.method === 'POST';
  const data = {};

  form.querySelectorAll('[data-type]').forEach((el) => {
    const { type } = el.dataset;
    if (type === 'checkbox') return setPath(data, el.name, el.checked);

    const text = el.value.trim();
    // an empty text box means "no value", except that existing text and
    // lists can be cleared when editing
    const clearable = ['text', 'textarea', 'dates', 'ids'].includes(type);
    if (text === '' && (isCreate || !clearable)) return;

    switch (type) {
      case 'number':
        return setPath(data, el.name, Number(text));
      case 'numbers':
        return setPath(data, el.name, splitList(text, ',').map(Number));
      case 'ids':
        return setPath(data, el.name, splitList(text, ','));
      case 'json':
        return setPath(data, el.name, JSON.parse(text));
      case 'dates': {
        // dates that already exist keep their id and their number of participants
        const existing = JSON.parse(el.dataset.existing || '[]');
        return setPath(
          data,
          el.name,
          splitList(text, '\n').map(
            (line) =>
              existing.find((date) => date.date.slice(0, 10) === line) || {
                date: line,
              },
          ),
        );
      }
      case 'tourDate': {
        const [tour, startDate] = text.split('|');
        data.tour = tour;
        data.startDate = startDate;
        return;
      }
      default:
        return setPath(data, el.name, text);
    }
  });
  return data;
};

export const submitManageForm = async (form) => {
  let data;
  try {
    data = readForm(form);
  } catch (err) {
    return showAlert('error', `Please check the JSON field: ${err.message}`);
  }

  try {
    await axios({ method: form.dataset.method, url: form.dataset.url, data });
    showAlert('success', 'Saved');
    window.setTimeout(() => location.assign(form.dataset.redirect), 1000);
  } catch (err) {
    showAlert('error', errorMessage(err));
  }
};

export const deleteResource = async (url) => {
  try {
    await axios({ method: 'DELETE', url });
    location.reload();
  } catch (err) {
    showAlert('error', errorMessage(err));
  }
};
