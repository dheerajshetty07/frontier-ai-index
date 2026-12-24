import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1>This page doesn&rsquo;t exist</h1>
      <p className="mt-4 text-lg text-soft">The model may have been replaced or renamed. <Link className="a" href="/models">Look through all models</Link>.</p>
    </>
  );
}
