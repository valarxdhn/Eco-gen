export function createProviderError(message, status = 500, code) {
  const err = new Error(message);
  err.status = status;
  if (code) err.code = code;
  return err;
}
