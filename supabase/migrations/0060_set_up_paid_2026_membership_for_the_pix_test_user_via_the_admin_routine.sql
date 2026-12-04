DO $$
DECLARE v_admin uuid := 'a981443e-8732-44fa-9bca-aa3f999a5c53';
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  PERFORM public.admin_confirm_annual_payment('318bc1af-717c-4b9e-b462-eac7c189464a'::uuid, NULL, 'PRINTED');
END $$;