/**
 * La grande impresa di Bari: il Catepano di Bari. Bari è città dell'imperatore d'Oriente, sede dello stratego di Longobardia;
 * per farsene signore davanti a tutti serve il titolo da Costantinopoli. Tre atti, uno all'anno: l'ambasceria a corte, la
 * difesa di Bari dal grande assalto saraceno, la flotta e i porti dell'Adriatico.
 *
 * Solo dati (src/domain/gesta/copione.ts). Nell'atto secondo si difende la propria città (la battaglia `difesa`): gli
 * alleati sono dentro le mura con voi, e le battute del consiglio di guerra indeboliscono l'assalto.
 */
import type { Copione } from './copione';

export const BARI: Copione = {
  id: 'bari',
  titolo: 'Il Catepano di Bari',
  sottotitolo: "Il titolo da Costantinopoli, Bari salva dai Saraceni, il mare dell'Adriatico.",
  potenze: { bisanzio: 40 },
  personaggi: {
    anselmo: { nome: 'Frate Anselmo', ruolo: 'siniscalco del feudo', arte: '' },
    ardengo: { nome: 'Ser Ardengo', ruolo: "capitano d'armi", arte: '' },
    logoteta: { nome: 'Il logoteta del dromo', ruolo: "ministro dell'imperatore", arte: 'doni-bizantini' },
    eunuco: { nome: 'Il parakoimomenos', ruolo: "ciambellano del Sacro Palazzo", arte: 'esito-corrompere-bizantini' },
    imperatore: { nome: "L'imperatore", ruolo: 'basileus dei Romani', arte: 'bizantini' },
    doge: { nome: 'Il doge di Venezia', ruolo: 'signore della laguna', arte: 'contrabbando' },
    amalfi: { nome: 'Mauro di Amalfi', ruolo: 'mercante e armatore', arte: 'fiera-spedizioni' },
    drungario: { nome: 'Il drungario', ruolo: 'ammiraglio della flotta imperiale', arte: 'doni-bizantini' },
  },
  atti: [
    {
      titolo: "Atto primo: l'ambasceria",
      luogo: 'Costantinopoli',
      arte: 'impresa-bari-1',
      inizio: 'apertura',
      tranello: { chi: 'anselmo', testo: "Signore, a Costantinopoli ogni parola si pesa due volte, e la vostra pesava male. Al Sacro Palazzo hanno riso dietro le colonne, e un segretario ha cancellato il nostro nome dalla lista. Ci rimandano a Bari con molti inchini e nessun titolo." },
      nodi: [
        {
          id: 'apertura', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, Bari è dell'imperatore d'Oriente, almeno sulle carte di Costantinopoli. E a Costantinopoli le carte contano più delle spade.\nSe l'imperatore vi nomina catepano, tutta la Puglia vi ubbidirà, e il regno sarà a un passo.\nLa nave è pronta. Il mal di mare, purtroppo, anche.",
          battute: [
            { id: 'nave', testo: 'Si salpa per Costantinopoli.', effetto: "Comincia l'ambasceria: serve l'udienza, e il titolo.", si: { risposta: 'Porto i doni, le lettere e un secchio. Il secchio è per me.', va: 'logoteta' } },
          ],
        },
        {
          id: 'logoteta', tipo: 'dialogo', chi: 'logoteta',
          testo: "Benvenuti nella Città. Avete visto le mura? Tutti le guardano. Poi guardano il porto, poi le chiese, poi la borsa.\nL'imperatore riceve chi è degno di essere ricevuto. Chi è degno lo decido io, dopo aver esaminato con cura... i doni.",
          battute: [
            { id: 'seta', testo: "Argento di Puglia per il tesoro imperiale.", effetto: 'Costa un quarto della borsa. Il logoteta vi apre le porte.', costo: { borsa: 0.25 }, si: { risposta: 'Argento pugliese! Un poco opaco, ma pesa giusto. Siete degni, e lo scrivo.', va: 'eunuco', favore: { bisanzio: 15 } } },
            { id: 'grano', testo: 'Il grano di Bari per i granai della Città.', effetto: 'Costano mille misure di grano. La Città ha sempre fame.', costo: { grano: 1000 }, si: { risposta: "Grano! La plebe della Città mangia e non si lamenta, e quando la plebe non si lamenta l'imperatore dorme. Siete degni.", va: 'eunuco', favore: { bisanzio: 20 } } },
            { id: 'antichi', testo: "Bari è romana da sempre: il suo signore non ha bisogno di doni.", effetto: 'Quattro volte su dieci il logoteta apprezza. Altrimenti si offende.', sorte: 0.4, si: { risposta: "Romani da sempre! Che bella frase. La userò anch'io, con qualcun altro. Passate.", va: 'eunuco', favore: { bisanzio: 10 } }, no: { risposta: "Anche i Bulgari dicono di essere romani da sempre. Li riceviamo in cortile, coi cani. Aspettate fuori.", va: 'eunuco', favore: { bisanzio: -15 } } },
          ],
        },
        {
          id: 'eunuco', tipo: 'dialogo', chi: 'eunuco',
          testo: "L'udienza, sì. L'udienza c'è. Ci sono anche altri cinquanta ambasciatori, e l'imperatore ne riceve tre al mese.\nIo tengo la lista. La lista è lunga. Le liste, come sapete, si possono accorciare.",
          battute: [
            { id: 'paga', testo: 'Accorciamola, allora.', effetto: "Costa un quinto della borsa. L'udienza è domani.", costo: { borsa: 0.2 }, si: { risposta: "Che gioia, una lista più corta. Domani, all'ora terza. Inchinatevi tre volte, e non guardate i leoni: ruggiscono.", va: 'udienza', favore: { bisanzio: 5 } } },
            { id: 'attesa', testo: 'Aspetteremo il nostro turno.', effetto: 'Non costa nulla, ma la corte si stanca: metà delle volte perdete favore.', sorte: 0.5, si: { risposta: 'Tre mesi di attesa, e un giorno di udienza. È il ritmo della Città. Domani, all\'ora terza.', va: 'udienza' }, no: { risposta: "Sei mesi di attesa. Nel frattempo il logoteta si è dimenticato di voi, e ha ricevuto i Veneziani due volte. L'udienza, però, c'è.", va: 'udienza', favore: { bisanzio: -15 } } },
            { id: 'logoteta', testo: 'Il logoteta ci ha già fatti degni: tanto basta.', effetto: 'Col favore di Bisanzio alto, si passa avanti senza pagare.', se: { favore: ['bisanzio', 55] }, si: { risposta: "Ah, il logoteta. Un uomo stimato. Da lui stesso, soprattutto. Va bene: domani, all'ora terza.", va: 'udienza' } },
          ],
        },
        {
          id: 'udienza', tipo: 'dialogo', chi: 'imperatore',
          testo: "Il trono sale verso il soffitto, i leoni d'oro ruggiscono, gli uccelli d'argento cantano. Di lassù, l'imperatore vi guarda.\n«Il signore di Bari. Che cosa chiede alla maestà dei Romani?»",
          battute: [
            { id: 'titolo', testo: 'Il titolo di catepano, e i soldati per difendere la Puglia.', effetto: "Col favore di Bisanzio almeno 60: l'imperatore vi nomina, e i suoi soldati verranno a Bari.", se: { favore: ['bisanzio', 60] }, si: { risposta: "«Sia. Il signore di Bari è catepano d'Italia. I nostri tagmata difenderanno la sua città come la nostra.»", va: 'catepano', alleato: ['tagmata', 0.4], favore: { bisanzio: 10 } } },
            { id: 'giuro', testo: "Giuro fedeltà all'imperatore, e chiedo il titolo.", effetto: "Sei volte su dieci l'imperatore accetta il giuramento: vi nomina, e Bisanzio se lo ricorderà.", sorte: 0.6, si: { risposta: "«Un giuramento davanti alla Chiesa della Sapienza. Lo ricorderemo, catepano.» I soldati verranno, ma meno di quanti ne servono.", va: 'catepano', alleato: ['tagmata', 0.25], segno: 'giuramento', favore: { bisanzio: 15 } }, no: { risposta: "«Molti giurano, pochi mantengono.» Il trono risale, i leoni ruggiscono, e l'udienza è finita.", va: 'congedo', favore: { bisanzio: -10 } } },
            { id: 'oro', testo: "Bari pagherà il tributo doppio, per dieci anni.", effetto: "Costa due quinti della borsa, subito: l'imperatore nomina chi paga.", costo: { borsa: 0.4 }, si: { risposta: "«Un suddito generoso è un suddito fedele.» Siete catepano. Il logoteta, nell'angolo, conta già.", va: 'catepano', alleato: ['tagmata', 0.3] } },
          ],
        },
        { id: 'catepano', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "Catepano d'Italia, signore! Ho fatto copiare il crisobollo dieci volte. Ma la notizia è arrivata anche a Palermo, e l'emiro non l'ha presa bene." },
        { id: 'congedo', tipo: 'fine', chi: 'anselmo', riuscito: false, testo: "Torniamo a mani vuote, signore, col mal di mare e senza titolo. Si riprova fra un anno, con doni migliori." },
      ],
    },
    {
      titolo: "Atto secondo: l'assalto a Bari",
      luogo: 'Bari',
      arte: 'impresa-bari-2',
      inizio: 'consiglio',
      tranello: { chi: 'ardengo', testo: "Signore, la vostra scelta l'ha sentita anche un pescatore di troppo, che di notte è uscito in barca verso le vele dell'emiro. I Saraceni sapevano dove eravamo deboli, e da lì sono entrati. Li abbiamo ricacciati, ma il quartiere del porto brucia ancora." },
      nodi: [
        {
          id: 'consiglio', tipo: 'dialogo', chi: 'ardengo',
          testo: "Signore, le vele dell'emiro sono all'orizzonte: cento navi, e sulle navi tutta l'Africa. Vogliono riprendersi Bari, come ai tempi del loro sultano.\nAbbiamo pochi giorni. Come ci prepariamo?",
          battute: [
            { id: 'mura', testo: 'Rinforzate le mura e la porta del mare.', effetto: "Costa un quarto della borsa. L'assalto si spezza contro la pietra.", costo: { borsa: 0.25 }, si: { risposta: 'Muratori giorno e notte, e calce più cara del vino. Ma le mura terranno.', va: 'assalto', nemici: 0.85 } },
            { id: 'catena', testo: 'La flotta dei Greci chiuda il porto con la catena.', effetto: "Col favore di Bisanzio almeno 60: metà delle navi nemiche non entra.", se: { favore: ['bisanzio', 60] }, si: { risposta: "Il drungario tende la catena da un molo all'altro. Le navi saracene ci sbattono contro come mosche sul vetro.", va: 'assalto', nemici: 0.7 } },
            { id: 'contado', testo: 'Chiamate dentro le mura la gente del contado, armata.', effetto: 'Costano ottocento misure di grano: le milizie di Puglia combattono con voi.', costo: { grano: 800 }, si: { risposta: 'Contadini con le falci, pescatori coi ramponi, e un fornaio con una pala enorme. Mangiano molto, ma combattono.', va: 'assalto', alleato: ['puglia', 0.2] } },
            { id: 'sortita', testo: 'Una sortita di notte: bruciamo le navi sulla spiaggia.', effetto: 'Quattro volte su dieci riesce, e l\'assalto si indebolisce molto. Altrimenti i nemici sono più rabbiosi.', sorte: 0.4, si: { risposta: 'Trenta navi bruciate! Si vedevano da Trani. Gli altri sbarcano lo stesso, ma senza metà delle scale.', va: 'assalto', nemici: 0.65 }, no: { risposta: 'Ci aspettavano. Siamo tornati in pochi, e loro adesso hanno una ragione in più.', va: 'assalto', nemici: 1.15 } },
            { id: 'pronti', testo: 'Alle mura, così come siamo.', effetto: 'La battaglia, subito.', si: { risposta: "Così come siamo! Che poi è come eravamo ieri, ma con più paura.", va: 'assalto' } },
          ],
        },
        { id: 'assalto', tipo: 'battaglia', chi: 'ardengo', titolo: "L'assalto a Bari", testo: "I Saraceni sbarcano sulla spiaggia e vengono avanti con le scale. Difendete la città.", fazione: 'saraceni', nemici: 1.6, mura: 1, difesa: true, vinta: 'salva', persa: 'presa' },
        { id: 'salva', tipo: 'fine', chi: 'ardengo', riuscito: true, testo: "Respinti, signore! Le navi dell'emiro tornano in Africa più leggere di come sono venute. Tutta l'Italia ha visto Bari tenere." },
        { id: 'presa', tipo: 'fine', chi: 'ardengo', riuscito: false, testo: "Sono entrati dal porto e hanno saccheggiato il quartiere dei mercanti prima che li ricacciassimo. Il titolo non basta, se Bari non si difende da sola." },
      ],
    },
    {
      titolo: 'Atto terzo: la flotta e i porti',
      luogo: 'Adriatico',
      arte: 'impresa-bari-3',
      inizio: 'mare',
      tranello: { chi: 'anselmo', testo: "Signore, quella promessa l'ha saputa il doge, poi Amalfi, poi il drungario, ognuno in una versione diversa. Ora ciascuno crede che abbiate venduto il porto all'altro, e il drungario ha scritto a Costantinopoli che Bari non è un porto sicuro. Niente flotta, per quest'anno." },
      nodi: [
        {
          id: 'mare', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, chi tiene il mare tiene la Puglia. L'imperatore vuole una flotta a Bari, ma le navi non bastano senza porti amici.\nVenezia ha le galee, Amalfi ha i mercanti, e il drungario ha l'ordine di decidere se ci fidiamo di voi.",
          battute: [
            { id: 'venezia', testo: 'Prima a Venezia.', effetto: 'Il doge vi riceve.', si: { risposta: 'Venezia: acqua dappertutto, tranne nel vino. Andiamo.', va: 'doge' } },
          ],
        },
        {
          id: 'doge', tipo: 'dialogo', chi: 'doge',
          testo: "Bari e Venezia sono sorelle: tutte e due figlie dell'imperatore, tutte e due col mare in casa.\nLe sorelle, però, litigano sui dazi. Se volete le nostre galee contro i pirati, parliamo di dazi.",
          battute: [
            { id: 'dazi', testo: 'Le navi di Venezia a Bari senza dazio.', effetto: 'Non costa nulla oggi. Le galee scorteranno la vostra flotta.', si: { risposta: 'Senza dazio! Il doge sorride, che per un doge è moltissimo. Le galee sono vostre.', va: 'amalfi', segno: 'venezia' } },
            { id: 'dono', testo: 'Un dono per San Marco, e amici come prima.', effetto: 'Costa un quinto della borsa.', costo: { borsa: 0.2 }, si: { risposta: 'San Marco ringrazia, e il doge con lui. Amici come prima, e un poco di più.', va: 'amalfi', segno: 'venezia' } },
            { id: 'no', testo: 'Bari non ha bisogno di Venezia.', effetto: 'Il doge se lo ricorderà.', si: { risposta: 'Allora Venezia non ha bisogno di Bari. Ci vediamo in mare, signore. Da lontano.', va: 'amalfi' } },
          ],
        },
        {
          id: 'amalfi', tipo: 'dialogo', chi: 'amalfi',
          testo: "Amalfi ha navi in ogni porto, da Alessandria a Costantinopoli. Se Bari ci apre il suo, noi apriamo i nostri.\nMa i nostri mercanti hanno paura dei Saraceni, e la paura costa.",
          battute: [
            { id: 'fondaco', testo: 'Un fondaco amalfitano a Bari, coi suoi privilegi.', effetto: 'Sette volte su dieci Mauro accetta. Amalfi apre i suoi porti.', sorte: 0.7, si: { risposta: 'Un fondaco nostro, con le nostre bilance! Le bilance, signore, sono la cosa più importante. I porti di Amalfi sono aperti.', va: 'drungario', segno: 'amalfi' }, no: { risposta: "Un fondaco a Bari, dove sono appena sbarcati i Saraceni? Ne riparliamo quando il mare sarà più calmo.", va: 'drungario' } },
            { id: 'scorta', testo: 'Le navi di Bari scorteranno le vostre.', effetto: 'Costa un quarto della borsa. Amalfi si fida.', costo: { borsa: 0.25 }, si: { risposta: 'Con la scorta, i nostri mercanti dormono tranquilli. Anche io, e io non dormo mai.', va: 'drungario', segno: 'amalfi' } },
          ],
        },
        {
          id: 'drungario', tipo: 'dialogo', chi: 'drungario',
          testo: "L'imperatore mi manda a vedere se Bari merita una flotta. Le flotte sono care, i catepani passano.\nConvincetemi.",
          battute: [
            { id: 'venezia', testo: 'Le galee di Venezia scorteranno la flotta.', effetto: 'Con Venezia amica: il drungario è convinto.', se: { segno: 'venezia' }, si: { risposta: "Venezia con voi! Allora la flotta non resterà sola. L'imperatore manderà le navi.", va: 'gloria', favore: { bisanzio: 10 } } },
            { id: 'amalfi', testo: 'Amalfi apre i suoi porti alle navi imperiali.', effetto: 'Con Amalfi amica: il drungario è convinto.', se: { segno: 'amalfi' }, si: { risposta: "I porti di Amalfi! Acqua, viveri e notizie da tutto il mare. La flotta verrà.", va: 'gloria', favore: { bisanzio: 10 } } },
            { id: 'giuro', testo: "Ho giurato davanti all'imperatore: Bari è sua.", effetto: 'Col giuramento dell\'ambasceria: il drungario si fida.', se: { segno: 'giuramento' }, si: { risposta: 'Un giuramento a Santa Sofia vale una flotta. Quasi. Va bene: la flotta verrà.', va: 'gloria' } },
            { id: 'paga', testo: 'Bari pagherà le navi.', effetto: 'Costa due quinti della borsa.', costo: { borsa: 0.4 }, si: { risposta: 'Un catepano che paga le navi! Lo scrivo subito, prima che cambiate idea.', va: 'gloria' } },
            { id: 'basta', testo: 'Bari si è già difesa da sola: questo basta.', effetto: 'Tre volte su dieci il drungario ci sta. Altrimenti niente flotta.', sorte: 0.3, si: { risposta: "Avete ragione, l'ho visto con questi occhi. Va bene: la flotta verrà.", va: 'gloria' }, no: { risposta: 'Da sola, sì, una volta. Le flotte servono per la seconda. Riferirò all\'imperatore che Bari non ha amici.', va: 'fallita', favore: { bisanzio: -10 } } },
          ],
        },
        { id: 'gloria', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "La flotta imperiale getta l'ancora a Bari, Venezia e Amalfi mandano i loro saluti, e i pirati cambiano rotta. Da Otranto a Pavia parlano del catepano. Il regno, signore, vi aspetta." },
        { id: 'fallita', tipo: 'fine', chi: 'anselmo', riuscito: false, testo: 'Niente flotta, signore, e senza flotta il mare è dei pirati. Bisognerà trovare amici sulla costa.' },
      ],
    },
  ],
};
