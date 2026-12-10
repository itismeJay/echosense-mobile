import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EMAIL_NOT_VERIFIED_MESSAGE,
  PASSWORD_CHANGE_REQUIRED_MESSAGE,
  SCHOOL_INACTIVE_MESSAGE,
  TEMP_PASSWORD_EXPIRED_MESSAGE,
  classifyAuthFailure,
  forgotPasswordUrl,
  loginErrorMessage,
  parseLoginResponse,
} from '../lib/session.ts';

const SERVER = 'the live server';
const detail = (code) => ({ code, message: 'backend text' });

test('EMAIL_NOT_VERIFIED shows the activation message', () => {
  assert.equal(
    loginErrorMessage(403, detail('EMAIL_NOT_VERIFIED'), SERVER),
    'Please activate your account using the link in your email first.'
  );
  assert.equal(EMAIL_NOT_VERIFIED_MESSAGE, loginErrorMessage(401, detail('EMAIL_NOT_VERIFIED'), SERVER));
});

test('TEMP_PASSWORD_EXPIRED shows the resend message', () => {
  assert.equal(
    loginErrorMessage(401, detail('TEMP_PASSWORD_EXPIRED'), SERVER),
    'Your temporary password expired. Ask your admin to resend your welcome email.'
  );
  assert.equal(TEMP_PASSWORD_EXPIRED_MESSAGE, loginErrorMessage(403, detail('TEMP_PASSWORD_EXPIRED'), SERVER));
});

test('PASSWORD_CHANGE_REQUIRED at sign-in explains, and anywhere else routes to the change screen', () => {
  assert.equal(loginErrorMessage(403, detail('PASSWORD_CHANGE_REQUIRED'), SERVER), PASSWORD_CHANGE_REQUIRED_MESSAGE);
  for (const status of [401, 403, 409, 428]) {
    assert.equal(classifyAuthFailure(status, detail('PASSWORD_CHANGE_REQUIRED')), 'password-change-required');
  }
  assert.equal(classifyAuthFailure(403, 'password_change_required'), 'password-change-required');
});

test('other sign-in failures keep their messages', () => {
  assert.equal(loginErrorMessage(401, 'Invalid credentials', SERVER), 'The email or password wasn’t recognized.');
  assert.equal(loginErrorMessage(403, 'school_inactive', SERVER), SCHOOL_INACTIVE_MESSAGE);
  assert.match(loginErrorMessage(null, undefined, SERVER), /couldn’t connect to the live server/);
  assert.equal(loginErrorMessage(400, { code: 'OTHER', message: 'Plain words.' }, SERVER), 'Plain words.');
  assert.equal(classifyAuthFailure(401, detail('EMAIL_NOT_VERIFIED')), 'session-invalid');
});

test('must_change_password from login is kept so the layout forces the change screen', () => {
  const session = parseLoginResponse({
    access_token: 'a.b.c',
    token_type: 'bearer',
    must_change_password: true,
    user: { id: 1, email: 'x@y.z', role: 'staff', must_change_password: false },
  });
  assert.equal(session?.user.must_change_password, true);
});

test('Forgot password opens the web reset page', () => {
  assert.equal(forgotPasswordUrl('https://web.example/'), 'https://web.example/forgot-password');
});

test('403 with the plain string password_change_required is PASSWORD_CHANGE_REQUIRED', () => {
  assert.equal(classifyAuthFailure(403, 'password_change_required'), 'password-change-required');
  assert.equal(loginErrorMessage(403, 'password_change_required', SERVER), PASSWORD_CHANGE_REQUIRED_MESSAGE);
  // The code form keeps working.
  assert.equal(classifyAuthFailure(403, detail('PASSWORD_CHANGE_REQUIRED')), 'password-change-required');
  // A different string is not a forced change.
  assert.equal(classifyAuthFailure(403, 'forbidden'), 'none');
});
