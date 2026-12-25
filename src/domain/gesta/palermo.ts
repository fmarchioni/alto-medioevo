/**
 * La grande impresa di Palermo: l'Emiro di Sicilia. Come nel 913, Palermo si solleva contro i Fatimidi d'Africa, fa
 * pregare nel nome del califfo di Baghdad, e la flotta siciliana va a bruciare quella del Mahdi davanti a Lamta. Poi il
 * Mahdi si vendica: Ibn Qurhub fu consegnato dai suoi. Qui si può fare meglio di lui.
 *
 * Tre atti, uno all'anno: la rivolta (servono almeno due fra il jund di Palermo, i Berberi di Girgenti e i rais della
 * flotta), la flotta (la battaglia di Lamta, in campo aperto sulla costa d'Africa), la vendetta dei Fatimidi (l'inviato
 * del Mahdi, il jund tentato dal tradimento, la difesa di Palermo). La proposta mandava la flotta contro la costa di un
 * rivale: qui va contro l'Africa fatimide, così l'impresa non tocca gli altri signori. Il lascito (le incursioni dal
 * mare) è rimasto fuori: compiuta, vale la corona come le altre.
 *
 * Solo dati (src/domain/gesta/copione.ts).
 */
import type { Copione } from './copione';

export const PALERMO: Copione = {
  id: 'palermo',
  titolo: "L'Emiro di Sicilia",
  sottotitolo: 'La rivolta contro il Mahdi, la flotta di Lamta, la vendetta dei Fatimidi.',
  potenze: { fatimidi: 40, bisanzio: 35 },
  personaggi: {
    anselmo: { nome: 'Frate Anselmo', ruolo: 'siniscalco del feudo', arte: '' },
    ardengo: { nome: 'Ser Ardengo', ruolo: "capitano d'armi", arte: '' },
    qadi: { nome: 'Il qadi', ruolo: 'giudice di Palermo', arte: 'legato' },
    jund: { nome: 'Abu Ghifar', ruolo: 'capo del jund di Palermo', arte: 'saraceni' },
    musa: { nome: 'Musa di Girgenti', ruolo: 'capo dei Berberi', arte: 'mercenari' },
    rais: { nome: 'Il rais Salim', ruolo: 'capitano della flotta', arte: 'contrabbando' },
    inviato: { nome: 'Abu Said', ruolo: 'generale del Mahdi', arte: 'doni-saraceni' },
  },
  atti: [
    {
      titolo: 'Atto primo: la rivolta',
      luogo: 'Palermo',
      arte: 'impresa-palermo-1',
      inizio: 'apertura',
      tranello: { chi: 'anselmo', testo: "Signore, nei mercati di Palermo una parola costa meno di un'arancia. La vostra è arrivata a Mazara in due giorni, e il governatore del Mahdi ha comprato chi doveva stare con voi. La piazza si è svuotata, e la rivolta aspetta un altro anno." },
      alleati: [2, "Signore, una rivolta con un solo amico si chiama congiura, e le congiure il Mahdi le impicca. Si riprova l'anno prossimo, con più spade."],
      nodi: [
        {
          id: 'apertura', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, il governatore del Mahdi è fuggito a Mazara, e Palermo è in piazza. Il Mahdi d'Africa ci tassa come una provincia e ci tratta come un nemico.\nChi guida la rivolta diventa emiro di Sicilia. Ma da soli non si tiene un'isola: servono almeno due fra il jund, i Berberi di Girgenti e i rais della flotta.",
          battute: [
            { id: 'rivolta', testo: 'Allora guidiamola noi.', effetto: 'Comincia la rivolta: servono almeno due alleati.', si: { risposta: "Lo sapevo. Il qadi vi aspetta in moschea: prima delle spade, bisogna decidere nel nome di chi si prega.", va: 'qadi' } },
          ],
        },
        {
          id: 'qadi', tipo: 'dialogo', chi: 'qadi',
          testo: "Signore, venerdì salgo sul pulpito. Nel sermone si nomina il signore dei credenti, e oggi è il Mahdi d'Africa.\nNel nome di chi devo pregare?",
          battute: [
            { id: 'baghdad', testo: 'Nel nome del califfo di Baghdad.', effetto: 'Non costa nulla. Palermo ha una bandiera, ma il Mahdi non perdonerà.', si: { risposta: "Le bandiere nere di Baghdad sulle mura di Palermo! Il popolo piangerà di gioia, e il Mahdi di rabbia.", va: 'jund', segno: 'baghdad', favore: { fatimidi: -20 } } },
            { id: 'mahdi', testo: "Nel nome del Mahdi, per ora. Le spade parlano prima dei sermoni.", effetto: 'Non costa nulla. Il Mahdi resta meno furioso.', si: { risposta: "Prudente. Il Mahdi resterà nel sermone, e voi fuori dalla sua lista, almeno per un po'.", va: 'jund', favore: { fatimidi: 5 } } },
          ],
        },
        {
          id: 'jund', tipo: 'dialogo', chi: 'jund',
          testo: "Il jund di Palermo è l'esercito arabo dell'isola: i figli di chi la conquistò. Il Mahdi non ci paga da due anni.\nChe cosa date al jund, signore?",
          battute: [
            { id: 'paga', testo: 'La paga arretrata, tutta.', effetto: 'Costa un quinto della borsa. Il jund è con voi.', costo: { borsa: 0.2 }, si: { risposta: "Due anni di paga in una volta! Il jund è vostro, signore, fino all'ultima lancia.", va: 'musa', alleato: ['jund', 0.3] } },
            { id: 'bottino', testo: "Il bottino d'Africa, quando ci andremo.", effetto: "Non costa scudi. Il jund è con voi, ma il bottino lo vorrà davvero.", si: { risposta: "Il bottino d'Africa! Kairouan è piena d'oro, dicono. Il jund vi segue, ma si ricorderà della promessa.", va: 'musa', alleato: ['jund', 0.3], segno: 'bottino' } },
            { id: 'nulla', testo: "Il jund combatte per la Sicilia, non per la paga.", effetto: 'Il jund non vi aiuta.', si: { risposta: "Per la Sicilia. Belle parole, signore. Le dirò ai miei uomini, quando chiedono il pane.", va: 'musa' } },
          ],
        },
        {
          id: 'musa', tipo: 'dialogo', chi: 'musa',
          testo: "I Berberi di Girgenti non amano gli Arabi di Palermo, e gli Arabi di Palermo non amano noi. Ma amiamo ancora meno il Mahdi, che è berbero come noi e ci tratta peggio di tutti.\nChe cosa ci offrite?",
          battute: [
            { id: 'terre', testo: 'Le terre del governatore fuggito.', effetto: 'Costa 800 misure di grano, per la semina. I Berberi sono con voi.', costo: { grano: 800 }, si: { risposta: "Le terre del governatore, col grano per seminarle! Girgenti è con voi, signore.", va: 'rais', alleato: ['girgenti', 0.25] } },
            { id: 'oro', testo: "Un dono d'oro per ogni capo.", effetto: 'Costa un quarto della borsa. I Berberi sono con voi.', costo: { borsa: 0.25 }, si: { risposta: "L'oro di Palermo pesa come quello di Kairouan. Girgenti è con voi.", va: 'rais', alleato: ['girgenti', 0.25] } },
            { id: 'pari', testo: 'Palermo e Girgenti, pari nel consiglio dell\'emiro.', effetto: 'Quattro volte su dieci Musa ci crede. Altrimenti ride.', sorte: 0.4, si: { risposta: "Pari! Nessun emiro di Palermo ce l'aveva mai detto. Girgenti è con voi.", va: 'rais', alleato: ['girgenti', 0.25] }, no: { risposta: "Pari. Anche il governatore del Mahdi diceva così, prima di mandarci gli esattori.", va: 'rais' } },
          ],
        },
        {
          id: 'rais', tipo: 'dialogo', chi: 'rais',
          testo: "Signore, le navi di Palermo sono in porto e i rais aspettano. Una rivolta su un'isola si vince sul mare, o non si vince.\nMa le navi sono vecchie, e i rais vogliono sapere che cosa ci guadagnano.",
          battute: [
            { id: 'navi', testo: 'Navi nuove, dai cantieri di Palermo.', effetto: 'Costano tre decimi della borsa. La flotta è con voi.', costo: { borsa: 0.3 }, si: { risposta: "Navi nuove! I rais le battezzeranno coi nomi delle loro madri. La flotta è vostra.", va: 'pronti', alleato: ['flotta', 0.3] } },
            { id: 'quota', testo: 'Ai rais un quinto di ogni preda.', effetto: "Non costa scudi. La flotta è con voi, e pretenderà la sua parte.", si: { risposta: "Un quinto! Con un quinto un rais compra una nave all'anno. La flotta è vostra.", va: 'pronti', alleato: ['flotta', 0.3], segno: 'bottino' } },
            { id: 'nulla', testo: 'I rais servono Palermo.', effetto: 'La flotta non vi aiuta.', si: { risposta: "Servono Palermo, sì. E Palermo, signore, li paga sempre. Tornate quando avrete deciso quanto.", va: 'pronti' } },
          ],
        },
        { id: 'pronti', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "Palermo è nostra, signore. I mercanti vi chiamano già emiro. Ma il Mahdi ha una flotta a Lamta, e prima o poi la manderà qui. Meglio andare a trovarla noi." },
      ],
    },
    {
      titolo: 'Atto secondo: la flotta di Lamta',
      luogo: "Lamta, costa d'Africa",
      arte: 'impresa-palermo-2',
      inizio: 'consiglio',
      tranello: { chi: 'ardengo', testo: "Signore, il nostro piano l'ha portato a Lamta una barca di tonnaroti, che pescano dove pagano meglio. La flotta del Mahdi ha levato l'ancora e ci aspettava dietro il capo. Siamo tornati con meno navi di quante ne avevamo." },
      nodi: [
        {
          id: 'consiglio', tipo: 'dialogo', chi: 'rais',
          testo: "Signore, la flotta del Mahdi è all'ancora davanti a Lamta, coi soldati accampati sulla spiaggia. Se la bruciamo lì, il Mahdi non potrà venire in Sicilia per anni.\nCome attacchiamo?",
          battute: [
            { id: 'fuoco', testo: 'Con le navi da fuoco, prima dei soldati.', effetto: 'Costa un quinto della borsa. Metà delle navi nemiche brucia prima della battaglia.', costo: { borsa: 0.2 }, si: { risposta: "Pece, zolfo e un vento da nord. Le navi del Mahdi bruciano come candele, e i soldati sulla spiaggia non sanno più dove guardare.", va: 'lamta', nemici: 0.8 } },
            { id: 'notte', testo: 'Di notte, coi remi fasciati.', effetto: "Una volta su due si brucia la flotta senza combattere. Altrimenti vi vedono, e la spiaggia è pronta.", sorte: 0.5, si: { risposta: "Remi fasciati, nessuna luce. All'alba il porto di Lamta era un falò, e noi già al largo.", va: 'vittoria' }, no: { risposta: "Un cane ha abbaiato, poi cento. I soldati del Mahdi ci aspettano sulla spiaggia con le torce.", va: 'lamta', nemici: 1.15 } },
            { id: 'avanti', testo: 'Sbarchiamo e prendiamoli sulla spiaggia.', effetto: 'Si combatte, subito.', si: { risposta: "Sulla spiaggia, allora. Il jund è già nell'acqua fino alla cintura.", va: 'lamta' } },
          ],
        },
        { id: 'lamta', tipo: 'battaglia', chi: 'ardengo', titolo: 'La battaglia di Lamta', testo: "I soldati del Mahdi difendono la spiaggia e le navi. Sbarcate e cacciateli: i vostri alleati combattono con voi.", fazione: 'saraceni', nemici: 1.1, mura: 0, vinta: 'vittoria', persa: 'rotta' },
        { id: 'vittoria', tipo: 'fine', chi: 'rais', riuscito: true, testo: "La flotta del Mahdi è cenere, signore! Per anni nessuna nave d'Africa toccherà la Sicilia. Ma il Mahdi non dimentica: tornerà, per terra o per mare." },
        { id: 'rotta', tipo: 'fine', chi: 'ardengo', riuscito: false, testo: "Ci hanno ricacciati in mare, signore. Abbiamo perso uomini e navi, e la flotta del Mahdi è ancora a Lamta. Si riprova l'anno prossimo." },
      ],
    },
    {
      titolo: 'Atto terzo: la vendetta dei Fatimidi',
      luogo: 'Palermo',
      arte: 'impresa-palermo-3',
      inizio: 'inviato',
      tranello: { chi: 'anselmo', testo: "Signore, quella parola è arrivata al generale del Mahdi prima del tramonto: a Palermo anche i muri hanno orecchie. Il jund ha creduto che lo voleste consegnare, e la notte stessa qualcuno ha aperto la Cala." },
      nodi: [
        {
          id: 'inviato', tipo: 'dialogo', chi: 'inviato',
          testo: "Il Mahdi, signore dei credenti, ha costruito una flotta nuova, e io la comando. Le mie navi sono davanti a Palermo.\nIl Mahdi perdona Palermo, se Palermo gli consegna il ribelle. Il ribelle siete voi.",
          battute: [
            { id: 'rifiuta', testo: 'Palermo non consegna nessuno.', effetto: 'Non costa nulla. Si combatte.', si: { risposta: "Allora il Mahdi verrà a prendervi. E chiederà al vostro jund di aprirgli le porte.", va: 'jund' } },
            { id: 'tributo', testo: "Un tributo al Mahdi, e ognuno a casa sua.", effetto: "Costano tre decimi della borsa. Abu Said lascia a terra parte dei suoi soldati.", costo: { borsa: 0.3 }, si: { risposta: "Un tributo. Il Mahdi lo prenderà, e prenderà anche voi. Ma metà dei miei uomini tornerà in Africa a portarglielo.", va: 'jund', nemici: 0.8, favore: { fatimidi: 10 } } },
            { id: 'bizantini', testo: 'Bisanzio ha navi in Calabria, generale.', effetto: "Col favore di Bisanzio almeno 50: Abu Said teme i Greci e sbarca meno soldati.", se: { favore: ['bisanzio', 50] }, si: { risposta: "I Greci... Vi siete venduto ai Greci, ribelle. Lascerò navi a guardare lo stretto.", va: 'jund', nemici: 0.85 } },
          ],
        },
        {
          id: 'jund', tipo: 'dialogo', chi: 'jund',
          testo: "Signore, il generale del Mahdi ha mandato un uomo al jund, di notte. Offre il perdono e due anni di paga a chi vi consegna.\nAlcuni dei miei ci pensano. Io no, forse. Che cosa dico loro?",
          battute: [
            { id: 'promessa', testo: 'Il bottino di Lamta è vostro, come promesso.', effetto: "Con la promessa del bottino: il jund resta, e combatte meglio.", se: { segno: 'bottino', alleato: 'jund' }, si: { risposta: "Il bottino di Lamta! I miei lo hanno visto bruciare, ora lo vedranno nelle loro borse. Il jund resta con voi.", va: 'sbarco', alleato: ['jund', 0.35] } },
            { id: 'bandiere', testo: 'Avete giurato sotto le bandiere di Baghdad.', effetto: "Con la preghiera per Baghdad: sei volte su dieci il jund si vergogna e resta. Altrimenti se ne va.", se: { segno: 'baghdad', alleato: 'jund' }, sorte: 0.6, si: { risposta: "Le bandiere nere... sì. Nessuno di noi vuole essere quello che le ha tradite. Il jund resta.", va: 'sbarco' }, no: { risposta: "Baghdad è lontana, signore, e il Mahdi è davanti al porto. Il jund se ne va a casa.", va: 'sbarco', perde: 'jund' } },
            { id: 'paga', testo: 'Pago io quello che offre il Mahdi.', effetto: 'Costa un quarto della borsa. Il jund resta.', costo: { borsa: 0.25 }, si: { risposta: "Due anni di paga, e senza dover tradire nessuno. Il jund resta con voi, signore.", va: 'sbarco' } },
            { id: 'fiducia', testo: 'Mi fido di voi, Abu Ghifar.', effetto: "Non costa nulla. Metà delle volte il jund resta, altrimenti vi lascia.", sorte: 0.5, si: { risposta: "Vi fidate. È una cosa rara, a Palermo. Il jund resta con voi.", va: 'sbarco' }, no: { risposta: "Vi fidate di me, signore. Ma io non mi fido dei miei. Il jund si chiude nelle caserme.", va: 'sbarco', perde: 'jund' } },
          ],
        },
        { id: 'sbarco', tipo: 'battaglia', chi: 'ardengo', titolo: 'La vendetta del Mahdi', testo: "I soldati del Mahdi sbarcano alla Cala e vengono avanti verso le mura. Difendete Palermo: i vostri alleati sono con voi.", fazione: 'saraceni', nemici: 1.4, mura: 1, difesa: true, vinta: 'emiro', persa: 'consegnato' },
        { id: 'emiro', tipo: 'fine', chi: 'qadi', riuscito: true, testo: "Il generale del Mahdi è tornato in Africa con le navi vuote. Venerdì, signore, salirò sul pulpito, e nel sermone dirò il vostro nome: emiro di Sicilia." },
        { id: 'consegnato', tipo: 'fine', chi: 'anselmo', riuscito: false, testo: "Siamo vivi per miracolo, signore: i soldati del Mahdi sono entrati alla Cala, e ci siamo salvati sui monti. Palermo paga il perdono, e la rivolta è da rifare." },
      ],
    },
  ],
};
