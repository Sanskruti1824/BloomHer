import { validationResult } from 'express-validator';

export function validateRequest(request, response, next) {
  const result = validationResult(request);
  if (result.isEmpty()) return next();

  const fields = {};
  for (const issue of result.array({ onlyFirstError: true })) {
    if (issue.path && !fields[issue.path]) fields[issue.path] = issue.msg;
  }

  return response.status(400).json({
    success: false,
    error: { message: 'Please check the highlighted fields.', fields },
  });
}
