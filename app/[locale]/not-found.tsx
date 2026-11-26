import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="container-page py-24 text-center">
      <p className="text-sm font-semibold text-brand">404</p>
      <h1 className="mt-2 text-3xl font-semibold">Página no encontrada · Page not found</h1>
      <p className="mt-3 text-muted">La página no existe o cambió de dirección. · This page does not exist or has moved.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/es" className="rounded-md bg-brand px-4 py-2 text-sm font-medium text-white">Ir al inicio</Link>
        <Link href="/en" className="rounded-md border border-control px-4 py-2 text-sm font-medium">Go home</Link>
      </div>
    </div>
  );
}
