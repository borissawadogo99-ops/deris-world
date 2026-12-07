DERIS AND WORLD - mise en route (3 etapes)

1) SUPABASE (une seule fois)
   - Cree un projet gratuit sur supabase.com.
   - Menu SQL Editor > New query > colle tout le contenu de schema.sql > Run.
   - Authentication > Providers > Email : laisse "Confirm email" active.
   - Authentication > URL Configuration : mets l'adresse de ton site (voir etape 2) dans "Site URL"
     et dans "Redirect URLs".
   - Project Settings > API : copie "Project URL" et la cle "anon public".

2) SITE (GitHub Pages)
   - Lance le script deploy.sh dans Termux (il cree/met a jour le depot deris-world).
   - Sur GitHub : depot deris-world > Settings > Pages > Source "Deploy from a branch",
     branche main, dossier / (root) > Save.
   - Ton site : https://TON-PSEUDO.github.io/deris-world/

3) ANDROID
   - Ouvre le site dans Chrome > menu (3 points) > "Installer l'application"
     (ou "Ajouter a l'ecran d'accueil").
   - Au premier lancement, colle le Project URL et la cle anon.

ONE AI (facultatif, il faut une cle API payante)
   - Installe la CLI Supabase ou utilise Edge Functions > Create a new function dans le tableau de bord,
     nom : one-ai, colle le contenu de one-ai/index.ts.
   - Project Settings > Edge Functions > Secrets : ajoute ANTHROPIC_API_KEY.
   - Sans cette fonction, tout le reste marche ; ONE AI affichera "pas encore active".

Securite : n'utilise JAMAIS la cle "service_role" dans l'application. Seule la cle "anon" y va.
