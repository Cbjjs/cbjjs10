import { serve } from "https://deno.land/std@0.190.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'

declare const Deno: any;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-application-name',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )
    const { data: { user: requester }, error: userError } = await supabaseAdmin.auth.getUser(token)
    if (userError || !requester) {
      return new Response(JSON.stringify({ error: "Sessão inválida" }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('role')
      .eq('id', requester.id)
      .single()

    if (profile?.role !== 'ADMIN') {
      return new Response(JSON.stringify({ error: "Apenas administradores podem realizar esta ação" }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const body = await req.json()
    const { from, to, subject, html } = body

    if (typeof from !== 'string' || !from.trim() || typeof to !== 'string' || !to.trim()) {
      return new Response(JSON.stringify({ error: "Preencha o remetente e o destinatário." }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const apiKey = Deno.env.get('RESEND_API_KEY')

    if (!apiKey) {
      return new Response(JSON.stringify({
        error: "Chave de API do Resend não configurada.",
        details: "Configure a Secret 'RESEND_API_KEY' no Supabase (Project Settings -> Edge Functions -> Manage Secrets)."
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    console.log("[send-test-email] Iniciando disparo de e-mail via Resend para:", to)

    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey.trim()}`
      },
      body: JSON.stringify({
        from,
        to,
        subject: subject || 'Hello World',
        html: html || '<p>Congrats on sending your <strong>first email</strong>!</p>'
      })
    })

    const result = await resendResponse.json()

    if (!resendResponse.ok) {
      console.error("[send-test-email] Erro retornado pela API do Resend:", result)
      return new Response(JSON.stringify({ 
        error: "Erro na API do Resend", 
        details: result 
      }), {
        status: resendResponse.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    console.log("[send-test-email] E-mail enviado com sucesso:", result)
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error("[send-test-email] Erro crítico na execução:", error.message)
    return new Response(JSON.stringify({ error: error.message }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
