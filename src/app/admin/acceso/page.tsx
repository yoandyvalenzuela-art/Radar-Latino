import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: PageProps<"/admin/acceso">) {
  const { error } = await searchParams;
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-2xl font-extrabold">Acceso de administración</h1>
      {error === "no-admin" && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">Esta cuenta no tiene permisos de administrador.</p>
      )}
      <LoginForm />
    </div>
  );
}
