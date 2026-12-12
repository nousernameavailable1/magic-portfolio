const result = await fetch("http://127.0.0.1:3000/api/ready", {
  signal: AbortSignal.timeout(4500),
  redirect: "error",
});
if (result.status !== 204) process.exitCode = 1;
