"use client";
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main role="alert">
      <h1>This page is temporarily unavailable</h1>
      <p>Try loading it again in a moment.</p>
      <button type="button" onClick={retry}>
        Try again
      </button>
    </main>
  );
}
