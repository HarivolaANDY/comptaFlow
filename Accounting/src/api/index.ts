// Point central pour configurer Axios
import axios from 'axios';

// URL de l'API Django.
// Surchargeable via la variable d'environnement VITE_API_URL (ex. en production),
// sinon valeur par défaut du poste de développement.
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export default api;
