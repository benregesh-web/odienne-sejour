# Odienné Séjour — Mettre le site en ligne depuis un téléphone

Hôtels, résidences meublées, restaurants, pressing, supermarché, terrains, agence servante, agence maison et livraison de repas à Odienné. Réservation, admin, promos, notifications, paiement CinetPay.

Vous avez reçu **3 fichiers** : ce README, `supabase_complet.sql` et `odienne-sejour-final.zip`. C'est tout.

Durée : environ 45 minutes la première fois. Tout est gratuit pour démarrer (voir « À savoir » à la fin).

---

## 1. Supabase (la base de données) — 10 minutes

1. Allez sur **supabase.com**, créez un compte, puis **New project**. Notez le mot de passe de la base. Choisissez une région proche (par exemple Paris).
2. Dans le projet : **Authentication > Users > Add user > Create new user**. Mettez **votre email** et un **mot de passe**. Cochez **Auto Confirm User**. Ce sera votre compte admin.
3. Ouvrez le fichier `supabase_complet.sql` (dans un éditeur de texte du téléphone). Cherchez `ton@email.com` : il n'y en a **qu'un seul à remplacer** dans le code (ligne « REMPLACE ICI »). Mettez le même email qu'à l'étape 2.
4. Dans Supabase : **SQL Editor > New query**. Collez **tout** le fichier, puis **Run**.
5. En bas, le résultat doit afficher **votre email**. S'il est vide, l'email n'est pas le bon : corrigez et relancez (le fichier peut être relancé sans danger).
6. Notez deux valeurs : **Project Settings > API** : `Project URL` et la clé `anon public`. Elles servent à l'étape 3.

---

## 2. Mettre le code sur GitHub — 15 minutes

Vercel ne reçoit pas de ZIP : il lit le code depuis **GitHub**. Créez un compte gratuit sur **github.com**, puis créez un dépôt vide : **New repository**, nom `odienne-sejour`, **Private**, ne cochez rien d'autre, **Create repository**.

### Option A : tout depuis un téléphone Android (Termux)

1. Installez **Termux** depuis **f-droid.org** (pas depuis le Play Store, cette version est dépassée).
2. Sur GitHub (navigateur) : **Settings > Developer settings > Personal access tokens > Tokens (classic) > Generate new token (classic)**. Cochez **repo**, validez, et **copiez le jeton** (il ne s'affiche qu'une fois). Il servira de mot de passe.
3. Téléchargez `odienne-sejour-final.zip` sur le téléphone (dossier Téléchargements).
4. Dans Termux, tapez ces commandes une par une (remplacez `VOTRE_NOM`, votre nom GitHub, et votre email) :

```
termux-setup-storage
pkg update -y
pkg install -y git unzip
cd ~
unzip ~/storage/downloads/odienne-sejour-final.zip
cd odienne-sejour
git config --global user.name "Votre Nom"
git config --global user.email "votre@email.com"
git init -b main
git add .
git commit -m "Site Odienne Sejour"
git remote add origin https://github.com/VOTRE_NOM/odienne-sejour.git
git push -u origin main
```

Quand Termux demande **Username** : votre nom GitHub. **Password** : le jeton copié (rien ne s'affiche quand vous collez, c'est normal).

### Option B : avec un ordinateur (ou un cybercafé), 5 minutes

1. Dézippez `odienne-sejour-final.zip`.
2. Sur la page du dépôt GitHub : **uploading an existing file**.
3. Glissez **le contenu** du dossier `odienne-sejour` (pas le dossier lui-même) et attendez la fin du transfert.
4. **Commit changes**.

> iPhone : il n'y a pas de méthode simple sans ordinateur. Utilisez l'option B.

---

## 3. Vercel (mettre en ligne) — 10 minutes

1. Allez sur **vercel.com > Sign Up > Continue with GitHub**.
2. **Add New > Project**, choisissez `odienne-sejour`, **Import**.
3. Ne changez rien aux réglages (Next.js est détecté automatiquement).
4. Ouvrez **Environment Variables** et ajoutez ces 2 variables (valeurs notées à l'étape 1) :

| Nom | Valeur |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | le Project URL de Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | la clé anon public |

5. Appuyez sur **Deploy**. Après 2 à 3 minutes, Vercel donne l'adresse du site (par exemple `odienne-sejour.vercel.app`).
6. Ajoutez une 3e variable : `NEXT_PUBLIC_SITE_URL` = cette adresse complète, avec `https://` et **sans** `/` à la fin. Puis **Deployments > les trois points du dernier > Redeploy**.

**Important : à chaque fois que vous ajoutez ou changez une variable, faites Redeploy**, sinon le site ne la voit pas.

Variable facultative : `NEXT_PUBLIC_WHATSAPP_NUMBER` = votre numéro avec indicatif, sans `+` ni espaces (exemple : `2250700000000`). Un bouton « Nous écrire sur WhatsApp » apparaît alors en bas du site.

---

## 4. Premier test

1. Ouvrez l'adresse du site : vous voyez les 3 adresses d'exemple.
2. Ouvrez `votre-site/admin`, connectez-vous avec l'email et le mot de passe de l'étape 1. **Ajoutez cette page à l'écran d'accueil** (menu du navigateur) : c'est votre outil de gestion.
3. Dans **Adresses** : modifiez les exemples ou créez les vôtres, ajoutez des photos (elles sont réduites automatiquement) et une vidéo courte (50 Mo maximum).
4. Faites une réservation test depuis le site, puis validez-la dans **Réserv.**

L'espace admin n'a aucun lien depuis le site public et n'est pas indexé par Google.

---

## 5. Notifications : clés VAPID

Les clés VAPID sont une paire de clés qui autorisent votre site à envoyer des notifications. Sans elles, le bouton « Envoyer en Notification » fonctionne en **mode test** (il compte les abonnés, n'envoie rien) et le bouton « Recevoir les promos d'Odienné ? » n'apparaît pas sur le site.

**Générer les clés (1 minute)** : dans Termux (ou le terminal d'un ordinateur) :

```
pkg install -y nodejs
npx web-push generate-vapid-keys
```

Vous obtenez une **Public Key** et une **Private Key**.

**Où les mettre** : Vercel > votre projet > **Settings > Environment Variables** :

| Nom | Valeur |
|---|---|
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | la Public Key |
| `VAPID_PRIVATE_KEY` | la Private Key (**secrète**, ne la partagez jamais) |
| `VAPID_SUBJECT` | `mailto:votre@email.com` |

Puis **Redeploy**.

**Comment ça marche ensuite**
- Sur Android (Chrome), un client voit « 🔔 Recevoir les promos d'Odienné ? » sur l'accueil. Il touche **Oui**, autorise, c'est fait.
- Sur iPhone, il faut d'abord installer l'appli (Partager > Sur l'écran d'accueil).
- Vous : **Admin > Promos > 🔔 Envoyer en Notification à tous**. Les clients reçoivent la notification **même site fermé**. Un clic ouvre l'offre.
- Sécurité anti-spam : **1 promo par jour maximum**, et chaque client peut cliquer sur « Ne plus recevoir ».
- Le nombre d'abonnés s'affiche en haut de la page Promos.

---

## 6. CinetPay : où mettre vos clés

Le bouton « Payer en avance avec CinetPay » est déjà dans la réservation. **Tant que vous n'avez pas de clés**, le client est enregistré normalement et vous le contactez pour le paiement : rien n'est perdu.

Quand votre compte CinetPay est prêt (**cinetpay.com**), récupérez dans le back-office votre **API Key** et votre **Site ID**.

Dans Vercel > **Settings > Environment Variables**, ajoutez :

| Nom | Valeur |
|---|---|
| `CINETPAY_API_KEY` | votre API Key CinetPay |
| `CINETPAY_SITE_ID` | votre Site ID CinetPay |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase > Project Settings > API > **service_role** (clé **secrète**) |

Vérifiez que `NEXT_PUBLIC_SITE_URL` contient l'adresse **https** réelle du site, puis **Redeploy**.

Rien d'autre à configurer : le site donne lui-même à CinetPay ses adresses de retour (`/api/payment/cinetpay/notify` et `/return`). Le paiement est **revérifié directement chez CinetPay** avant d'afficher « Payé ✅ » dans l'admin. Le client peut aussi relancer le paiement depuis la page de confirmation.

**Test** : faites une réservation en choisissant « Payer en avance » avec un petit montant. CinetPay accepte au minimum 100 F, par multiple de 5.

> La clé `service_role` donne tous les droits sur la base. Ne la mettez **jamais** dans une variable qui commence par `NEXT_PUBLIC_`.

---

## 7. Si quelque chose ne marche pas

| Problème | Solution |
|---|---|
| « Ce compte n'a pas accès à cet espace » | L'email du SQL n'est pas celui du compte. Corrigez-le dans le SQL et relancez-le. |
| Le site affiche « Supabase n'est pas connecté » | Les 2 variables Supabase manquent dans Vercel. Ajoutez-les puis Redeploy. |
| Les photos ne s'envoient pas | Le SQL n'a pas été lancé en entier, ou vous n'êtes pas connecté en admin. |
| Pas de bouton de notifications | Les clés VAPID manquent (partie 5), ou l'iPhone n'a pas installé l'appli. |
| Une adresse ne se supprime pas | Elle a des réservations : décochez « Visible sur le site » pour la cacher. |
| Le site ne se met pas à jour après un changement de variable | Faites **Redeploy** sur Vercel. |

---

## À savoir

- **Supabase gratuit** met un projet en pause après 7 jours sans aucune visite. Un clic dans le tableau de bord Supabase le réveille.
- **Vidéos** : 50 Mo maximum par fichier (limite de Supabase en offre gratuite).
- **Vercel gratuit (Hobby)** est prévu, d'après ses conditions, pour un usage non commercial. Pour un site qui encaisse des réservations, vérifiez les conditions de Vercel : il peut demander un forfait payant.
- **Pop-up** : une seule fois par jour par client, 5 secondes après son arrivée, avec Fermer et « Ne plus afficher les promos ». La **bannière** du bas se ferme avec ✕ et ne revient que le lendemain. Aucune des deux n'apparaît pendant une réservation.

---

## Nouvelles catégories : pressing, supermarché, terrain, agence servante, agence maison

Dans **Admin > Adresses > Ajouter**, choisissez la catégorie (🧺 Pressing, 🛒 Supermarché, 🏞️ Terrain, 🧹 Agence servante, 🏘️ Agence maison, en plus d'hôtel, résidence, restaurant).

- **Pas de calendrier** pour ces 5 catégories : le client appuie sur « Demander le service / Passer une commande / Demander une visite / Demander une personne ». Sa demande arrive dans **Admin > Messages** (avec son nom et son numéro), et vous répondez par WhatsApp ou téléphone.
- **Affichage du prix** au choix : par nuit, par mois, prix de vente, « à partir de », « sur demande » ou aucun prix. Il se règle tout seul selon la catégorie, mais vous pouvez le changer.
- **Agence maison** = location ou vente de maisons. **Agence servante** = placement d'aides ménagères. Vous pouvez créer une fiche par annonce (une par terrain, par maison…).
- Le moteur de recherche de l'accueil propose les 8 catégories.
- **Mise à jour d'un site déjà en ligne** : ré-exécutez `supabase_complet.sql` dans Supabase (SQL Editor, sans danger), puis remplacez le code sur GitHub : Vercel redéploie seul. Des exemples (Pressing Éclat, Supermarché Kabadougou, etc.) sont ajoutés ; modifiez-les à votre guise ou appuyez sur « Cacher » dans Admin > Adresses.

### 🛵 Livraison de repas (maisons, bureaux et chantiers)

Catégorie **Livraison** : le client indique **où livrer** (maison, chantier, quartier), son téléphone et sa commande. La demande arrive dans **Admin > Messages** avec le lieu, et vous répondez par WhatsApp. Pour mettre à jour : ré-exécutez `supabase_complet.sql` (il ajoute la catégorie et un exemple « Odienné Livraison Express »).

---

## 🍽️ Commandes de repas à livrer (menu, prix par plat, paiement 50 % ou 100 %)

Pour un **restaurant** ou un service **Livraison** :

1. **Admin > Adresses > Modifier** la fiche, cochez « Accepter les commandes de repas à livrer », mettez les frais de livraison (0 = offerte, multiple de 5), puis **Enregistrer**.
2. Plus bas sur la même fiche, rubrique **Menu et prix par plat** : ajoutez chaque plat avec son prix (multiple de 5, ex : 3500). « Épuisé » cache un plat sans le supprimer.
3. Sur la fiche publique, le client voit le menu et appuie sur **Commander**. Il choisit ses plats, indique où livrer (maison, bureau, **chantier**), puis choisit :
   - **la moitié maintenant** : le reste est payé au livreur à la livraison ;
   - **tout payer maintenant**.
4. Il paie avec CinetPay (Orange Money, MTN, Moov, Wave, carte). **La commande n'est prise en compte qu'après ce paiement** : elle passe alors dans **Admin > Repas > À traiter** (pastille rouge sur l'onglet 🛵). Le site vérifie le paiement directement chez CinetPay, le client ne peut pas tricher.
5. Vous faites avancer la commande : En préparation, En livraison, Livrée. Le reste à encaisser s'affiche en clair (« Moitié payée, reste 2 000 F à encaisser »).

Les commandes non payées restent dans « Non payées » et ne comptent pas. Si un client vous paie directement par Mobile Money, ouvrez la commande et appuyez sur « Moitié reçue » ou « Tout reçu ». **Sans clés CinetPay**, le client ne peut pas payer en ligne : ajoutez-les (voir la rubrique CinetPay plus haut).

**Mise à jour** : ré-exécutez `supabase_complet.sql` dans Supabase, puis remplacez le code sur GitHub (Vercel redéploie seul). Le restaurant d'exemple et « Odienné Livraison Express » reçoivent un menu d'exemple que vous pouvez modifier.

## 💼 Le site est l'intermédiaire unique : commission + espace propriétaire

**Principe** : le client paie **en ligne sur le site** (moitié ou totalité, via CinetPay). Le site garde sa commission et vous reversez le reste au propriétaire. Les numéros des propriétaires ne sont **plus affichés** aux clients : ils ne peuvent contacter que le site.

- **Commission** : 10 % par défaut, modifiable adresse par adresse (champ « Commission » dans Adresses → Modifier). Elle est figée au moment de la réservation.
- **Admin → Réserv. / Repas** : pour chaque paiement vous voyez la commission, le montant à reverser, un bouton « Transmettre au propriétaire (WhatsApp) » et « Marquer comme reversé ».
- **Admin → Accueil → 💰 Finances** : total encaissé, commission, et à reverser par adresse (bouton « J'ai tout reversé »).
- **Admin → Accueil → 🔑 Propriétaires** : créez un accès (email + mot de passe) pour chaque propriétaire. Il se connecte sur `votresite.vercel.app/proprietaire` et voit **seulement** les réservations/commandes payées de son adresse (nom et téléphone du client, reste à encaisser sur place). Les restaurants peuvent faire avancer les commandes (je prépare → en livraison → livrée).
- **À faire** : ré-exécuter `supabase_complet.sql` dans Supabase, et ajouter dans Vercel la variable `SUPABASE_SERVICE_ROLE_KEY` (Supabase → Settings → API → clé « service_role », type Secret), puis Redeploy.
- **Limite** : les catégories sans paiement en ligne (pressing, supermarché, terrain, servante, maison, réservation de table) restent des demandes sans commission automatique.

## 🛏️ Chambres et prix pour les hôtels et résidences

Un hôtel ou une résidence peut avoir plusieurs types de chambres, chacun avec son prix, sa capacité et ses photos.

- **Admin → Adresses → (choisir l'hôtel) → « 🛏️ Chambres et prix »** : ajoutez une chambre (nom, prix par nuit, personnes max., combien de chambres de ce type), puis ses photos avec « 📷 Ajouter des photos de cette chambre ». La photo ⭐ est la principale.
- **Sur le site** : la fiche affiche toutes les chambres avec leur galerie à faire glisser, leur prix et un bouton « Réserver cette chambre ». Si le client a choisi des dates, les chambres complètes sont marquées « Complète à ces dates ».
- **Disponibilité par chambre** : si vous avez 10 chambres standard, elles ne sont « complètes » que quand les 10 sont prises sur ces dates.
- **Accueil** : le prix affiché devient « À partir de … » (la chambre la moins chère).
- **Réservations** : le nom de la chambre apparaît chez vous, chez le propriétaire et dans la confirmation du client.
- **À faire** : exécuter `chambres.sql` dans Supabase (ou `supabase_complet.sql` en entier, qui l'inclut).

## 🛵 Livreurs : inscription, papiers et validation (étape 2)

- **Inscription** : le livreur ouvre `votresite/livreur` (lien aussi en bas de l'accueil « Devenir livreur »), crée son compte, puis envoie son dossier : pièce d'identité recto et verso, photo de son visage, papiers de l'engin, photo de la plaque, numéro Mobile Money.
- **Papiers privés** : les photos sont dans un espace privé de Supabase (`courier-docs`), jamais publiques. Seuls l'admin et le livreur lui-même y accèdent.
- **Validation** : Admin → Accueil → **🛵 Livreurs** (pastille rouge = dossiers à vérifier). Ouvrez les papiers, comparez le visage avec la pièce, puis **Valider** ou **Refuser** avec un motif (« la photo ne correspond pas à la pièce », « plaque illisible »…). Le livreur voit le motif et refait ses photos.
- **À faire** : exécuter `etape2_livreurs.sql` dans Supabase. La clé `SUPABASE_SERVICE_ROLE_KEY` de Vercel doit être en place (déjà faite pour les propriétaires).

## 📍 Livraison selon la distance (étape 3a)

- **À faire d'abord** : exécuter `etape3a_tarifs.sql` dans Supabase.
- **Tarifs** : Admin → Accueil → **🏷️ Tarifs livraison** (prix de départ, prix au km, suppléments poids, part du livreur, distance max).
- **Position des commerces** : dans la fiche de chaque adresse (admin), bouton **📍 Enregistrer la position d'ici**, à faire sur place. Sans position, la livraison garde le prix fixe.
- **Client** : sur une commande, il appuie sur « Utiliser ma position », choisit le poids et voit le prix de livraison.
- **Envoyer un colis** : page `/course` (bandeau sur l'accueil). Le client paie la course en ligne ; elle apparaît dans Admin → **📦 Courses**.

## 🔔 Répartition des livreurs (étape 3b)

- **À faire d'abord** : exécuter `etape3b_dispatch.sql` dans Supabase (après `etape3a_tarifs.sql`).
- **Propriétaire** : quand il a fini de préparer, il appuie sur **📦 Commande prête : appeler un livreur** (ou « Je livre moi-même »).
- **Livreur** : dans `/livreur`, il passe **🟢 en ligne** (et autorise les notifications). Quand une commande est prête ou qu'un colis est payé, son téléphone reçoit une notification qui vibre ; l'application ouverte joue aussi un son. Le premier qui appuie sur **J'accepte** prend la course, puis **J'ai récupéré** et **J'ai livré**.
- **Admin** : Commandes → statut « Prête », nom du livreur affiché ; Courses → suivi des colis.
- Les clés VAPID (section 5) sont nécessaires pour les notifications ; sans elles, le livreur voit les courses en ouvrant l'application (rafraîchie toutes les 12 s).

## 💸 Gains et paiement des livreurs (étape 3c)

- **À faire d'abord** : exécuter `etape3c_gains.sql` dans Supabase (après la 3b).
- **Livreur** : dans `/livreur`, la rubrique **💰 Mes gains** montre ce qu'il va recevoir, l'argent des clients qu'il a gardé (déduit de ses gains) et ses paiements reçus.
- **Admin** : Accueil → **💸 Gains livreurs**. Pour chaque livreur : gains − argent gardé = net à payer.
  - **📲 Payer par CinetPay** : virement automatique sur son Mobile Money.
  - **✋ Déjà payé à la main** : si vous avez payé vous-même (ou si le livreur vous a remis de l'argent).
- **Virements automatiques** : il faut activer le service « Transferts » sur votre compte CinetPay, puis ajouter dans Vercel la variable `CINETPAY_TRANSFER_PASSWORD` (mot de passe API de votre compte CinetPay) et redéployer. Essayez d'abord avec un petit montant. Sans cela, utilisez « payé à la main ».
- **Commission** : sur une commande livrée par un livreur du site, les frais de livraison reviennent au site (ils paient le livreur) ; la commission du restaurant se calcule sur les plats seulement.

## 🔥 Promotions avec prix réduit

- Exécuter `promo_prix.sql` dans Supabase.
- Admin → Promotions : champ **Réduction en %** (il faut choisir l'adresse liée). Tant que la promo est « En ligne » (dates comprises), le prix réduit s'affiche (accueil, fiche, chambres, réservation) et c'est ce prix qui est payé. Le prix barré montre l'ancien prix.
- La réduction concerne les hôtels et résidences (chambres). Les commandes de repas ne sont pas concernées.
