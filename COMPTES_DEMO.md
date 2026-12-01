# Comptes de démonstration

> **Développement uniquement.** Ces comptes viennent du seed (`pnpm seed`). Ne jamais les utiliser en production : changer les mots de passe et le secret TOTP, ou supprimer ces comptes.

- **Mot de passe commun :** `Demo-Passw0rd-2025`
- **Connexion :** http://localhost:3000/fr/login
- **Double authentification (TOTP) :** secret `JBSWY3DPEHPK3PXP` à ajouter dans une application d'authentification. En développement, le code n'est pas demandé à la connexion ; il le sera en production pour les enseignants, administrateurs et super admins.
- Les mots de passe ne sont stockés que sous forme d'empreinte (argon2id) : ils ne sont pas lisibles dans la base.

## Plateforme

| Nom           | E-mail                     | Rôle                                                          |
| ------------- | -------------------------- | ------------------------------------------------------------- |
| Karim Lamrani | `superadmin@demo.lms.test` | Super administrateur (établissement technique « Plateforme ») |

## Collège de démonstration

### Direction

| Nom             | E-mail                    | Rôle                    |
| --------------- | ------------------------- | ----------------------- |
| Nadia Bensouda  | `admin@demo.lms.test`     | Administrateur          |
| Youssef Belkadi | `pedagogie@demo.lms.test` | Responsable pédagogique |

### Enseignants

| Nom              | E-mail                | Classes / matière                                                                                                        |
| ---------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Khadija Mansouri | `prof1@demo.lms.test` | 6emeA/Mathematiques, CE1A/Mathematiques, CE2A/Mathematiques, CM1A/Mathematiques, CM2A/Mathematiques, 6emeB/Mathematiques |
| Mustapha Haddad  | `prof2@demo.lms.test` | 6emeB/Francais, CPA/Francais, CE1A/Francais, CE2A/Francais, CM1A/Francais, CM2A/Francais, 6emeA/Francais                 |
| Samira Saidi     | `prof3@demo.lms.test` | 5emeA/Mathematiques                                                                                                      |
| Abdelkader Rami  | `prof4@demo.lms.test` | 5emeB/Francais                                                                                                           |
| Latifa Jabri     | `prof5@demo.lms.test` | 4emeA/Mathematiques                                                                                                      |
| Hassan Cherkaoui | `prof6@demo.lms.test` | 4emeB/Francais                                                                                                           |

### Parent

| Nom              | E-mail                  | Enfant lié                               |
| ---------------- | ----------------------- | ---------------------------------------- |
| Rachid El Amrani | `parent1@demo.lms.test` | Lina El Amrani (`eleve01@demo.lms.test`) |

### Élèves (40)

| Nom              | E-mail                  | Classe |
| ---------------- | ----------------------- | ------ |
| Lina El Amrani   | `eleve01@demo.lms.test` | 6emeA  |
| Yassine Benali   | `eleve02@demo.lms.test` | 6emeB  |
| Salma Alaoui     | `eleve03@demo.lms.test` | 5emeA  |
| Adam Bennani     | `eleve04@demo.lms.test` | 5emeB  |
| Imane Tazi       | `eleve05@demo.lms.test` | 4emeA  |
| Rayan El Idrissi | `eleve06@demo.lms.test` | 4emeB  |
| Aya Chraibi      | `eleve07@demo.lms.test` | 6emeA  |
| Hamza Berrada    | `eleve08@demo.lms.test` | 6emeB  |
| Nour El Fassi    | `eleve09@demo.lms.test` | 5emeA  |
| Ilyas Lahlou     | `eleve10@demo.lms.test` | 5emeB  |
| Malak Ouazzani   | `eleve11@demo.lms.test` | 4emeA  |
| Anas Kettani     | `eleve12@demo.lms.test` | 4emeB  |
| Hiba Sqalli      | `eleve13@demo.lms.test` | 6emeA  |
| Omar Benjelloun  | `eleve14@demo.lms.test` | 6emeB  |
| Douae Zniber     | `eleve15@demo.lms.test` | 5emeA  |
| Zakaria Naciri   | `eleve16@demo.lms.test` | 5emeB  |
| Meryem Bouzidi   | `eleve17@demo.lms.test` | 4emeA  |
| Ayoub El Amrani  | `eleve18@demo.lms.test` | 4emeB  |
| Kenza Benali     | `eleve19@demo.lms.test` | 6emeA  |
| Mehdi Alaoui     | `eleve20@demo.lms.test` | 6emeB  |
| Lina Bennani     | `eleve21@demo.lms.test` | 5emeA  |
| Yassine Tazi     | `eleve22@demo.lms.test` | 5emeB  |
| Salma El Idrissi | `eleve23@demo.lms.test` | 4emeA  |
| Adam Chraibi     | `eleve24@demo.lms.test` | 4emeB  |
| Imane Berrada    | `eleve25@demo.lms.test` | 6emeA  |
| Rayan El Fassi   | `eleve26@demo.lms.test` | 6emeB  |
| Aya Lahlou       | `eleve27@demo.lms.test` | 5emeA  |
| Hamza Ouazzani   | `eleve28@demo.lms.test` | 5emeB  |
| Nour Kettani     | `eleve29@demo.lms.test` | 4emeA  |
| Ilyas Sqalli     | `eleve30@demo.lms.test` | 4emeB  |
| Malak Benjelloun | `eleve31@demo.lms.test` | 6emeA  |
| Anas Zniber      | `eleve32@demo.lms.test` | 6emeB  |
| Hiba Naciri      | `eleve33@demo.lms.test` | 5emeA  |
| Omar Bouzidi     | `eleve34@demo.lms.test` | 5emeB  |
| Douae El Amrani  | `eleve35@demo.lms.test` | 4emeA  |
| Zakaria Benali   | `eleve36@demo.lms.test` | 4emeB  |
| Meryem Alaoui    | `eleve37@demo.lms.test` | 6emeA  |
| Ayoub Bennani    | `eleve38@demo.lms.test` | 6emeB  |
| Kenza Tazi       | `eleve39@demo.lms.test` | 5emeA  |
| Mehdi El Idrissi | `eleve40@demo.lms.test` | 5emeB  |

## Où se connecter selon le rôle

| Rôle                 | Page d'arrivée                                                  |
| -------------------- | --------------------------------------------------------------- |
| Super administrateur | `/super-admin` (tableau de bord, écoles, utilisateurs)          |
| Administrateur       | `/admin` (structure, classes, utilisateurs, compétences, audit) |
| Enseignant           | `/dashboard`, `/cours`, `/exercices`, `/devoirs`                |
| Élève                | `/dashboard`, `/cours`, `/devoirs`                              |
| Parent               | `/dashboard`                                                    |
