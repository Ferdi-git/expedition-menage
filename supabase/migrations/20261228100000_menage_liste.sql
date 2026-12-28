-- La liste des tâches, réglable dans l'app. Chacun garde la dernière version qu'il a enregistrée ; l'app montre la plus récente des deux.
-- { le: 1766880000000, taches: [{ base: "🧹 Passer le balai", nom: "🧹 Passer l'aspirateur", enlevee: true }] }
alter table public.menage_membres add column liste jsonb check (jsonb_typeof(liste) = 'object' and length(liste::text) < 20000);
grant update (liste) on public.menage_membres to authenticated;
