import mongoose from 'mongoose';

export function notFound(_request, response) {
  response.status(404).json({ success: false, error: { message: 'The requested endpoint was not found.' } });
}

export function errorHandler(error, _request, response, _next) {
  if (response.headersSent) return;

  if (error?.code === 11000) {
    return response.status(409).json({ success: false, error: { message: 'An account with that email already exists.', fields: { email: 'This email is already registered.' } } });
  }
  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    return response.status(400).json({ success: false, error: { message: 'Some account details are invalid. Please review them and try again.' } });
  }

  const status = Number.isInteger(error?.statusCode) ? error.statusCode : 500;
  const message = status < 500 ? error.message : 'An unexpected server error occurred. Please try again.';
  return response.status(status).json({ success: false, error: { message } });
}
