import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';

interface Message {//Définit Structure d'un message 
  type: 'USER' | 'BOT';//soit un User, soit un Bot , et pas autre chose
  content: string;//contenu du message 
  timestamp: Date;//heure d'envoi du message 
}

export default function ChatbotButton() {
  // ==================== ÉTATS ====================
  
  const [isOpen, setIsOpen] = useState(false);
  // ☝️ isOpen = la fenêtre est ouverte ou fermée ?
  // setIsOpen = fonction pour la changer

  const [messages, setMessages] = useState<Message[]>([]);
 // ☝️ Liste vide au départ, va contenir tous les messages

  const [inputValue, setInputValue] = useState('');
  // ☝️ Ce que l'utilisateur tape dans la zone de texte
  
  const [sessionId] = useState(`session_${Date.now()}`);
  // ☝️ ID unique pour cette conversation
  // Date.now() = numéro unique basé sur l'heure (genre 1715434678901)
  
  const [loading, setLoading] = useState(false);
  // ☝️ En train d'attendre la réponse de l'IA

  const messagesEndRef = useRef<HTMLDivElement>(null);
  // ☝️ Référence au dernier message pour scroller automatiquement

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // ==================== ENVOYER UN MESSAGE ====================

  const sendMessage = async () => {
    if (!inputValue.trim()) return;
    // ☝️ Si la zone de texte est vide → Ne fait rien
    // .trim() = enlève les espaces avant/après

    const userMessage: Message = {// Crée Objet "message de l'utilisateur" 
      type: 'USER',
      content: inputValue,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);// [...prev, userMessage] = "prends les anciens messages + ajoute le nouveau"
    // ☝️ Ajoute le message à la liste
    
    const question = inputValue;
    setInputValue('');// Efface la zone de texte
    setLoading(true);//  Dit "on est en train de charger"

    try {
      console.log('📤 Envoi de la question à Django...');
      
      const response = await axios.post(
        'http://localhost:8000/api/chat/',
        // ☝️ Envoie une requête POST(POST = "envoie des données") à cette URL
        {
          question: question,
          session_id: sessionId
          // ☝️ Les données qu'on envoie
        }
      );

      console.log('✅ Réponse reçue :', response.data);

      const botMessage: Message = {//  Crée Objet "message du bot
        type: 'BOT',
        content: response.data.response,//response.data.response = la réponse que Django a renvoyée
        timestamp: new Date()
      };

      setMessages(prev => [...prev, botMessage]);
       // ☝️ Ajoute la réponse du bot à la liste

    } catch (error: any) {
      console.error('❌ Erreur chatbot :', error);
      
      const errorMessage: Message = {// creation objet errorMessage 
        type: 'BOT',
        content: `❌ Erreur : ${error.response?.data?.error || 'Je n\'ai pas pu répondre. Vérifiez que Django tourne.'}`,
        // ☝️ Essaie d'afficher l'erreur reçue de Django
        // Si pas d'erreur détaillée, affiche un message par défaut
        timestamp: new Date()
      };

      setMessages(prev => [...prev, errorMessage]);
    } finally {
      // ☝️ Peu importe si ça marche ou crash, exécute ça :
      setLoading(false);
    }
  };

  // ==================== RENDU (Ce qui s'affiche) ====================

  return (
    <>
      {/* ==================== BOUTON FLOTTANT ==================== */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          // ☝️ Quand on clique, ouvre la fenêtre
          className="fixed bottom-6 right-6 bg-gradient-to-br from-amber-500 to-amber-600 text-white rounded-full p-4 shadow-2xl hover:shadow-3xl hover:scale-110 transition-all z-40"
          // classes CSS pour positionner/styliser
          title="Ouvrir le chatbot IA"
        >
          <span className="text-2xl">💬</span>
        </button>
      )}

      {/* ==================== FENÊTRE CHATBOT ==================== */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 w-96 h-[600px] bg-slate-900 rounded-2xl shadow-2xl flex flex-col z-40 border border-slate-700">
          
          {/* ========== HEADER ========== */}
          <div className="bg-gradient-to-r from-amber-500 to-amber-600 text-white p-4 rounded-t-2xl flex justify-between items-center">
            <div>
              <h3 className="font-bold text-lg">ComptaFlow IA</h3>
              <p className="text-xs text-amber-100">Assistant comptable</p>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-white hover:bg-amber-700 rounded-full p-1 transition"
            >
              ✕
            </button>
          </div>

          {/* ========== ZONE MESSAGES ========== */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-800">
            {messages.length === 0 && (
            // ☝️ Si pas de messages, affiche un message de bienvenue  
              <div className="text-slate-400 text-center mt-8">
                <div className="text-4xl mb-2">👋</div>
                <p className="text-sm">Posez-moi une question !</p>
                <p className="text-xs text-slate-500 mt-2">
                  Exemples : "Montre-moi le journal", "Quel est le bilan ?"
                </p>
              </div>
            )}

            {/* Messages */}
<<<<<<< HEAD
            {/* Messages */}
{messages.map((msg, idx) => (
  <div
    key={idx}
    className={`flex ${msg.type === 'USER' ? 'justify-end' : 'justify-start'}`}
  >
    <div
      className={`max-w-md p-4 rounded-lg text-sm ${
        msg.type === 'USER'
          ? 'bg-amber-500 text-white rounded-br-none'
          : 'bg-slate-700 text-slate-100 rounded-bl-none space-y-2'
      }`}
    >
      {msg.type === 'BOT' ? (
        <div className="space-y-3">
          {msg.content
            .split('\n')
            .filter(line => line.trim())
            .map((line, i) => {
              const trimmed = line.trim();
              
              // TITRES (lignes qui finissent par :)
              if (trimmed.endsWith(':')) {
                return (
                  <div key={i} className="font-bold text-amber-300 mt-2">
                    {trimmed}
                  </div>
                );
              }
              
              // LISTES (lignes avec • ou -)
              if (trimmed.startsWith('•') || trimmed.startsWith('-') || trimmed.match(/^\d+\./)) {
                return (
                  <div key={i} className="ml-3 flex gap-2">
                    <span className="text-amber-400 flex-shrink-0">→</span>
                    <span>{trimmed.replace(/^[•\-\d.]\s*/, '')}</span>
                  </div>
                );
              }
              
              // MONTANTS (lignes avec €)
              if (trimmed.includes('€')) {
                return (
                  <div key={i} className="font-semibold text-green-400">
                    {trimmed}
                  </div>
                );
              }
              
              // TEXTE NORMAL
              return (
                <div key={i} className="leading-relaxed">
                  {trimmed}
                </div>
              );
              })}
              </div>
              ) : (
              // Message utilisateur
              <div>{msg.content}</div>
              )}
              </div>
            </div>
          ))}
=======
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.type === 'USER' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-xs p-3 rounded-lg text-sm ${
                    msg.type === 'USER'
                      ? 'bg-amber-500 text-white rounded-br-none'// Si c'est l'utilisateur : couleur orange
                      : 'bg-slate-700 text-slate-100 rounded-bl-none'// Si c'est le bot : couleur Grise
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
>>>>>>> autre/main

            {/* Indicateur de chargement */}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-slate-700 text-slate-100 p-3 rounded-lg rounded-bl-none">
                  <span className="text-lg">⏳</span> L'IA réfléchit...
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* ========== INPUT ========== */}
          <div className="border-t border-slate-700 p-4 flex gap-2 bg-slate-900 rounded-b-2xl">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              // ☝️ Chaque fois qu'on tape, met à jour inputValue
              onKeyPress={(e) => {
                if (e.key === 'Enter' && !loading) {
                  sendMessage();
                }
              }}
              // ☝️ Si on appuie sur Entrée ET on n'est pas en train de charger → envoie
              


              placeholder="Tapez votre question..."
              className="flex-1 border border-slate-600 bg-slate-800 text-white rounded-lg p-2 text-sm focus:outline-none focus:border-amber-500 placeholder-slate-500"
              disabled={loading}
              // ☝️ Désactive l'input pendant le chargement
            />
            <button
              onClick={sendMessage}
              disabled={loading}
              // ☝️ Désactive le bouton pendant le chargement
              className="bg-amber-500 text-white px-4 py-2 rounded-lg hover:bg-amber-600 disabled:bg-slate-600 transition text-sm font-medium"
            >
              {loading ? '⏳' : '➤'}
              {/*☝️ Affiche ⏳ si on charge, sinon affiche ➤*/}
            </button>
          </div>
        </div>
      )}
    </>
  );
}