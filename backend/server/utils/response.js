import { getRequestContext } from "../core/context.js";

export const sendError = (
  res,
  statusCode,
  message,
  error = null,
  errorCode = undefined
) => {
  const { traceId } = getRequestContext();
  const errorResponse = {
    success: false,
    statusCode,
    message,
    error,
    ...(errorCode ? { errorCode } : {}),
    ...(traceId ? { traceId } : {}),
  };
  return res.status(statusCode).json(errorResponse);
};

export const sendSuccess = (res, statusCode, message, data = null, meta = undefined) => {
  const successResponse = {
    success: true,
    statusCode,
    message,
    data,
    ...(meta !== undefined ? { meta } : {}),
  };
  return res.status(statusCode).json(successResponse);
};
