import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <p className="text-6xl font-extrabold text-terracotta">404</p>
      <p className="mt-4 text-lg">Página no encontrada · Seite nicht gefunden</p>
      <Link href="/" className="mt-6 inline-block rounded-full bg-terracotta px-5 py-3 font-semibold text-white">RADAR LATINO</Link>
    </div>
  );
}
