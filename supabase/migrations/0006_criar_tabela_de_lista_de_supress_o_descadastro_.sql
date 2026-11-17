CREATE TABLE public.email_suppressions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email text NOT NULL,
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason public.email_suppression_reason NOT NULL DEFAULT 'MANUAL',
  source_campaign_id uuid REFERENCES public.email_campaigns(id) ON DELETE SET NULL,
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT email_suppressions_email_key UNIQUE (email),
  CONSTRAINT email_suppressions_email_normalized CHECK (email = lower(btrim(email)))
);