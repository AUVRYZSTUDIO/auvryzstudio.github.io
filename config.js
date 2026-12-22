// Configurazione del sito Auvryz Studio.
// Compila questi valori dopo aver creato il progetto su Supabase
// (Supabase > Project Settings > API: "Project URL" e "anon public key").
//
// La chiave "anon" è fatta per stare nel sito pubblico: i dati sono protetti
// dalle regole di sicurezza nel file supabase/schema.sql.
// NON mettere mai qui la chiave "service_role".
//
// Se lasci i campi vuoti il sito funziona lo stesso:
// il modulo contatti mostra un messaggio di prova e il portale demo salva i dati nel browser.
window.AUVRYZ = {
  supabaseUrl: 'https://jzbuixhhkkcnzhlukcej.supabase.co',      // es. 'https://abcdefghijkl.supabase.co'
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp6YnVpeGhoa2tjbnpobHVrY2VqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5MzI4ODcsImV4cCI6MjExMzUwODg4N30.-ZQcK6xzswCD0AGawrwUJiH5lezt_3lqPABeFGPyeDk',  // es. 'eyJhbGciOi...'
  email: 'auvryzstudio@gmail.com',
  // Agente vocale ElevenLabs della pizzeria demo (si carica solo quando l'utente preme il pulsante)
  elevenlabsAgentId: 'agent_3701mad86gz3ea39zhamgzra41jj'
};
