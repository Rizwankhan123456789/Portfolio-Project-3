'use strict';

const form = document.querySelector('#survey-form');
const formStatus = document.querySelector('#form-status');
const progressFill = document.querySelector('#progress-fill');
const progressLabel = document.querySelector('#progress-label');
const questionNames = ['studyTime', 'method', 'planning', 'breaks', 'environment', 'focus'];

function updateProgress() {
  const answered = questionNames.filter((name) => form.querySelector(`input[name="${name}"]:checked`)).length;
  progressFill.style.width = `${(answered / questionNames.length) * 100}%`;
  progressLabel.textContent = `${answered} of ${questionNames.length} answered`;
}

form.addEventListener('change', (event) => {
  const field = event.target.name || (event.target.id === 'consent' ? 'consent' : '');
  const error = document.querySelector(`[data-error="${field}"]`);
  if (error) error.textContent = '';
  updateProgress();
});

function showFormMessage(message, type) {
  formStatus.textContent = message;
  formStatus.className = `form-status ${type}`;
  formStatus.hidden = false;
}

function validateForm() {
  let valid = true;
  for (const name of questionNames) {
    const answered = form.querySelector(`input[name="${name}"]:checked`);
    const error = document.querySelector(`[data-error="${name}"]`);
    if (!answered) {
      error.textContent = 'Choose one answer to continue.';
      valid = false;
    } else {
      error.textContent = '';
    }
  }
  const consentError = document.querySelector('[data-error="consent"]');
  if (!document.querySelector('#consent').checked) {
    consentError.textContent = 'Please confirm before submitting your answers.';
    valid = false;
  } else {
    consentError.textContent = '';
  }
  return valid;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  formStatus.hidden = true;
  if (!validateForm()) {
    showFormMessage('Please answer all six questions and confirm the anonymous survey notice.', 'error');
    document.querySelector('.field-error:not(:empty)')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  const submitButton = form.querySelector('.submit-button');
  submitButton.disabled = true;
  const payload = Object.fromEntries(new FormData(form).entries());
  payload.focus = Number(payload.focus);
  payload.consent = document.querySelector('#consent').checked;

  try {
    const response = await fetch('/api/responses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Your answer could not be saved.');
    form.reset();
    updateProgress();
    showFormMessage(result.message, 'success');
    formStatus.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (error) {
    showFormMessage(error.message || 'Could not connect to the survey server. Please try again.', 'error');
  } finally {
    submitButton.disabled = false;
  }
});

const adminForm = document.querySelector('#admin-form');
const adminStatus = document.querySelector('#admin-status');
const datasetView = document.querySelector('#dataset-view');
const adminKeyInput = document.querySelector('#admin-key');
let adminKey = '';
let savedResponses = [];

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderSummary(responses) {
  const definitions = [
    ['Responses', String(responses.length)],
    ['Most common method', mostCommon(responses, 'method')],
    ['Most common study time', mostCommon(responses, 'studyTime')],
    ['Average focus', averageFocus(responses)],
  ];
  const container = document.querySelector('#summary-cards');
  container.replaceChildren(...definitions.map(([label, value]) => {
    const card = makeElement('div', 'summary-card');
    card.append(makeElement('span', '', label), makeElement('strong', '', value));
    return card;
  }));
}

function mostCommon(responses, key) {
  if (responses.length === 0) return '—';
  const counts = new Map();
  for (const row of responses) counts.set(row[key], (counts.get(row[key]) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

function averageFocus(responses) {
  if (responses.length === 0) return '—';
  const average = responses.reduce((sum, row) => sum + row.focus, 0) / responses.length;
  return `${average.toFixed(1)} / 5`;
}

function renderResponses(responses) {
  const body = document.querySelector('#response-rows');
  const rows = responses.slice().reverse().map((response) => {
    const row = document.createElement('tr');
    const date = new Date(response.submittedAt);
    const values = [
      Number.isNaN(date.getTime()) ? 'Unknown' : date.toLocaleString(),
      response.studyTime,
      response.method,
      response.planning,
      response.breaks,
      response.environment,
      `${response.focus} / 5`,
    ];
    for (const value of values) row.append(makeElement('td', '', String(value)));
    return row;
  });
  body.replaceChildren(...rows);
  document.querySelector('#response-count').textContent = `${responses.length} ${responses.length === 1 ? 'response' : 'responses'} collected`;
  renderSummary(responses);
}

adminForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  adminStatus.textContent = 'Checking access…';
  datasetView.hidden = true;
  adminKey = adminKeyInput.value.trim();
  try {
    const response = await fetch('/api/admin/responses', { headers: { Authorization: `Bearer ${adminKey}` } });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Access could not be checked.');
    savedResponses = result.responses;
    renderResponses(savedResponses);
    datasetView.hidden = false;
    adminStatus.textContent = '';
    adminKeyInput.value = '';
  } catch (error) {
    adminKey = '';
    adminStatus.textContent = error.message;
  }
});

document.querySelector('#download-csv').addEventListener('click', async () => {
  const button = document.querySelector('#download-csv');
  button.disabled = true;
  try {
    const response = await fetch('/api/admin/export.csv', { headers: { Authorization: `Bearer ${adminKey}` } });
    if (!response.ok) {
      const result = await response.json();
      throw new Error(result.error || 'CSV could not be downloaded.');
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'study-habits-responses.csv';
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    adminStatus.textContent = 'CSV download started.';
  } catch (error) {
    adminStatus.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

updateProgress();
