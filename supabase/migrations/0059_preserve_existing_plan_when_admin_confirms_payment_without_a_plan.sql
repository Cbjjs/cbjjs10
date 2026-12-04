CREATE OR REPLACE FUNCTION public.admin_confirm_annual_payment(
  p_profile_id uuid DEFAULT NULL,
  p_dependent_id uuid DEFAULT NULL,
  p_plan text DEFAULT NULL
)
RETURNS public.annual_memberships
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_role public.user_role;
  v_membership public.annual_memberships%ROWTYPE;
  v_period integer;
  v_latest integer;
  v_now timestamptz := clock_timestamp();
  v_today date;
  v_plan text;
BEGIN
  IF (p_profile_id IS NULL) = (p_dependent_id IS NULL) THEN
    RAISE EXCEPTION 'Informe exatamente um titular' USING ERRCODE = '22023';
  END IF;

  SELECT pr.role INTO v_role FROM public.profiles pr WHERE pr.id = auth.uid();
  IF v_role IS NULL OR v_role NOT IN ('ADMIN'::public.user_role, 'GESTOR'::public.user_role) THEN
    RAISE EXCEPTION 'Apenas ADMIN ou GESTOR podem confirmar pagamentos' USING ERRCODE = '42501';
  END IF;

  v_today := (v_now AT TIME ZONE 'UTC')::date;
  v_plan := CASE WHEN p_plan IN ('DIGITAL', 'PRINTED') THEN p_plan ELSE NULL END;

  SELECT * INTO v_membership
    FROM public.annual_memberships m
   WHERE m.status = 'PENDING'::public.annual_membership_status
     AND m.payment_status = 'PENDING'::public.annual_membership_payment_status
     AND m.profile_id IS NOT DISTINCT FROM p_profile_id
     AND m.dependent_id IS NOT DISTINCT FROM p_dependent_id
   ORDER BY m.membership_period DESC
   LIMIT 1;

  IF NOT FOUND THEN
    SELECT MAX(m.membership_period) INTO v_latest
      FROM public.annual_memberships m
     WHERE m.profile_id IS NOT DISTINCT FROM p_profile_id
       AND m.dependent_id IS NOT DISTINCT FROM p_dependent_id;

    v_period := GREATEST(EXTRACT(YEAR FROM v_today)::integer, COALESCE(v_latest, 0) + 1);

    INSERT INTO public.annual_memberships (
      membership_period, profile_id, dependent_id, membership_type, status, payment_status, valid_from, valid_until, activated_at
    ) VALUES (
      v_period,
      p_profile_id,
      p_dependent_id,
      CASE WHEN v_latest IS NULL THEN 'INITIAL'::public.annual_membership_type ELSE 'RENEWAL'::public.annual_membership_type END,
      'ACTIVE'::public.annual_membership_status,
      'PAID'::public.annual_membership_payment_status,
      v_today,
      (v_today + INTERVAL '1 year')::date,
      v_now
    )
    RETURNING * INTO v_membership;
  ELSE
    UPDATE public.annual_memberships
       SET status = 'ACTIVE'::public.annual_membership_status,
           payment_status = 'PAID'::public.annual_membership_payment_status,
           valid_from = v_today,
           valid_until = (v_today + INTERVAL '1 year')::date,
           activated_at = v_now,
           updated_at = v_now
     WHERE id = v_membership.id
     RETURNING * INTO v_membership;
  END IF;

  IF p_profile_id IS NOT NULL THEN
    UPDATE public.profiles
       SET payment_status = 'PAID'::public.payment_status,
           payment_confirmed_at = v_now,
           payment_plan = COALESCE(v_plan, payment_plan)
     WHERE id = p_profile_id;
  ELSE
    UPDATE public.dependents
       SET payment_status = 'PAID'::public.payment_status,
           payment_confirmed_at = v_now,
           payment_plan = COALESCE(v_plan, payment_plan)
     WHERE id = p_dependent_id;
  END IF;

  BEGIN
    PERFORM public.generate_annual_membership_snapshot(v_membership.id);
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN v_membership;
END;
$function$;