-- Al crear una ficha desde un candidato del descubrimiento, se marca como aceptado y se enlaza.
create or replace function public.link_candidate(p_candidate uuid, p_business uuid)
returns void language sql security invoker set search_path = public as $$
  update discovery_candidates set decision = 'accepted', business_id = p_business, reviewed_at = now(), reviewed_by = auth.uid()
  where id = p_candidate and public.is_admin();
  update businesses b set visibility_level = coalesce(b.visibility_level, c.visibility_level)
  from discovery_candidates c where c.id = p_candidate and b.id = p_business;
  insert into visibility_audits (business_id, checks, score, level)
  select p_business, c.visibility_checks, c.visibility_score, c.visibility_level
  from discovery_candidates c where c.id = p_candidate and c.visibility_checks is not null;
$$;
grant execute on function public.link_candidate(uuid, uuid) to authenticated;
