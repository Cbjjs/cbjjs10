CREATE OR REPLACE FUNCTION public.ensure_annual_renewals(p_advance_days integer DEFAULT 30)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_today date := (now() AT TIME ZONE 'UTC')::date;
  v_limit date;
  v_created integer := 0;
  v_owner record;
BEGIN
  IF p_advance_days IS NULL OR p_advance_days < 0 THEN
    RAISE EXCEPTION 'Janela de antecedencia invalida' USING ERRCODE = '22023';
  END IF;

  v_limit := v_today + p_advance_days;

  -- 1) Filiacoes ativas cujo prazo ja passou viram EXPIRED
  UPDATE public.annual_memberships
     SET status = 'EXPIRED'::public.annual_membership_status,
         updated_at = now()
   WHERE status = 'ACTIVE'::public.annual_membership_status
     AND valid_until IS NOT NULL
     AND valid_until < v_today;

  -- 2) Cria a renovacao pendente para cada titular vencido ou proximo do vencimento
  FOR v_owner IN
    WITH ranked AS (
      SELECT m.profile_id,
             m.dependent_id,
             m.membership_period,
             m.valid_until,
             ROW_NUMBER() OVER (
               PARTITION BY COALESCE(m.profile_id, m.dependent_id)
               ORDER BY m.membership_period DESC, m.created_at DESC
             ) AS position
        FROM public.annual_memberships m
       WHERE m.status IN ('ACTIVE'::public.annual_membership_status, 'EXPIRED'::public.annual_membership_status)
         AND m.payment_status IN ('PAID'::public.annual_membership_payment_status, 'EXEMPT'::public.annual_membership_payment_status)
    )
    SELECT r.profile_id, r.dependent_id, r.membership_period
      FROM ranked r
     WHERE r.position = 1
       AND r.valid_until IS NOT NULL
       AND r.valid_until <= v_limit
       AND NOT EXISTS (
         SELECT 1
           FROM public.annual_memberships p
          WHERE p.status = 'PENDING'::public.annual_membership_status
            AND p.payment_status = 'PENDING'::public.annual_membership_payment_status
            AND p.profile_id IS NOT DISTINCT FROM r.profile_id
            AND p.dependent_id IS NOT DISTINCT FROM r.dependent_id
       )
  LOOP
    INSERT INTO public.annual_memberships (
      membership_period, profile_id, dependent_id, membership_type, status, payment_status
    ) VALUES (
      GREATEST(EXTRACT(YEAR FROM v_today)::integer, v_owner.membership_period + 1),
      v_owner.profile_id,
      v_owner.dependent_id,
      'RENEWAL'::public.annual_membership_type,
      'PENDING'::public.annual_membership_status,
      'PENDING'::public.annual_membership_payment_status
    )
    ON CONFLICT DO NOTHING;

    IF FOUND THEN
      v_created := v_created + 1;
    END IF;
  END LOOP;

  RETURN v_created;
END;
$function$;