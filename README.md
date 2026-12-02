# Projet Application Comptable

Une solution complète de gestion comptable avec un Frontend en React/TypeScript et un Backend en Django.

## 📁 Structure du Projet

Le projet est divisé en deux parties principales :

1.  **Frontend (`Accounting/`)** : Application client développée avec Vite, React, TypeScript et TailwindCSS.
2.  **Backend (`back_compta/`)** : API REST développée avec Django, Django REST Framework et intégration Gemini AI.

---

## 🚀 Tuto d'Installation Rapide

### 1. Configuration du Backend

```bash
cd back_compta
# Utiliser 'py' ou 'python' selon votre installation
py -m venv venv
# Activer l'env (Windows: venv\Scripts\activate | Mac/Linux: source venv/bin/activate)
.\venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
py manage.py migrate
py manage.py runserver
```
*Le backend tourne sur `http://localhost:8000`*

> **`DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `DJANGO_CORS_ALLOWED_ORIGINS`** (définies dans `back_compta/.env`, modèle dans `back_compta/.env.example`) : en production, `DJANGO_DEBUG=False` et une clé secrète générée sont **obligatoires** — le démarrage échoue explicitement si l'une des deux manque. `DJANGO_CORS_ALLOWED_ORIGINS` doit lister l'origine du frontend dès qu'il est servi depuis un autre domaine que l'API, faute de quoi le navigateur bloque les appels.

### 2. Configuration du Frontend

```bash
cd Accounting
npm install
cp .env.example .env
npm run dev
```
*Le frontend tourne sur `http://localhost:5173`*

> **`VITE_API_URL`** (définie dans `Accounting/.env`, modèle dans `Accounting/.env.example`) : URL de base de l'API Django. Elle est injectée à la compilation, donc **à définir avant `npm run build` en production**, sinon le front appelle `http://localhost:8000/api`.

---

## 🛠 Fonctionnalités

- **Gestion du Plan Comptable (PCG)**
- **Journal Général** avec validation d'équilibre
- **Grand Livre** et **Balance des comptes**
- **Bilan et Compte de Résultat** automatisés
- **Chatbot AI** pour l'assistance comptable (via Gemini)
- **Authentification JWT** sécurisée

---

## 🧹 Maintenance

Pour garder le projet propre :
- Les fichiers temporaires et les caches Python (`__pycache__`) ont été supprimés.
- Les dossiers inutiles ont été nettoyés.
- Les fichiers de dépendances (`requirements.txt`, `package.json`) sont à jour.

---

## 📄 Licence

Ce projet est destiné à un usage professionnel/éducatif.
