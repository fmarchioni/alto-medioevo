/**
 * La grande impresa di Roma: il Senato di Alberico (932). Marozia, senatrice dei Romani, sposa a Castel Sant'Angelo Ugo di
 * Provenza, re d'Italia, che porta in città i suoi armati. Al banchetto Ugo schiaffeggia il figliastro Alberico; Alberico
 * solleva i rioni, assalta il castello, Ugo fugge calandosi dalle mura con una fune. Alberico diventa "principe e senatore di
 * tutti i Romani" e tiene il Papa sotto la sua mano per vent'anni.
 *
 * Tre atti, uno all'anno: la congiura durante le nozze, la sollevazione e l'assalto a Castel Sant'Angelo, il Senato. Solo dati
 * (src/domain/gesta/copione.ts). Gli alleati sono i Romani (i rioni, i nobili) e le guardie comprate: con due di loro il
 * castello si prende spesso, da soli quasi mai.
 */
import type { Copione } from './copione';

export const ROMA: Copione = {
  id: 'roma',
  titolo: 'Il Senato di Alberico',
  sottotitolo: "Le nozze di Marozia, la sollevazione dei rioni, Roma governata dal suo senatore.",
  potenze: { papato: 40 },
  personaggi: {
    anselmo: { nome: 'Frate Anselmo', ruolo: 'siniscalco del feudo', arte: '' },
    ardengo: { nome: 'Ser Ardengo', ruolo: "capitano d'armi", arte: '' },
    marozia: { nome: 'Marozia', ruolo: 'senatrice dei Romani', arte: 'nozze' },
    ugo: { nome: 'Ugo di Provenza', ruolo: "re d'Italia", arte: 'visita-re' },
    benedetto: { nome: 'Benedetto', ruolo: 'capitano del rione di Trastevere', arte: 'rivolta' },
    rotcario: { nome: 'Rotcario', ruolo: 'capitano delle guardie del re', arte: 'mercenari' },
    crescenzio: { nome: 'Crescenzio', ruolo: 'nobile romano', arte: 'casata' },
    papa: { nome: 'Papa Giovanni', ruolo: 'vescovo di Roma, figlio di Marozia', arte: 'legato' },
  },
  atti: [
    {
      titolo: 'Atto primo: le nozze di Marozia',
      luogo: 'Roma',
      arte: 'impresa-roma-1',
      inizio: 'apertura',
      tranello: { chi: 'anselmo', testo: "Signore, Roma è una città di finestre, e dietro ogni finestra c'è un orecchio. Quel che avete detto è arrivato a Marozia prima di cena, e da Marozia a Ugo prima del dolce. I Borgognoni raddoppiano le guardie, e chi doveva congiurare con voi ora fa finta di non conoscervi." },
      alleati: [2, "Un alleato solo non basta per sollevare Roma, signore: la congiura resta un discorso da osteria. Si riprova fra un anno, alle prossime nozze. Con Marozia, ce n'è sempre una."],
      nodi: [
        {
          id: 'apertura', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, Marozia si sposa di nuovo. È il terzo marito, e stavolta è il re d'Italia in persona: Ugo di Provenza.\nUgo entra in Roma coi suoi armati e si chiude con la sposa a Castel Sant'Angelo. Se ci resta, Roma è sua, e il Papa con lei.\nA meno che qualcuno, durante le nozze, non prepari una sorpresa. Una sorpresa grande. Con molte spade.",
          battute: [
            { id: 'nozze', testo: 'Andiamo alle nozze. E portiamo un regalo.', effetto: 'Comincia la congiura: servono almeno due alleati fra i Romani e le guardie.', si: { risposta: "Un regalo! Porto una coppa d'argento. E un pugnale, per sicurezza. Il pugnale non è per la sposa.", va: 'marozia' } },
          ],
        },
        {
          id: 'marozia', tipo: 'dialogo', chi: 'marozia',
          testo: "Che piacere, il signore di Roma alle mie nozze. Ugo è un uomo meraviglioso: ricco, potente, e lontano da casa sua.\nSo che in città si mormora. I Romani mormorano sempre. Voi, signore, da che parte mormorate?",
          battute: [
            { id: 'lodi', testo: 'Dalla vostra, senatrice. Sempre.', effetto: 'Marozia non sospetta nulla, e la congiura ha tempo.', si: { risposta: "Ecco un uomo saggio. Restate vicino a me al banchetto: si vede tutto, da lì. Anche chi mormora.", va: 'benedetto', segno: 'banchetto' } },
            { id: 'dono', testo: "Un dono per gli sposi: argento per la dote.", effetto: "Costa un quinto della borsa. Marozia vi apre le porte del castello.", costo: { borsa: 0.2 }, si: { risposta: "Che pensiero gentile. Venite quando volete al castello: le guardie vi conosceranno.", va: 'benedetto', segno: 'castello', favore: { papato: 5 } } },
            { id: 'avverti', testo: 'Ugo vi userà, e poi vi getterà via.', effetto: "Tre volte su dieci Marozia ci pensa. Altrimenti si insospettisce, e il Papa con lei.", sorte: 0.3, si: { risposta: "Lo so. Ma io userò lui per prima. Fate pure quel che dovete fare, signore: io non ho visto niente.", va: 'benedetto', segno: 'castello' }, no: { risposta: "Che parole velenose, alle mie nozze. Il Papa, mio figlio, saprà chi le ha dette.", va: 'benedetto', favore: { papato: -15 } } },
          ],
        },
        {
          id: 'benedetto', tipo: 'dialogo', chi: 'benedetto',
          testo: "I rioni sono stufi, signore. Ugo ha portato in città i suoi Borgognoni, che parlano strano, bevono il nostro vino e guardano le nostre donne.\nTrastevere si alza se si alzano gli altri rioni. E gli altri rioni si alzano se c'è da mangiare, dopo.",
          battute: [
            { id: 'grano', testo: 'Grano per i rioni, il giorno dopo la vittoria.', effetto: 'Costano ottocento misure di grano. I rioni si alzano con voi.', costo: { grano: 800 }, si: { risposta: "Pane per tutti! Allora Trastevere c'è, e con Trastevere anche Monti e la Suburra. Al segnale, siamo in strada.", va: 'rotcario', alleato: ['rioni', 0.4] } },
            { id: 'liberta', testo: 'Roma ai Romani, e niente re stranieri.', effetto: 'Metà delle volte basta il discorso.', sorte: 0.5, si: { risposta: "Roma ai Romani! L'ho gridato anch'io una volta, in osteria, e mi hanno dato ragione tutti. Al segnale, siamo in strada.", va: 'rotcario', alleato: ['rioni', 0.4] }, no: { risposta: "Bei discorsi. Li fanno tutti, prima di andare a cena col re. Fateci vedere qualcosa di più dei discorsi.", va: 'rotcario' } },
            { id: 'aspetta', testo: 'Per ora, aspettate il mio segnale e non fate niente.', effetto: 'Nessun alleato dai rioni, per ora.', si: { risposta: "Non fare niente è la cosa che ci riesce meglio. Aspettiamo.", va: 'rotcario' } },
          ],
        },
        {
          id: 'rotcario', tipo: 'dialogo', chi: 'rotcario',
          testo: "Io servo il re. Il re mi paga, ogni tanto. Quando non mi paga, servo lo stesso, ma con meno entusiasmo.\nChe cosa vuole da me il signore di Roma?",
          battute: [
            { id: 'compra', testo: "Che quando suonerà la campana, la porta del castello resti aperta.", effetto: 'Costa tre decimi della borsa. Le guardie sono vostre.', costo: { borsa: 0.3 }, si: { risposta: "Una porta aperta. Le porte si aprono così facilmente, a volte. Specie se qualcuno ha oliato i cardini con l'argento.", va: 'crescenzio', alleato: ['guardie', 0.3] } },
            { id: 'castello', testo: 'Marozia mi ha dato libero accesso: siamo già dentro.', effetto: 'Col favore di Marozia: le guardie vi lasciano passare, per poco.', se: { segno: 'castello' }, si: { risposta: "Se lo dice la senatrice, chi sono io per dire no? Ma ricordate: io non vi ho mai visto.", va: 'crescenzio', alleato: ['guardie', 0.2] } },
            { id: 'niente', testo: 'Niente. Era una visita di cortesia.', effetto: 'Le guardie restano del re.', si: { risposta: "Cortesia. Che parola rara, a Roma. Buona sera, signore.", va: 'crescenzio' } },
          ],
        },
        {
          id: 'crescenzio', tipo: 'dialogo', chi: 'crescenzio',
          testo: "La mia famiglia è romana da quando Romolo era in fasce. Gli stranieri vanno e vengono, noi restiamo.\nSe Ugo cade, chi comanda a Roma? Se la risposta mi piace, i miei uomini sono vostri.",
          battute: [
            { id: 'senato', testo: 'Un senato di famiglie romane, e io il primo fra voi.', effetto: "Non costa nulla oggi. Nel Senato, Crescenzio vorrà la sua parte.", si: { risposta: "Il primo fra pari. Mi piace, purché i pari siano pari davvero. I miei uomini sono vostri.", va: 'fine', alleato: ['nobili', 0.3], segno: 'senato' } },
            { id: 'oro', testo: 'Comanda chi paga i vostri uomini: io.', effetto: 'Costa un quarto della borsa.', costo: { borsa: 0.25 }, si: { risposta: "Una risposta semplice, da mercante. Ma l'argento è romano anche lui. I miei uomini sono vostri.", va: 'fine', alleato: ['nobili', 0.3] } },
            { id: 'io', testo: 'Comando io, e basta.', effetto: 'Quattro volte su dieci Crescenzio rispetta la franchezza.', sorte: 0.4, si: { risposta: "Almeno siete sincero. A Roma è così raro che quasi mi commuovo. I miei uomini sono vostri.", va: 'fine', alleato: ['nobili', 0.3] }, no: { risposta: "Un altro che comanda e basta. Ne abbiamo già uno, al castello. Buona fortuna, signore.", va: 'fine' } },
          ],
        },
        { id: 'fine', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "La congiura è pronta, signore. Le nozze sono finite, Ugo è rimasto a Castel Sant'Angelo coi suoi Borgognoni. L'anno prossimo, al primo pretesto, suona la campana." },
      ],
    },
    {
      titolo: "Atto secondo: Castel Sant'Angelo",
      luogo: 'Roma',
      arte: 'impresa-roma-2',
      inizio: 'schiaffo',
      tranello: { chi: 'ardengo', testo: "Signore, il segnale doveva restare segreto, ma un chierichetto l'ha detto a sua madre, e sua madre lava le camicie dei Borgognoni. Sul castello ci aspettavano con l'olio bollente, e i rioni sono scappati al primo pentolone." },
      nodi: [
        {
          id: 'schiaffo', tipo: 'dialogo', chi: 'ardengo',
          testo: "Signore, è successo! Al banchetto, Ugo ha dato uno schiaffo davanti a tutti a un giovane romano che gli versava l'acqua. Ha detto che l'acqua era fredda e i Romani anche peggio.\nMezza Roma l'ha già saputo. L'altra mezza lo saprà entro sera. È il momento?",
          battute: [
            { id: 'campana', testo: 'Suonate la campana: Roma si alza adesso.', effetto: 'La sollevazione, subito, con tutti gli alleati.', si: { risposta: "Suonano le campane di tutta Roma! Anche quelle che non c'entrano. I Borgognoni corrono al castello e chiudono la porta.", va: 'assalto' } },
            { id: 'porta', testo: 'Le guardie aprano la porta, come promesso.', effetto: "Con le guardie comprate: entrate prima che chiudano, e il castello è più debole.", se: { alleato: 'guardie' }, si: { risposta: "Rotcario mantiene la parola! La porta resta aperta per il tempo di un Pater Noster. Corto, ma basta.", va: 'assalto', nemici: 0.75 } },
            { id: 'ponte', testo: 'Prima chiudiamo il ponte, che non arrivino rinforzi.', effetto: 'Costa un quinto della borsa (barche, catene, uomini). I Borgognoni restano chiusi senza aiuto.', costo: { borsa: 0.2 }, si: { risposta: "Ponte chiuso, barche affondate. Ugo resta col suo castello e la sua sposa. Speriamo che vadano d'accordo.", va: 'assalto', nemici: 0.85 } },
            { id: 'trattare', testo: 'Mandiamo a dire a Ugo che se ne vada, e nessuno si fa male.', effetto: "Una volta su quattro Ugo, che non si fida di nessuno, se ne va da solo. Altrimenti si barrica.", sorte: 0.25, si: { risposta: "Ugo ha guardato giù dalle mura, ha visto mezza Roma con le torce, e ha fatto chiamare una fune. Lunga.", va: 'fune' }, no: { risposta: "Ugo ha risposto che i Romani sono buoni solo a fare rumore. Poi ha fatto rinforzare la porta.", va: 'assalto', nemici: 1.15 } },
          ],
        },
        { id: 'assalto', tipo: 'battaglia', chi: 'ardengo', titolo: "L'assalto a Castel Sant'Angelo", testo: "I Borgognoni di Ugo sono sulle mura del castello. I Romani insorti assaltano con voi.", fazione: 'franchi', nemici: 0.9, mura: 1, vinta: 'vittoria', persa: 'disfatta' },
        { id: 'vittoria', tipo: 'fine', chi: 'ardengo', riuscito: true, testo: "Il castello è nostro, signore! Ugo è scappato calandosi dalle mura con una fune, in camicia, e i Borgognoni dietro di lui. Marozia è chiusa in una torre. Roma è vostra." },
        { id: 'fune', tipo: 'fine', chi: 'ardengo', riuscito: true, testo: "Ugo se n'è andato calandosi dalle mura con una fune, senza un colpo di spada. Marozia è rimasta, e ora la guardiamo noi. Roma è vostra." },
        { id: 'disfatta', tipo: 'fine', chi: 'ardengo', riuscito: false, testo: "Il castello ha tenuto, signore. I rioni sono tornati a casa, i Borgognoni ridono dalle mura. Si riprova fra un anno, quando la rabbia sarà tornata." },
      ],
    },
    {
      titolo: 'Atto terzo: il Senato',
      luogo: 'Roma',
      arte: 'impresa-roma-3',
      inizio: 'papa',
      tranello: { chi: 'anselmo', testo: "Signore, quella parola è caduta male nella sala: le famiglie si sono guardate, il Papa ha chiuso gli occhi, e Crescenzio è uscito sbattendo la porta. Prima di sera c'erano tre congiure e nessun Senato." },
      nodi: [
        {
          id: 'papa', tipo: 'dialogo', chi: 'papa',
          testo: "Mia madre è in prigione, il suo sposo è scappato in camicia, e il signore di Roma è nel mio palazzo. Che cosa resta al Papa?\nDitemelo voi, signore. Poi deciderò se benedirvi o scomunicarvi.",
          battute: [
            { id: 'spirituale', testo: 'Al Papa le anime, a me la città.', effetto: 'Col favore della Chiesa almeno 50, Giovanni accetta.', se: { favore: ['papato', 50] }, si: { risposta: "Le anime. Sono tante, e non pagano dazio. Va bene: le anime a me, la città a voi.", va: 'marozia', favore: { papato: 5 } } },
            { id: 'rendite', testo: 'Le rendite della Chiesa restano al Papa, tutte.', effetto: 'Costa un quarto della borsa (quel che non incasserete). Il Papa è con voi.', costo: { borsa: 0.25 }, si: { risposta: "Tutte! Ecco un senatore che capisce la teologia. Vi benedico, e stavolta di cuore.", va: 'marozia', favore: { papato: 15 } } },
            { id: 'ordine', testo: "Il Papa farà quel che dice il senatore.", effetto: 'Tre volte su dieci il Papa si piega. Altrimenti la Chiesa vi è nemica.', sorte: 0.3, si: { risposta: "Farò quel che dite. Per ora. I Papi hanno buona memoria e vite lunghe.", va: 'marozia', favore: { papato: -10 } }, no: { risposta: "Il Papa non obbedisce ai senatori. Lo dirò dal pulpito, a tutta Roma, domenica.", va: 'marozia', favore: { papato: -25 } } },
          ],
        },
        {
          id: 'marozia', tipo: 'dialogo', chi: 'marozia',
          testo: "Eccomi qui, in una torre del mio castello. Ho avuto tre mariti, due papi in famiglia e tutta Roma ai miei piedi.\nE ora voi decidete di me. Pensateci bene, signore: le donne della mia famiglia non dimenticano.",
          battute: [
            { id: 'torre', testo: 'Resterete qui, con ogni riguardo, finché vivrete.', effetto: 'La senatrice non darà più fastidio.', si: { risposta: "Una torre con vista sul Tevere. Ho visto prigioni peggiori. Ne ho riempite parecchie.", va: 'crescenzio' } },
            { id: 'convento', testo: 'Un convento, lontano da Roma, e una buona rendita.', effetto: 'Costa un quinto della borsa. Il Papa, suo figlio, apprezza.', costo: { borsa: 0.2 }, si: { risposta: "Un convento. Pregherò per voi, signore. Molto. Tutti i giorni. Non dico che cosa.", va: 'crescenzio', favore: { papato: 10 } } },
          ],
        },
        {
          id: 'crescenzio', tipo: 'dialogo', chi: 'crescenzio',
          testo: "E ora il Senato. Le famiglie romane sono qui, tutte, in fila, coi vestiti buoni e le pretese lunghe.\nChi siede accanto al senatore, chi tiene le porte, chi riscuote i dazi del Tevere. Decidete, signore.",
          battute: [
            { id: 'pari', testo: 'Come promesso: un senato di famiglie, e io il primo fra pari.', effetto: 'Con la promessa del primo atto: le famiglie sono soddisfatte.', se: { segno: 'senato' }, si: { risposta: "Il primo fra pari. Patto mantenuto. Le famiglie applaudono, e quando applaudono le famiglie romane è una cosa rara.", va: 'gloria' } },
            { id: 'cariche', testo: 'Una carica per ogni famiglia, e un dono per ognuna.', effetto: 'Costa tre decimi della borsa.', costo: { borsa: 0.3 }, si: { risposta: "Cariche e doni! Il Senato è il posto più affollato di Roma, ma tutti sorridono.", va: 'gloria' } },
            { id: 'rioni', testo: 'Il Senato sono i rioni che mi hanno seguito: le famiglie stiano al loro posto.', effetto: 'Coi rioni dalla vostra: il popolo tiene a bada le famiglie, quattro volte su dieci senza rancori.', se: { alleato: 'rioni' }, sorte: 0.4, si: { risposta: "Il popolo in Senato! Le famiglie storcono il naso, ma Trastevere è sotto le finestre, e il naso lo storcono in silenzio.", va: 'gloria' }, no: { risposta: "Le famiglie si sono offese, tutte insieme. È la prima volta che vanno d'accordo su qualcosa.", va: 'congiura' } },
            { id: 'solo', testo: "Non serve un Senato: basto io.", effetto: 'Due volte su dieci funziona. Altrimenti le famiglie congiurano.', sorte: 0.2, si: { risposta: "Bastate voi. Le famiglie guardano, pensano, e decidono che per ora vi conviene lasciarvi fare.", va: 'gloria' }, no: { risposta: "Bastate voi, dite. Anche Ugo bastava a se stesso, e ora è in Provenza in camicia.", va: 'congiura' } },
          ],
        },
        {
          id: 'congiura', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, le famiglie congiurano: riunioni di notte, lettere a Ugo, il Papa che non dice né sì né no.\nSi può comprare la pace, a caro prezzo. Oppure lasciar perdere il Senato, per quest'anno.",
          battute: [
            { id: 'paga', testo: 'Paghiamo: cariche, doni e terre per tutti.', effetto: 'Costa metà della borsa.', costo: { borsa: 0.5 }, si: { risposta: "Pagato. Il Senato si riunisce, le famiglie sorridono, e il tesoro tossisce.", va: 'gloria' } },
            { id: 'rinvia', testo: 'Niente Senato, per ora.', effetto: "L'atto fallisce: penale, e il Senato si rifà fra due anni.", si: { risposta: 'Niente Senato. Roma è abituata ad aspettare: lo fa da mille anni.', va: 'fallita' } },
          ],
        },
        { id: 'gloria', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "Principe e senatore di tutti i Romani! Il Papa benedice, le famiglie siedono in Senato, Ugo è in Provenza. Da Pavia a Benevento si dice che Roma ha di nuovo un padrone. Il regno, signore, vi aspetta." },
        { id: 'fallita', tipo: 'fine', chi: 'anselmo', riuscito: false, testo: 'Il Senato non si è fatto, signore. Le famiglie litigano, il Papa aspetta, e Roma ride. Bisognerà ricominciare.' },
      ],
    },
  ],
};
