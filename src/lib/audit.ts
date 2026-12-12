import "server-only";

// Use static action names, never request URLs, IP addresses, headers or bodies.
// The deployment's rotating application log is the audit sink.
export function auditMutation<Args extends unknown[], Result extends Response>(
  action: string,
  handler: (...args: Args) => Promise<Result>,
) {
  return async (...args: Args) => {
    let status = 500;
    try {
      const response = await handler(...args);
      status = response.status;
      return response;
    } finally {
      console.info(
        JSON.stringify({ event: "portfolio.audit", at: new Date().toISOString(), action, status }),
      );
    }
  };
}
