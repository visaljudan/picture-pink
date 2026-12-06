import axios from "axios";

const instance = axios.create({
  baseURL: import.meta.env?.REACT_APP_API_URL || "http://localhost:5000/api",
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
    "Cache-Control": "no-cache",
    Pragma: "no-cache",
    Expires: "0",
  },
});

const AUTH_EXPIRED_CODES = new Set([
  "TOKEN_EXPIRED",
  "TOKEN_REVOKED",
  "INVALID_TOKEN",
]);

/**
 * Extracts a safe user-facing error message from an Axios or generic Error object.
 */
export const getApiErrorMessage = (
  error,
  fallback = "Something went wrong. Please try again."
) => {
  return (
    error?.response?.data?.message ||
    (error?.code === "ECONNABORTED"
      ? "Request timed out. Please try again."
      : null) ||
    error?.message ||
    fallback
  );
};

/**
 * Wires Redux store token injection and 401 session-expiry cleanup onto the Axios instance.
 */
export const configureApiInterceptors = (store, onUnauthorized) => {
  const reqId = instance.interceptors.request.use((config) => {
    const token = store?.getState?.()?.user?.currentUser?.data?.token;
    if (token && !config.headers?.Authorization) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  const resId = instance.interceptors.response.use(
    (response) => response,
    (error) => {
      const status = error?.response?.status;
      const errorCode = error?.response?.data?.errorCode;
      const requestUrl = error?.config?.url || "";
      const isAuthCredentialEndpoint =
        /\/auth\/(signin|signup)/i.test(requestUrl);

      if (
        status === 401 &&
        !isAuthCredentialEndpoint &&
        (!errorCode || AUTH_EXPIRED_CODES.has(errorCode))
      ) {
        onUnauthorized?.();
      }
      return Promise.reject(error);
    }
  );

  return () => {
    instance.interceptors.request.eject(reqId);
    instance.interceptors.response.eject(resId);
  };
};

export default instance;
