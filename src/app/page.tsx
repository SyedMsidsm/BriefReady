import { Checker } from "../components/checker";

export default function Home() {
  return (
    <>
      <header className="border-b border-line bg-surface px-4 py-3 md:px-6">
        <span className="text-lg font-bold tracking-tight">BriefReady</span>
      </header>
      <main className="mx-auto my-12 max-w-[720px] px-4 md:px-6">
        <h1 className="mb-2 text-2xl leading-tight font-bold tracking-tight">
          Know what your client actually asked for.
        </h1>
        <p className="text-muted">
          Paste a project request. Every point is labelled with the client&apos;s own words,
          checked against the text. Nothing is invented.
        </p>
        <Checker />
      </main>
    </>
  );
}
