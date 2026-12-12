# Visago – AI image consultant

App web per la consulenza d'immagine con foto-rendering (taglio, barba, colore, outfit, Make me a star, Shopping, Guida taglio, Insta Me) in 6 lingue. Funziona da browser su iPhone, Android e computer e si aggiunge alla schermata Home come un'app.

## Configurazione gratuita consigliata (≈10 minuti)

| Funzione | Servizio | Costo |
|---|---|---|
| Analisi del viso e consigli | Google Gemini Flash | Piano gratuito, senza carta |
| Foto-rendering | Cloudflare Workers AI – FLUX.2 Klein 9B | Quota gratuita giornaliera |
| Hosting | GitHub + Vercel | Gratis |

### 1. Carica i file su GitHub
Carica **tutto il contenuto** di questa cartella nel repository, compresa la cartella `api` con `claude.js` e `render.js`.

### 2. Chiave Google (analisi)
1. Vai su https://aistudio.google.com e accedi con un account Google.
2. Premi **Get API key → Create API key** e copiala.

### 3. Codici Cloudflare (foto-rendering)
1. Crea un account gratuito su https://dash.cloudflare.com.
2. **Account ID**: nella home della dashboard, menu **⋯** accanto al nome dell'account → **Copy account ID** (oppure in **Workers & Pages**, colonna a destra).
3. **Token**: icona profilo in alto a destra → **Profile → API Tokens → Create Token** → modello **Workers AI** → **Continue to summary → Create Token**. Copialo (si vede una sola volta).

### 4. Vercel
1. https://vercel.com → **Continue with GitHub** → **Add New… → Project** → **Import** del repository.
2. In **Environment Variables** aggiungi:

| Nome | Valore |
|---|---|
| `GEMINI_API_KEY` | la chiave Google |
| `CF_ACCOUNT_ID` | l'Account ID Cloudflare |
| `CF_API_TOKEN` | il token Cloudflare |

3. **Deploy**. Apri il link `…vercel.app` dal telefono e aggiungilo alla schermata Home.

Se il progetto esiste già: **Settings → Environment Variables**, aggiungi le variabili, poi **Deployments → ⋯ → Redeploy**.

### Verifica veloce
- `https://TUO-LINK.vercel.app/api/claude` → deve mostrare `{"ok":true,"provider":"gemini"}`
- `https://TUO-LINK.vercel.app/api/render` → deve mostrare `{"ok":true,"provider":"cloudflare",…}`

## Limiti del gratuito
- **Cloudflare**: 10.000 "neurons" al giorno. Con FLUX.2 Klein 9B (il più fedele al volto tra i gratuiti) ogni rendering ne usa circa 1.500: circa 6 rendering al giorno. Ogni consulenza ne crea in automatico 3 (look completo + 2 tagli migliori); gli altri si creano toccando "Vedimi così". Finita la quota, i rendering ripartono il giorno dopo.
- Per più rendering al giorno (qualità un po' più bassa) imposta `CF_IMAGE_MODEL` = `@cf/black-forest-labs/flux-2-klein-4b`: circa 40-60 al giorno.
- **"Prova in Gemini"**: in ogni scheda c'è un pulsante che copia le istruzioni e apre Gemini (gemini.google.com), dove il modello Nano Banana è gratuito per uso personale: si allega la propria foto e si incollano le istruzioni. È la qualità migliore ottenibile gratis, ma non è automatica.
- **Gemini gratuito**: ha un limite di richieste al minuto e al giorno; se tante persone usano l'app insieme, qualche consulenza può dare "troppe richieste".
- **Privacy**: con i piani gratuiti Google può usare i dati inviati per migliorare i propri servizi. L'app lo indica agli utenti.

## Passare alla qualità massima (a pagamento, quando avrai utenti)
| Variabile | Effetto |
|---|---|
| `ANTHROPIC_API_KEY` | L'analisi passa a Claude (più precisa), al posto di Gemini |
| `RENDER_PROVIDER` = `gemini` | I rendering passano a Google "Nano Banana" (massima fedeltà al volto); serve la fatturazione attiva sul progetto Google |
| `IMAGE_MODEL` | Modello immagini Google (predefinito `gemini-2.5-flash-image`) |
| `TEXT_MODEL` | Modello testo Gemini (predefinito `gemini-2.5-flash`) |
| `CF_IMAGE_MODEL` | Modello Cloudflare (predefinito `@cf/black-forest-labs/flux-2-klein-9b`; `…/flux-2-klein-4b` consuma meno quota ma è meno fedele) |
| `ALLOWED_ORIGIN` | Accetta richieste solo dal tuo sito, es. `https://visago-xxxx.vercel.app` |

## Da sapere
- I rendering sono anteprime generate dall'AI: possono cambiare qualche dettaglio del viso.
- "Make me a star" non usa foto delle celebrità: applica alla foto del cliente lo stile descritto, senza farlo somigliare alla star.
- Le chiavi stanno solo su Vercel: non vanno mai scritte nei file del repository.
- Con GitHub Pages da solo l'app si apre ma l'AI resta spenta: serve Vercel.
