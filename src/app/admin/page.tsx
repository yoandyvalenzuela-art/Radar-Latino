import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/session";
import { setRequestStatus, signOut } from "@/lib/admin-actions";

const STATUS_ES: Record<string, string> = {
  discovered: "Descubierto", pending: "Pendiente", published: "Publicado", rejected: "Rechazado", withdrawn: "Retirado",
  new: "Nueva", in_review: "En revisión", accepted: "Aceptada", done: "Resuelta",
};

function StatusButtons({ table, id }: { table: string; id: string }) {
  return (
    <form action={setRequestStatus} className="flex flex-wrap gap-1">
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="id" value={id} />
      {(["in_review", "accepted", "rejected", "done"] as const).map((s) => (
        <button key={s} name="status" value={s} className="rounded-full border border-sand px-2 py-1 text-xs hover:bg-sand">
          {STATUS_ES[s]}
        </button>
      ))}
    </form>
  );
}

export default async function AdminHome() {
  const { supabase, user } = await requireAdmin();
  const { count: pendingCandidates } = await supabase.from("discovery_candidates").select("id", { count: "exact", head: true }).eq("decision", "new");
  const [biz, subs, claims, reqs] = await Promise.all([
    supabase.from("businesses").select("id, name, slug, status, cities(name), updated_at").order("updated_at", { ascending: false }).limit(200),
    supabase.from("business_submissions").select("*").in("status", ["new", "in_review"]).order("created_at"),
    supabase.from("claims").select("*").in("status", ["new", "in_review"]).order("created_at"),
    supabase.from("data_requests").select("*, businesses(name, slug)").in("status", ["new", "in_review"]).order("due_at"),
  ]);

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Panel</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">{user.email}</span>
          <form action={signOut}><button className="rounded-full border border-sand px-3 py-1.5 hover:bg-sand">Salir</button></form>
          <Link href="/admin/descubrimiento" className="rounded-full border border-sand px-3 py-1.5 hover:bg-sand">Descubrimiento</Link>
          <Link href="/admin/estadisticas" className="rounded-full border border-sand px-3 py-1.5 hover:bg-sand">Estadísticas</Link>
          <Link href="/admin/planes" className="rounded-full border border-sand px-3 py-1.5 hover:bg-sand">Planes</Link>
          <Link href="/admin/negocios/nuevo" className="rounded-full bg-terracotta px-4 py-2 font-semibold text-white">Nuevo negocio</Link>
        </div>
      </div>

      {(pendingCandidates ?? 0) > 0 && (
        <Link href="/admin/descubrimiento" className="block rounded-2xl bg-sun/30 p-4 font-semibold hover:bg-sun/40">
          {pendingCandidates} negocios descubiertos esperan tu revisión →
        </Link>
      )}

      {(reqs.data?.length ?? 0) > 0 && (
        <section>
          <h2 className="text-xl font-bold text-red-800">Solicitudes RGPD pendientes ({reqs.data!.length})</h2>
          <ul className="mt-3 space-y-2">
            {reqs.data!.map((r) => (
              <li key={r.id} className="rounded-2xl bg-white p-4 ring-1 ring-red-200">
                <p className="font-semibold">{r.kind} · {(r.businesses as { name: string } | null)?.name ?? "sin ficha"} · vence {new Date(r.due_at).toLocaleDateString("es-ES")}</p>
                <p className="text-sm text-muted">{r.requester_name} · {r.requester_email}</p>
                {r.details && <p className="mt-1 text-sm">{r.details}</p>}
                <div className="mt-2"><StatusButtons table="data_requests" id={r.id} /></div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="text-xl font-bold">Negocios propuestos ({subs.data?.length ?? 0})</h2>
        <ul className="mt-3 space-y-2">
          {subs.data?.map((s) => (
            <li key={s.id} className="rounded-2xl bg-white p-4 ring-1 ring-sand">
              <p className="font-semibold">{s.business_name} · {s.city} <span className="text-xs text-muted">({STATUS_ES[s.status]})</span></p>
              <p className="text-sm text-muted">{s.website ?? "sin web"} · {s.phone ?? "sin teléfono"} · propuesto por {s.submitter_name}{s.is_owner ? " (propietario)" : ""}, {s.submitter_email}</p>
              {s.description && <p className="mt-1 text-sm">{s.description}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <Link href={`/admin/negocios/nuevo?propuesta=${s.id}`} className="text-sm font-semibold text-terracotta hover:underline">Crear ficha desde esta propuesta</Link>
                <StatusButtons table="business_submissions" id={s.id} />
              </div>
            </li>
          ))}
          {!subs.data?.length && <li className="text-sm text-muted">No hay propuestas pendientes.</li>}
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-bold">Reclamaciones de ficha ({claims.data?.length ?? 0})</h2>
        <ul className="mt-3 space-y-2">
          {claims.data?.map((c) => (
            <li key={c.id} className="rounded-2xl bg-white p-4 ring-1 ring-sand">
              <p className="font-semibold">{c.business_name} · {c.city}</p>
              <p className="text-sm text-muted">{c.claimant_name} ({c.role_in_business ?? "función no indicada"}) · {c.claimant_email} · {c.claimant_phone ?? "sin teléfono"}</p>
              {c.message && <p className="mt-1 text-sm">{c.message}</p>}
              <div className="mt-2"><StatusButtons table="claims" id={c.id} /></div>
            </li>
          ))}
          {!claims.data?.length && <li className="text-sm text-muted">No hay reclamaciones pendientes.</li>}
        </ul>
      </section>

      <section>
        <h2 className="text-xl font-bold">Negocios ({biz.data?.length ?? 0})</h2>
        <div className="mt-3 overflow-x-auto rounded-2xl bg-white ring-1 ring-sand">
          <table className="w-full text-sm">
            <thead className="text-left text-muted"><tr><th className="p-3">Nombre</th><th className="p-3">Ciudad</th><th className="p-3">Estado</th><th className="p-3"></th></tr></thead>
            <tbody>
              {biz.data?.map((b) => (
                <tr key={b.id} className="border-t border-sand">
                  <td className="p-3 font-semibold"><Link href={`/admin/negocios/${b.id}`} className="hover:underline">{b.name}</Link></td>
                  <td className="p-3">{(b.cities as unknown as { name: string } | null)?.name ?? "—"}</td>
                  <td className="p-3">{STATUS_ES[b.status]}</td>
                  <td className="p-3">{b.status === "published" && <Link href={`/es/negocio/${b.slug}`} className="text-terracotta hover:underline">Ver ficha</Link>}</td>
                </tr>
              ))}
              {!biz.data?.length && <tr><td className="p-3 text-muted" colSpan={4}>Aún no hay negocios. Crea el primero con «Nuevo negocio».</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
