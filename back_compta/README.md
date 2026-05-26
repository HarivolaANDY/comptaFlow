# Backend Comptabilité - Django

Ceci est le backend de l'application de comptabilité, construit avec Django et Django REST Framework.

## 🛠 Prérequis

- Python 3.10+
- pip

## 🚀 Installation et Démarrage

1. **Naviguer dans le dossier backend :**
   ```bash
   cd back_compta
   ```

2. **Créer un environnement virtuel :**
   ```bash
   py -m venv venv
   ```

3. **Activer l'environnement virtuel :**
   - Sur Windows :
     ```bash
     .\venv\Scripts\activate
     ```
   - Sur macOS/Linux :
     ```bash
     source venv/bin/activate
     ```

4. **Installer les dépendances :**
   ```bash
   pip install -r requirements.txt
   ```

5. **Appliquer les migrations :**
   ```bash
   py manage.py migrate
   ```

6. **Lancer le serveur de développement :**
   ```bash
   py manage.py runserver
   ```

Le backend sera accessible sur `http://localhost:8000`.

## 📁 Structure du Projet

- `back_compta/` : Configuration principale du projet Django.
- `accounting/` : Logique métier pour la comptabilité (comptes, écritures, bilans).
- `users/` : Gestion des utilisateurs et authentification JWT.
- `chatbot/` : Intégration avec l'IA (Gemini) pour l'assistance comptable.
- `manage.py` : Script de gestion Django.

## 🔐 Configuration

Assurez-vous d'avoir un fichier `.env` à la racine de `back_compta/` avec les variables suivantes :
```env
GOOGLE_API_KEY=votre_cle_api_gemini
```

## 🐋 Docker (Optionnel)

Si vous préférez utiliser Docker :
```bash
docker-compose up --build
```
