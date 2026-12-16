"use client"; // Error boundaries must be Client Components

/** Whatever broke, there is a way back to the start. Saved requests are not touched. */
export default function Broken() {
  return (
    <main className="mx-auto my-12 max-w-[720px] px-4">
      <h1 className="mb-2 text-2xl font-bold">Something went wrong on this screen.</h1>
      <p className="mb-4 text-muted">Your saved requests are still in this browser, under Recent.</p>
      <button
        type="button"
        onClick={() => {
          history.replaceState(null, "");
          location.reload();
        }}
        className="cursor-pointer rounded-control bg-ink px-4 py-2 font-semibold text-surface"
      >
        Start again
      </button>
    </main>
  );
}
