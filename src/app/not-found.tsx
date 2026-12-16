export default function NotFound() {
  return (
    <main className="mx-auto my-12 max-w-[720px] px-4">
      <h1 className="mb-2 text-2xl font-bold">There is no page here.</h1>
      <p className="mb-4 text-muted">BriefReady is a single page. Your saved requests are under Recent.</p>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load, from a page that may be broken */}
      <a href="/" className="inline-block rounded-control bg-ink px-4 py-2 font-semibold text-surface">
        Go to the start
      </a>
    </main>
  );
}
