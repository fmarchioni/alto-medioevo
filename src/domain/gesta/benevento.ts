/**
 * La grande impresa di Benevento: l'Alleanza con l'Imperatore. Il principe di Benevento e Capua rende omaggio all'imperatore
 * d'Occidente e, coi suoi cavalieri, porta la guerra nella Puglia bizantina; all'assedio di Bovino si rischia la cattura e la
 * prigionia a Costantinopoli (come Pandolfo Capodiferro nel 969).
 *
 * Tre atti, uno all'anno: l'omaggio all'imperatore (che dà il contingente imperiale), la spedizione in Puglia (battaglia campale
 * contro i Bizantini), l'assedio di Bovino (con le mura; persa, si finisce prigionieri e l'atto fallisce comunque). La
 * proposta voleva la spedizione contro un signore rivale: qui è contro i Bizantini, così l'impresa non tocca gli altri.
 *
 * Solo dati (src/domain/gesta/copione.ts).
 */
import type { Copione } from './copione';

export const BENEVENTO: Copione = {
  id: 'benevento',
  titolo: "L'Alleanza con l'Imperatore",
  sottotitolo: "L'omaggio all'imperatore, i cavalieri imperiali in Puglia, l'assedio di Bovino.",
  potenze: { impero: 40, bisanzio: 40 },
  personaggi: {
    anselmo: { nome: 'Frate Anselmo', ruolo: 'siniscalco del feudo', arte: '' },
    ardengo: { nome: 'Ser Ardengo', ruolo: "capitano d'armi", arte: '' },
    cancelliere: { nome: 'Il cancelliere', ruolo: "segretario dell'imperatore", arte: 'console' },
    conte: { nome: 'Il conte palatino', ruolo: "barone dell'imperatore", arte: 'franchi' },
    imperatore: { nome: "L'imperatore", ruolo: "imperatore d'Occidente", arte: 'visita-re' },
    stratego: { nome: 'Lo stratego di Longobardia', ruolo: 'comandante bizantino in Puglia', arte: 'bizantini' },
    bovino: { nome: 'Ilderico', ruolo: 'notabile di Bovino', arte: 'traditore' },
  },
  atti: [
    {
      titolo: "Atto primo: l'omaggio all'imperatore",
      luogo: 'Pavia',
      arte: 'impresa-benevento-1',
      inizio: 'apertura',
      tranello: { chi: 'anselmo', testo: "Signore, a Pavia le parole viaggiano più veloci dei cavalli. Quel che avete detto è arrivato all'imperatore storpiato da tre cortigiani, e l'ultimo l'ha raccontato come una burla sul suo naso. L'udienza è annullata: si torna a Benevento coi complimenti e senza cavalieri." },
      alleati: [1, "Senza i cavalieri dell'imperatore la Puglia non si prende, signore: i Greci sono troppi. Si torna a Pavia fra un anno, con argomenti migliori."],
      nodi: [
        {
          id: 'apertura', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, l'imperatore tiene corte a Pavia. Tutti i grandi del regno vanno a inginocchiarsi, e chi non va è guardato storto.\nSe Benevento si inginocchia per prima, e bene, l'imperatore ci darà i suoi cavalieri per la Puglia. E dalla Puglia, signore, si vede la corona.",
          battute: [
            { id: 'pavia', testo: 'A Pavia, coi doni migliori.', effetto: "Comincia l'omaggio: serve il contingente imperiale.", si: { risposta: "Porto i cavalli migliori, i mantelli migliori, e la mia faccia migliore. Quest'ultima è la stessa di sempre.", va: 'cancelliere' } },
          ],
        },
        {
          id: 'cancelliere', tipo: 'dialogo', chi: 'cancelliere',
          testo: "Benevento! Il principe del Sud. L'imperatore vi aspettava. Cioè, aspettava tutti, e voi siete fra tutti.\nPrima dell'udienza, c'è la lista. E prima della lista, c'è il cancelliere.",
          battute: [
            { id: 'cavalli', testo: "Dieci cavalli di Benevento per le scuderie imperiali.", effetto: 'Costa un quinto della borsa. Il cancelliere vi mette in cima alla lista.', costo: { borsa: 0.2 }, si: { risposta: "Cavalli del Sud! Corrono come il vento e mangiano come i Franchi. In cima alla lista.", va: 'conte', favore: { impero: 15 } } },
            { id: 'grano', testo: 'Il grano di Capua per i soldati dell\'imperatore.', effetto: 'Costano mille misure di grano.', costo: { grano: 1000 }, si: { risposta: "Grano! Un esercito che mangia è un esercito che non si lamenta. In cima alla lista.", va: 'conte', favore: { impero: 15 } } },
            { id: 'attesa', testo: 'Aspetteremo il nostro turno, come tutti.', effetto: "Non costa nulla. Metà delle volte la corte vi dimentica un poco.", sorte: 0.5, si: { risposta: "Che pazienza! Siete il primo principe paziente che vedo. L'udienza è dopodomani.", va: 'conte' }, no: { risposta: "Il turno è arrivato dopo un mese. Nel frattempo l'imperatore ha ricevuto i Toscani tre volte.", va: 'conte', favore: { impero: -10 } } },
          ],
        },
        {
          id: 'conte', tipo: 'dialogo', chi: 'conte',
          testo: "Il principe di Benevento, a Pavia! Credevo che al Sud non sapeste neanche dov'è il nord.\nL'imperatore ascolta me, signore. Se io dico che i Longobardi del Sud sono fedeli, lo sono. Se no, no.",
          battute: [
            { id: 'amici', testo: 'Allora siamo amici, conte: un dono per voi.', effetto: 'Costa un quinto della borsa. Il conte parla bene di voi.', costo: { borsa: 0.2 }, si: { risposta: "Amici! Ho molti amici, e tutti generosi. Dirò all'imperatore che il Sud è fedelissimo.", va: 'imperatore', favore: { impero: 10 } } },
            { id: 'spada', testo: 'I Longobardi del Sud parlano con la spada, conte.', effetto: "Quattro volte su dieci il conte rispetta la fierezza. Altrimenti parla male di voi.", sorte: 0.4, si: { risposta: "Con la spada! Ah, mi piacete. Un uomo che minaccia un conte alla corte dell'imperatore è pazzo o coraggioso. Lo dirò all'imperatore: coraggioso.", va: 'imperatore', favore: { impero: 5 } }, no: { risposta: "Con la spada, eh? Lo riferirò all'imperatore, parola per parola. Anzi, con qualche parola in più.", va: 'imperatore', favore: { impero: -15 } } },
            { id: 'ignora', testo: "Parlerò io all'imperatore, conte.", effetto: 'Il conte non vi aiuta, ma neanche vi danneggia.', si: { risposta: "Prego, prego. Vedremo se l'imperatore capisce il dialetto.", va: 'imperatore' } },
          ],
        },
        {
          id: 'imperatore', tipo: 'dialogo', chi: 'imperatore',
          testo: "Il principe di Benevento. Ci hanno detto molte cose di voi, alcune buone.\nVolete i nostri cavalieri per prendere la Puglia ai Greci. E che cosa dà Benevento all'impero?",
          battute: [
            { id: 'vassallo', testo: "Benevento è vassalla dell'impero, oggi e sempre.", effetto: "Col favore dell'imperatore almeno 55: vi dà i suoi cavalieri migliori.", se: { favore: ['impero', 55] }, si: { risposta: "Oggi e sempre! Ci piace. I nostri cavalieri marceranno con voi, e torneranno con la Puglia.", va: 'omaggio', alleato: ['imperiali', 0.4], favore: { impero: 10 } } },
            { id: 'oro', testo: "Il tributo di Benevento, raddoppiato per dieci anni.", effetto: 'Costano tre decimi e mezzo della borsa, subito.', costo: { borsa: 0.35 }, si: { risposta: "Un vassallo che paga è un vassallo che sappiamo apprezzare. I cavalieri sono vostri.", va: 'omaggio', alleato: ['imperiali', 0.35] } },
            { id: 'bottino', testo: 'La metà del bottino di Puglia sarà dell\'impero.', effetto: "Metà delle volte l'imperatore accetta. Altrimenti, niente cavalieri.", sorte: 0.5, si: { risposta: "La metà! Della Puglia intera? Che principe generoso, con le cose degli altri. Va bene: i cavalieri vengono.", va: 'omaggio', alleato: ['imperiali', 0.3], segno: 'bottino' }, no: { risposta: "Il bottino prima si prende, poi si divide. Tornate quando avrete preso qualcosa.", va: 'congedo' } },
          ],
        },
        { id: 'omaggio', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "L'omaggio è fatto, i cavalieri imperiali sono con noi. L'anno prossimo, signore, si scende in Puglia." },
        { id: 'congedo', tipo: 'fine', chi: 'anselmo', riuscito: false, testo: "Torniamo da Pavia con molti complimenti e nessun cavaliere. Si riprova fra un anno." },
      ],
    },
    {
      titolo: 'Atto secondo: la spedizione in Puglia',
      luogo: 'Puglia',
      arte: 'impresa-benevento-2',
      inizio: 'consiglio',
      tranello: { chi: 'ardengo', testo: "Signore, lo stratego dei Greci aveva un uomo nel nostro campo: un mulattiere che parlava greco meglio di me. Sapeva già come avremmo attaccato, e ci ha aspettati con gli arcieri dove meno conveniva. I cavalieri dell'imperatore tornano a nord." },
      nodi: [
        {
          id: 'consiglio', tipo: 'dialogo', chi: 'ardengo',
          testo: "Signore, l'esercito è al confine: i nostri, i cavalieri dell'imperatore, e un sacco di muli. Lo stratego dei Greci ci aspetta in pianura, con le sue schiere e i suoi arcieri.\nCome la combattiamo?",
          battute: [
            { id: 'capua', testo: 'Chiamiamo anche i cavalieri di Capua.', effetto: 'Costano ottocento misure di grano (il foraggio). Capua marcia con voi.', costo: { grano: 800 }, si: { risposta: "Capua c'è! I cavalieri di Capua arrivano tardi, come sempre, ma arrivano.", va: 'piana', alleato: ['capua', 0.25] } },
            { id: 'guadi', testo: 'Paghiamo i pastori: ci mostrino i guadi per prenderli sul fianco.', effetto: 'Costa un quinto della borsa. I Greci si trovano attaccati dove non guardavano.', costo: { borsa: 0.2 }, si: { risposta: "I pastori conoscono ogni guado e ogni pecora della Puglia. Domattina i Greci ci troveranno dove non ci aspettano.", va: 'piana', nemici: 0.8 } },
            { id: 'carica', testo: "Che i cavalieri imperiali carichino per primi.", effetto: "Con i cavalieri dell'imperatore: sei volte su dieci la carica rompe le schiere greche. Altrimenti si sfianca.", se: { alleato: 'imperiali' }, sorte: 0.6, si: { risposta: "I cavalieri imperiali sono passati attraverso le schiere greche come un coltello nel burro. Ora tocca a noi.", va: 'piana', nemici: 0.75 }, no: { risposta: "La carica si è rotta sulle lance greche. I cavalieri imperiali sono tornati indietro, e brontolano in tedesco.", va: 'piana', nemici: 1.1 } },
            { id: 'avanti', testo: 'Avanti tutti insieme.', effetto: 'La battaglia, subito.', si: { risposta: "Tutti insieme! I Greci contano le nostre lance, noi contiamo le loro. Vediamo chi sa contare meglio.", va: 'piana' } },
          ],
        },
        { id: 'piana', tipo: 'battaglia', chi: 'ardengo', titolo: 'La battaglia nella piana', testo: "Le schiere dello stratego vi aspettano nella piana. I cavalieri imperiali sono con voi.", fazione: 'bizantini', nemici: 1, mura: 0, vinta: 'vittoria', persa: 'disfatta' },
        { id: 'vittoria', tipo: 'fine', chi: 'ardengo', riuscito: true, testo: "I Greci scappano verso Bovino, signore! Lo stratego si è chiuso nella città con quel che resta. L'anno prossimo, l'assedio." },
        { id: 'disfatta', tipo: 'fine', chi: 'ardengo', riuscito: false, testo: "Gli arcieri greci ci hanno fatti a pezzi, signore. I cavalieri imperiali tornano a nord. Si riprova fra un anno, se l'imperatore ce li ridà." },
      ],
    },
    {
      titolo: "Atto terzo: l'assedio di Bovino",
      luogo: 'Bovino',
      arte: 'impresa-benevento-3',
      inizio: 'consiglio',
      tranello: { chi: 'ardengo', testo: "Signore, la vostra decisione è salita a Bovino prima di noi, chiusa in una pagnotta portata da un fornaio. Lo stratego ha rinforzato le mura proprio dove contavamo di passare, e il campo si è sciolto sotto la pioggia." },
      nodi: [
        {
          id: 'consiglio', tipo: 'dialogo', chi: 'ardengo',
          testo: "Ecco Bovino, signore: in cima alla collina, con le mura greche e lo stratego dentro. Se la prendiamo, la Puglia è nostra. Se la perdiamo...\nPandolfo, il nonno di vostro nonno, ci ha lasciato le penne qui. Anzi, lo hanno mandato a Costantinopoli in catene. Come la prendiamo?",
          battute: [
            { id: 'fame', testo: "L'assediamo e aspettiamo che abbiano fame.", effetto: 'Costa tre decimi della borsa. I Greci escono deboli.', costo: { borsa: 0.3 }, si: { risposta: "Tre mesi di campo, sotto la pioggia di Puglia. Quando salirete, troverete i Greci a mangiare le cinghie dei sandali.", va: 'mura', nemici: 0.75 } },
            { id: 'ilderico', testo: 'Un notabile di Bovino ci apra una porta.', effetto: 'Costa un quarto della borsa. Quattro volte su dieci la porta si apre davvero.', costo: { borsa: 0.25 }, sorte: 0.4, si: { risposta: "Ilderico ha aperto la porta del mercato, di notte. Bovino è presa prima che lo stratego si metta le scarpe!", va: 'presa' }, no: { risposta: "Ilderico ha preso l'argento e l'ha portato allo stratego. Ora sanno che arriviamo, e da dove.", va: 'mura', nemici: 1.15 } },
            { id: 'imperatore', testo: "L'imperatore mandi altri cavalieri.", effetto: "Col favore dell'imperatore almeno 60: arrivano rinforzi.", se: { favore: ['impero', 60], alleato: 'imperiali' }, si: { risposta: "L'imperatore manda altri trecento cavalieri, con una lettera: «Prendete Bovino, e mandateci il vino.»", va: 'mura', alleato: ['imperiali', 0.5] } },
            { id: 'scale', testo: 'Le scale alle mura, subito.', effetto: "L'assalto, subito.", si: { risposta: "Scale, fune, e coraggio. Il coraggio è l'unica cosa che non dobbiamo comprare.", va: 'mura' } },
          ],
        },
        { id: 'mura', tipo: 'battaglia', chi: 'ardengo', titolo: "L'assedio di Bovino", testo: "Lo stratego difende Bovino dalle mura greche. I vostri alleati assaltano con voi.", fazione: 'bizantini', nemici: 0.8, mura: 1, vinta: 'presa', persa: 'prigionia' },
        {
          id: 'prigionia', tipo: 'dialogo', chi: 'stratego',
          testo: "Signore di Benevento! Che onore averlo qui, in catene. Il vostro antenato Pandolfo ha visto Costantinopoli da una nave, coi ferri ai piedi. Volete vederla anche voi?\nOppure potremmo parlare di un riscatto.",
          battute: [
            { id: 'riscatto', testo: 'Quanto volete?', effetto: 'Costano due quinti della borsa. Tornate libero, ma Bovino resta greca.', costo: { borsa: 0.4 }, si: { risposta: "Una cifra rotonda, che vi dirà il mio tesoriere. Andate, signore, e salutate l'imperatore d'Occidente. Da parte nostra.", va: 'liberato', favore: { bisanzio: 10 } } },
            { id: 'fuga', testo: "Non pagherò niente. (E stanotte si scappa.)", effetto: 'Tre volte su dieci si scappa. Altrimenti mesi di prigione, e l\'imperatore vi dimentica.', sorte: 0.3, si: { risposta: "La mattina dopo la cella era vuota, e il carceriere aveva una borsa nuova e nessuna memoria.", va: 'liberato' }, no: { risposta: "La fuga è finita sotto le mura, nel fango. Sei mesi di prigione, poi vi hanno lasciato andare, più magro e più saggio.", va: 'liberato', favore: { impero: -15 } } },
          ],
        },
        { id: 'presa', tipo: 'fine', chi: 'ardengo', riuscito: true, testo: "Bovino è nostra, signore! Lo stratego è scappato verso Bari, la Puglia apre le porte, e l'imperatore vi scrive «carissimo». Il regno, signore, vi aspetta." },
        { id: 'liberato', tipo: 'fine', chi: 'anselmo', riuscito: false, testo: "Bentornato, signore. Bovino resta greca, e la Puglia anche. Ma siete vivo, e libero: si riprova fra un anno, magari con un altro piano." },
      ],
    },
  ],
};
