import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/session";
import { editorOptions } from "@/lib/admin-data";
import { BusinessEditor, type EditorInitial } from "../BusinessEditor";

export default async function NewBusinessPage({ searchParams }: PageProps<"/admin/negocios/nuevo">) {
  const { supabase } = await requireAdmin();
  const { propuesta } = await searchParams;
  const options = await editorOptions(supabase);
  let initial: EditorInitial = {};
  if (typeof propuesta === "string") {
    const { data: s } = await supabase.from("business_submissions").select("*").eq("id", propuesta).maybeSingle();
    if (s) {
      const city = options.cities.find((c) => c.name.toLowerCase().startsWith(s.city.toLowerCase().slice(0, 5)));
      initial = {
        name: s.business_name, city_id: city?.id ?? null, website: s.website, phone: s.phone,
        category_ids: s.category_id ? [s.category_id] : [], submission_id: s.id, description_hint: s.description,
      };
    }
  }
  return (
    <div>
      <Link href="/admin" className="text-sm hover:underline">← Panel</Link>
      <h1 className="mb-6 mt-2 text-3xl font-extrabold">Nuevo negocio</h1>
      <p className="mb-6 max-w-2xl text-sm text-muted">Solo negocios reales, con datos que el propio negocio ha hecho públicos o te ha dado. No deduzcas el origen de nadie por su nombre.</p>
      <BusinessEditor initial={initial} {...options} />
    </div>
  );
}
