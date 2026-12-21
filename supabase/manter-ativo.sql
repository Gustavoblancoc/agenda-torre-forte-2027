-- Mantém o banco ativo no plano gratuito do Supabase.
--
-- O Supabase pausa o banco quando ele passa 7 dias sem "atividade suficiente". O robô do
-- GitHub (.github/workflows/manter-ativo.yml) não basta sozinho, porque o agendamento do
-- GitHub atrasa ou pula horários. Por isso o próprio banco, de hora em hora, visita a agenda
-- pela API pública, como um visitante comum (só leitura).
--
-- Como usar: no SQL Editor do Supabase, troque SEU-PROJETO pelo id do projeto e
-- CHAVE-ANON pela chave pública "anon" (Project Settings → API). Nunca use a service_role.
-- Rodar de novo é seguro: o agendamento antigo é trocado pelo novo.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

select cron.unschedule(jobid) from cron.job where jobname = 'manter-ativo';
select cron.schedule(
  'manter-ativo',
  '41 * * * *',  -- no minuto 41 de cada hora
  $job$
  select net.http_get(
    url := 'https://SEU-PROJETO.supabase.co/rest/v1/eventos?select=id',
    headers := jsonb_build_object('apikey', 'CHAVE-ANON', 'Authorization', 'Bearer CHAVE-ANON'),
    timeout_milliseconds := 10000
  );
  $job$
);

-- Apaga o histórico de execuções com mais de 7 dias, uma vez por dia, para não encher o banco.
select cron.unschedule(jobid) from cron.job where jobname = 'limpar-historico-cron';
select cron.schedule(
  'limpar-historico-cron',
  '7 3 * * *',
  $job$ delete from cron.job_run_details where end_time < now() - interval '7 days'; $job$
);

-- Para conferir se está funcionando:
--   select jobname, status, start_time from cron.job_run_details
--   join cron.job using (jobid) order by start_time desc limit 5;
-- Para desligar:
--   select cron.unschedule('manter-ativo');
