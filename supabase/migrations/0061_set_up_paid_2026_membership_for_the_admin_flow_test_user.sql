DO $$
DECLARE v_admin uuid := 'a981443e-8732-44fa-9bca-aa3f999a5c53';
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  PERFORM public.admin_confirm_annual_payment('60f67f6b-2654-4d6f-ac73-c63feca26b4d'::uuid, NULL, 'DIGITAL');
END $$;