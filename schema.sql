-- DERIS AND WORLD : base de donnees Supabase (a coller dans SQL Editor puis Run)
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, country text, language text default 'fr', bio text,
  created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  notifications boolean default true, interests text default '', updated_at timestamptz default now()
);
create table if not exists public.learning_courses (
  id uuid primary key default gen_random_uuid(),
  title text not null, description text, level text default 'Debutant', category text, language text default 'fr',
  created_at timestamptz default now()
);
create table if not exists public.job_offers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null, company text, location text, description text, contact text,
  status text not null default 'pending', created_at timestamptz default now()
);
create table if not exists public.help_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null, category text, city text, description text, contact text,
  status text not null default 'pending', created_at timestamptz default now()
);
create table if not exists public.translations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  source_lang text, target_lang text, source_text text, translated_text text, created_at timestamptz default now()
);
create table if not exists public.life_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null, notes text, due_date date, done boolean default false, created_at timestamptz default now()
);
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text, messages jsonb not null default '[]', created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  table_name text, record_id uuid, reason text, created_at timestamptz default now()
);

-- Securite RLS : chacun ne voit que ses donnees privees
alter table public.profiles enable row level security;
alter table public.preferences enable row level security;
alter table public.learning_courses enable row level security;
alter table public.job_offers enable row level security;
alter table public.help_requests enable row level security;
alter table public.translations enable row level security;
alter table public.life_tasks enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.reports enable row level security;

drop policy if exists p_profiles_all on public.profiles;
create policy p_profiles_all on public.profiles for all to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists p_pref_all on public.preferences;
create policy p_pref_all on public.preferences for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists p_courses_read on public.learning_courses;
create policy p_courses_read on public.learning_courses for select to authenticated using (true);

-- Offres et demandes : visibles seulement apres verification (status = approved) ou par leur auteur
drop policy if exists p_jobs_read on public.job_offers;
create policy p_jobs_read on public.job_offers for select to authenticated using (status = 'approved' or user_id = auth.uid());
drop policy if exists p_jobs_ins on public.job_offers;
create policy p_jobs_ins on public.job_offers for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
drop policy if exists p_jobs_del on public.job_offers;
create policy p_jobs_del on public.job_offers for delete to authenticated using (user_id = auth.uid());
drop policy if exists p_help_read on public.help_requests;
create policy p_help_read on public.help_requests for select to authenticated using (status = 'approved' or user_id = auth.uid());
drop policy if exists p_help_ins on public.help_requests;
create policy p_help_ins on public.help_requests for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
drop policy if exists p_help_del on public.help_requests;
create policy p_help_del on public.help_requests for delete to authenticated using (user_id = auth.uid());

drop policy if exists p_tr_all on public.translations;
create policy p_tr_all on public.translations for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists p_tasks_all on public.life_tasks;
create policy p_tasks_all on public.life_tasks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists p_ai_all on public.ai_conversations;
create policy p_ai_all on public.ai_conversations for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists p_rep_ins on public.reports;
create policy p_rep_ins on public.reports for insert to authenticated with check (user_id = auth.uid());
drop policy if exists p_rep_read on public.reports;
create policy p_rep_read on public.reports for select to authenticated using (user_id = auth.uid());

-- Profil et preferences crees automatiquement a l'inscription
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  insert into public.preferences (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Suppression du compte par l'utilisateur lui-meme
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'non connecte'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Quelques cours de depart
insert into public.learning_courses (title, description, level, category, language)
select * from (values
 ('Bases du francais', 'Grammaire, conjugaison et orthographe pour bien ecrire.', 'Debutant', 'Langues', 'fr'),
 ('English for beginners', 'Les mots et phrases essentiels pour parler anglais.', 'Debutant', 'Langues', 'en'),
 ('Mathematiques : calcul et pourcentages', 'Calcul mental, fractions, pourcentages, regle de trois.', 'Debutant', 'Maths', 'fr'),
 ('Preparer un CV et un entretien', 'Rediger un CV clair et reussir un entretien.', 'Intermediaire', 'Emploi', 'fr'),
 ('Gerer son petit commerce', 'Prix, stock, benefices et suivi des dettes clients.', 'Intermediaire', 'Entreprise', 'fr'),
 ('Introduction a l''informatique', 'Telephone, ordinateur, Internet et securite en ligne.', 'Debutant', 'Numerique', 'fr')
) as v(title, description, level, category, language)
where not exists (select 1 from public.learning_courses);
