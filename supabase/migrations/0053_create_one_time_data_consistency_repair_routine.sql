CREATE OR REPLACE FUNCTION public.repair_annual_membership_consistency()
RETURNS TABLE(activated integer, created integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_activated integer := 0;
  v_created integer := 0;
  v_extra integer := 0;
  v_year integer := EXTRACT(YEAR FROM (now() AT TIME ZONE 'UTC'))::integer;
BEGIN
  -- 1) Filiações pendentes cujo titular já consta como pago no cadastro legado
  WITH pend AS (
    SELECT m.id,
           COALESCE(p.payment_confirmed_at, d.payment_confirmed_at) AS paid_at
      FROM public.annual_memberships m
      LEFT JOIN public.profiles p ON p.id = m.profile_id
      LEFT JOIN public.dependents d ON d.id = m.dependent_id
     WHERE m.status = 'PENDING'::public.annual_membership_status
       AND m.payment_status = 'PENDING'::public.annual_membership_payment_status
       AND m.membership_period <= v_year
       AND (p.payment_status = 'PAID'::public.payment_status OR d.payment_status = 'PAID'::public.payment_status)
       AND COALESCE(p.payment_confirmed_at, d.payment_confirmed_at) IS NOT NULL
       AND NOT EXISTS (
         SELECT 1
           FROM public.annual_memberships a
          WHERE a.status = 'ACTIVE'::public.annual_membership_status
            AND a.membership_period >= m.membership_period
            AND a.profile_id IS NOT DISTINCT FROM m.profile_id
            AND a.dependent_id IS NOT DISTINCT FROM m.dependent_id
       )
  )
  UPDATE public.annual_memberships m
     SET status = 'ACTIVE'::public.annual_membership_status,
         payment_status = 'PAID'::public.annual_membership_payment_status,
         valid_from = pend.paid_at::date,
         valid_until = (pend.paid_at::date + INTERVAL '1 year')::date,
         activated_at = pend.paid_at,
         updated_at = now()
    FROM pend
   WHERE m.id = pend.id;

  GET DIAGNOSTICS v_activated = ROW_COUNT;

  -- 2) Titulares pagos que nunca tiveram filiação anual registrada
  INSERT INTO public.annual_memberships (
    membership_period, profile_id, dependent_id, membership_type, status, payment_status, valid_from, valid_until, activated_at
  )
  SELECT EXTRACT(YEAR FROM p.payment_confirmed_at)::integer,
         p.id,
         NULL,
         'INITIAL'::public.annual_membership_type,
         'ACTIVE'::public.annual_membership_status,
         'PAID'::public.annual_membership_payment_status,
         p.payment_confirmed_at::date,
         (p.payment_confirmed_at::date + INTERVAL '1 year')::date,
         p.payment_confirmed_at
    FROM public.profiles p
   WHERE p.payment_status = 'PAID'::public.payment_status
     AND p.payment_confirmed_at IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.annual_memberships m WHERE m.profile_id = p.id);

  GET DIAGNOSTICS v_created = ROW_COUNT;

  INSERT INTO public.annual_memberships (
    membership_period, profile_id, dependent_id, membership_type, status, payment_status, valid_from, valid_until, activated_at
  )
  SELECT EXTRACT(YEAR FROM d.payment_confirmed_at)::integer,
         NULL,
         d.id,
         'INITIAL'::public.annual_membership_type,
         'ACTIVE'::public.annual_membership_status,
         'PAID'::public.annual_membership_payment_status,
         d.payment_confirmed_at::date,
         (d.payment_confirmed_at::date + INTERVAL '1 year')::date,
         d.payment_confirmed_at
    FROM public.dependents d
   WHERE d.payment_status = 'PAID'::public.payment_status
     AND d.payment_confirmed_at IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.annual_memberships m WHERE m.dependent_id = d.id);

  GET DIAGNOSTICS v_extra = ROW_COUNT;

  RETURN QUERY SELECT v_activated, v_created + v_extra;
END;
$function$;