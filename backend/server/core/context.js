import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Per-request AsyncLocalStorage context holding traceId, actorId, and client IP.
 */
export const requestContext = new AsyncLocalStorage();

export const getRequestContext = () => requestContext.getStore() || {};
