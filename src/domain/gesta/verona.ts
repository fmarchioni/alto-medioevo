/**
 * La grande impresa di Verona: la Fazione Bavarese. Come nel 934, una parte dei Veronesi col vescovo Raterio chiama in
 * Italia il duca Arnolfo di Baviera contro re Ugo. Nella storia Ugo vinse, riprese la città e chiuse Raterio in una torre
 * di Pavia: qui si può fare meglio.
 *
 * Tre atti, uno all'anno: l'ambasceria oltralpe (servono almeno due fra il clero di Raterio, i vassalli del conte Milone e
 * i cavalieri di Arnolfo), la battaglia dell'Adige (re Ugo scende con l'esercito: si combatte in campo aperto, coi
 * Bavaresi), la reazione del re (Milone tentato di cambiare parte, come fece davvero; il giudizio di Pavia, col rischio
 * della prigione; la pace con re Ugo). La proposta voleva una rivolta in una città rivale: qui la rivolta è contro re Ugo,
 * così l'impresa non tocca gli altri signori. Il lascito (il tributo della città rivale) è rimasto fuori: compiuta, vale la
 * corona come le altre.
 *
 * Solo dati (src/domain/gesta/copione.ts).
 */
import type { Copione } from './copione';

export const VERONA: Copione = {
  id: 'verona',
  titolo: 'La Fazione Bavarese',
  sottotitolo: "Arnolfo di Baviera oltre le Alpi, la battaglia dell'Adige, il giudizio di Pavia.",
  potenze: { baviera: 40, impero: 35 },
  personaggi: {
    anselmo: { nome: 'Frate Anselmo', ruolo: 'siniscalco del feudo', arte: '' },
    ardengo: { nome: 'Ser Ardengo', ruolo: "capitano d'armi", arte: '' },
    raterio: { nome: 'Raterio', ruolo: 'vescovo di Verona', arte: 'cattedrale' },
    milone: { nome: 'Milone', ruolo: 'conte di Verona', arte: 'traditore' },
    arnolfo: { nome: 'Arnolfo di Baviera', ruolo: 'duca di Baviera', arte: 'franchi' },
    giudice: { nome: 'Il conte palatino', ruolo: 'giudice del re a Pavia', arte: 'legato' },
    ugo: { nome: 'Re Ugo', ruolo: "re d'Italia", arte: 'visita-re' },
  },
  atti: [
    {
      titolo: "Atto primo: l'ambasceria oltralpe",
      luogo: 'Ratisbona, in Baviera',
      arte: 'impresa-verona-1',
      inizio: 'apertura',
      tranello: { chi: 'anselmo', testo: "Signore, re Ugo ha spie anche sul Brennero, e una sedeva alla vostra tavola. Quel che avete detto è arrivato a Pavia prima che voi arrivaste a Ratisbona, e Arnolfo ha ricevuto una lettera del re piena di promesse. Il duca dice che ci penserà: l'anno prossimo." },
      alleati: [2, "Signore, con un solo amico re Ugo ci schiaccia prima che i Bavaresi abbiano sellato i cavalli. Si riprova l'anno prossimo."],
      nodi: [
        {
          id: 'apertura', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, re Ugo governa da Pavia coi suoi Borgognoni e tratta Verona come una stalla. Il vescovo Raterio dice che c'è un solo uomo che può cacciarlo: Arnolfo, duca di Baviera.\nMa prima di passare le Alpi servono amici in città: almeno due fra il clero, il conte Milone e lo stesso Arnolfo.",
          battute: [
            { id: 'parti', testo: 'Cominciamo da Verona, poi le Alpi.', effetto: 'Comincia l\'ambasceria: servono almeno due alleati.', si: { risposta: "Il vescovo vi aspetta in cattedrale. Poi il conte, poi la neve del Brennero.", va: 'raterio' } },
          ],
        },
        {
          id: 'raterio', tipo: 'dialogo', chi: 'raterio',
          testo: "Signore, io ho studiato a Lobbes, e in Italia ho trovato preti con le mogli e vescovi con le spade. Re Ugo li protegge tutti, perché gli pagano.\nSe volete il clero di Verona, ditemi che cosa farete della Chiesa.",
          battute: [
            { id: 'riforma', testo: 'Avrete mano libera per riformarla.', effetto: 'Non costa scudi. Il clero è con voi, ma Raterio si farà dei nemici.', si: { risposta: "Mano libera! Allora i preti di Verona andranno in chiesa a pregare, e non al mercato. Il clero è vostro.", va: 'milone', alleato: ['clero', 0.25], segno: 'riforma' } },
            { id: 'dono', testo: 'Un dono per la cattedrale.', effetto: 'Costa un quinto della borsa. Il clero è con voi.', costo: { borsa: 0.2 }, si: { risposta: "Un dono per San Zeno. Il clero lo prenderà, e io farò finta di non sapere chi l'ha portato a casa.", va: 'milone', alleato: ['clero', 0.25] } },
            { id: 'nulla', testo: 'La Chiesa la lascio a voi, padre.', effetto: 'Il clero non vi aiuta.', si: { risposta: "A me. Grazie, signore: è proprio quello che ha detto re Ugo.", va: 'milone' } },
          ],
        },
        {
          id: 'milone', tipo: 'dialogo', chi: 'milone',
          testo: "Signore, io sono il conte di Verona per grazia di re Ugo. Ma la grazia dei re dura poco, e io ho figli.\nSe Arnolfo vince, che cosa resta a Milone?",
          battute: [
            { id: 'contea', testo: 'La contea, a voi e ai vostri figli.', effetto: 'Non costa scudi. Milone è con voi, ma si ricorderà di averla avuta da voi.', si: { risposta: "Ai miei figli. Allora Milone sta con voi, signore. Fino a quando conviene a tutti e due.", va: 'arnolfo', alleato: ['milone', 0.3], segno: 'contea' } },
            { id: 'oro', testo: 'Una borsa piena, subito.', effetto: 'Costa un quarto della borsa. Milone è con voi.', costo: { borsa: 0.25 }, si: { risposta: "Subito è la parola che preferisco. I miei vassalli sono con voi.", va: 'arnolfo', alleato: ['milone', 0.3] } },
            { id: 'minaccia', testo: 'Resta quello che Arnolfo vorrà lasciarvi.', effetto: 'Quattro volte su dieci Milone si spaventa e sta con voi. Altrimenti vi denuncia a Pavia.', sorte: 0.4, si: { risposta: "Quello che vorrà lasciarmi... Bene, allora gli conviene volermi bene. Sto con voi.", va: 'arnolfo', alleato: ['milone', 0.3] }, no: { risposta: "Mi minacciate in casa mia? Re Ugo saprà chi va a Ratisbona, signore.", va: 'arnolfo', favore: { impero: -10 } } },
          ],
        },
        {
          id: 'arnolfo', tipo: 'dialogo', chi: 'arnolfo',
          testo: "Signore di Verona, avete passato il Brennero d'inverno per vedermi: o siete coraggioso o siete disperato.\nI miei cavalieri vogliono l'Italia da quando c'era mio nonno. Ma i cavalieri costano, e l'Italia è lontana. Perché dovrei scendere?",
          battute: [
            { id: 'corona', testo: "La corona d'Italia sarà di vostro figlio Eberardo.", effetto: "Non costa scudi. Arnolfo scende con molti cavalieri, ma la promessa peserà.", si: { risposta: "Eberardo re d'Italia! Mia moglie mi parlerà d'altro, finalmente. I miei cavalieri scendono con voi.", va: 'pronti', alleato: ['bavaresi', 0.4], segno: 'eberardo', favore: { baviera: 10 } } },
            { id: 'doni', testo: "L'argento per i vostri cavalieri.", effetto: 'Costano tre decimi della borsa. Arnolfo scende.', costo: { borsa: 0.3 }, si: { risposta: "Argento italiano per cavalieri bavaresi. È un commercio antico, e mi piace. Scendiamo.", va: 'pronti', alleato: ['bavaresi', 0.35] } },
            { id: 'parola', testo: 'Avete la mia parola, duca.', effetto: "Col favore della Baviera almeno 50: Arnolfo si fida e scende.", se: { favore: ['baviera', 50] }, si: { risposta: "La vostra parola. Dicono che la manteniate. I miei cavalieri scendono con voi.", va: 'pronti', alleato: ['bavaresi', 0.35] } },
            { id: 'rifiuta', testo: "Scendete per l'onore, duca.", effetto: 'Arnolfo non vi aiuta.', si: { risposta: "L'onore! Lo dite a un bavarese d'inverno. Tornate a Verona, signore, e salutatemi re Ugo.", va: 'pronti' } },
          ],
        },
        { id: 'pronti', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "Abbiamo gli amici, signore. A primavera i cavalieri passano le Alpi. E re Ugo, dicono, ha già chiamato i suoi Borgognoni." },
      ],
    },
    {
      titolo: "Atto secondo: la battaglia dell'Adige",
      luogo: "Sull'Adige, davanti a Verona",
      arte: 'impresa-verona-2',
      inizio: 'consiglio',
      tranello: { chi: 'ardengo', testo: "Signore, il piano era buono, ma un barcaiolo dell'Adige l'ha venduto ai Borgognoni per una botte di vino. Ugo ci ha aspettati proprio dove volevamo sorprenderlo, e Arnolfo è tornato oltre le Alpi." },
      nodi: [
        {
          id: 'consiglio', tipo: 'dialogo', chi: 'ardengo',
          testo: "Signore, re Ugo scende da Pavia con i suoi Borgognoni, e Arnolfo è appena arrivato con i suoi. Ci troveremo sull'Adige, fra due giorni.\nCome lo aspettiamo?",
          battute: [
            { id: 'ponte', testo: 'Tagliamo il ponte, che passino a guado.', effetto: "Costa un decimo della borsa. I Borgognoni arrivano bagnati e meno numerosi.", costo: { borsa: 0.1 }, si: { risposta: "Il ponte è giù. Ugo dovrà passare a guado, e un Borgognone bagnato vale mezzo Borgognone.", va: 'adige', nemici: 0.85 } },
            { id: 'imboscata', testo: 'I Bavaresi nei boschi, a prenderli di fianco.', effetto: "Coi Bavaresi: sei volte su dieci l'imboscata riesce. Altrimenti Ugo la scopre.", se: { alleato: 'bavaresi' }, sorte: 0.6, si: { risposta: "I cavalieri di Arnolfo sono usciti dal bosco proprio sul fianco di Ugo. Mezzo esercito è scappato prima di capire.", va: 'adige', nemici: 0.75 }, no: { risposta: "Ugo ha mandato esploratori nel bosco. L'imboscata è scoperta, e i Bavaresi devono combattere allo scoperto.", va: 'adige', nemici: 1.1 } },
            { id: 'avanti', testo: 'Andiamogli incontro.', effetto: 'Si combatte in campo aperto, subito.', si: { risposta: "Incontro, allora. I Bavaresi cantano: non capisco una parola, ma suona bene.", va: 'adige' } },
          ],
        },
        { id: 'adige', tipo: 'battaglia', chi: 'ardengo', titolo: "La battaglia dell'Adige", testo: "I Borgognoni di re Ugo vengono avanti lungo il fiume. Combattete in campo aperto: i vostri alleati sono con voi.", fazione: 'franchi', nemici: 1.05, mura: 0, vinta: 'vittoria', persa: 'rotta' },
        { id: 'vittoria', tipo: 'fine', chi: 'ardengo', riuscito: true, testo: "Re Ugo si è ritirato su Pavia, signore! Ma non è finita: un re battuto non è un re deposto. Vorrà giudicarci." },
        { id: 'rotta', tipo: 'fine', chi: 'anselmo', riuscito: false, testo: "Ugo ci ha battuti sull'Adige, signore. Arnolfo è tornato oltre le Alpi a leccarsi le ferite. Si riprova l'anno prossimo, se ci richiama." },
      ],
    },
    {
      titolo: 'Atto terzo: il giudizio di Pavia',
      luogo: 'Pavia',
      arte: 'impresa-verona-3',
      inizio: 'milone',
      tranello: { chi: 'anselmo', testo: "Signore, davanti al tribunale quella frase è stata la corda per impiccarvi. Il conte palatino l'ha fatta scrivere negli atti, re Ugo ha sorriso, e il giudizio è rinviato. Torniamo a Verona senza corona." },
      nodi: [
        {
          id: 'milone', tipo: 'dialogo', chi: 'milone',
          testo: "Signore, re Ugo mi ha scritto. Mi offre di restare conte, se a Pavia dico che è stato tutto un vostro piano.\nVi dico la verità perché sono un uomo onesto. O perché voglio sapere quanto vale la mia onestà.",
          battute: [
            { id: 'contea', testo: 'La contea ve l\'ho già promessa io, Milone.', effetto: "Con la promessa della contea: sette volte su dieci Milone resta. Altrimenti passa al re.", se: { segno: 'contea', alleato: 'milone' }, sorte: 0.7, si: { risposta: "È vero, me l'avete promessa prima voi. Milone non cambia padrone due volte nello stesso anno.", va: 'giudice' }, no: { risposta: "Voi me l'avete promessa, il re me la dà. Perdonatemi, signore.", va: 'giudice', perde: 'milone' } },
            { id: 'paga', testo: 'La vostra onestà vale un quinto della mia borsa.', effetto: 'Costa un quinto della borsa. Milone resta.', costo: { borsa: 0.2 }, si: { risposta: "Un quinto! Non sapevo di essere così onesto. Resto con voi.", va: 'giudice' } },
            { id: 'lascia', testo: 'Andate dal re, se volete.', effetto: 'Non costa nulla. Milone passa al re.', si: { risposta: "Allora ci vediamo a Pavia, signore. Io dalla parte del re.", va: 'giudice', perde: 'milone' } },
          ],
        },
        {
          id: 'giudice', tipo: 'dialogo', chi: 'giudice',
          testo: "Il signore di Verona davanti al tribunale del re. L'accusa è chiara: avete chiamato in Italia un duca straniero e avete combattuto il vostro re.\nChe cosa dite a vostra difesa?",
          battute: [
            { id: 'arnolfo', testo: "Arnolfo aspetta oltre le Alpi una mia lettera.", effetto: "Coi Bavaresi: il re non vuole un'altra guerra, e tratta.", se: { alleato: 'bavaresi' }, si: { risposta: "Una lettera, e i Bavaresi tornano. Il re... il re preferisce parlarvi di persona.", va: 'ugo' } },
            { id: 'milone', testo: 'Il conte Milone testimonia per me.', effetto: "Con Milone: sei volte su dieci il tribunale vi crede. Altrimenti vi condanna.", se: { alleato: 'milone' }, sorte: 0.6, si: { risposta: "Il conte di Verona giura che avete difeso la città dai saccheggi. Il tribunale si ritira, e il re vi riceve.", va: 'ugo' }, no: { risposta: "Il conte di Verona giura, ma guarda il re mentre giura. Il tribunale non gli crede, e voi andate nella torre.", va: 'prigione' } },
            { id: 'multa', testo: 'Pago la multa che il re vorrà.', effetto: 'Costano tre decimi della borsa. Il re vi riceve.', costo: { borsa: 0.3 }, si: { risposta: "Il tesoro del re apprezza il vostro pentimento. Il re vi riceve.", va: 'ugo' } },
            { id: 'raterio', testo: 'È stato il vescovo a chiamare i Bavaresi.', effetto: "Non costa scudi. Raterio va nella torre al posto vostro, e il clero non ve lo perdona.", si: { risposta: "Il vescovo, eh? Raterio andrà nella torre. Il re vi riceve, ma a Verona i preti non vi saluteranno più.", va: 'ugo', perde: 'clero', favore: { baviera: -10 } } },
            { id: 'arringa', testo: 'Ho combattuto per il regno, non contro il re.', effetto: "Non costa nulla. Tre volte e mezza su dieci il tribunale vi crede. Altrimenti la torre.", sorte: 0.35, si: { risposta: "Il tribunale ascolta in silenzio. Poi il conte palatino si alza e dice: il re lo riceva.", va: 'ugo' }, no: { risposta: "Belle parole. Le ripeterete alle mura della torre, signore.", va: 'prigione' } },
          ],
        },
        {
          id: 'prigione', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, vi hanno chiuso nella torre di Pavia, nella stessa cella dove stava Raterio. Il re chiede un riscatto.\nOppure c'è un guardiano che ama il vino di Valpolicella.",
          battute: [
            { id: 'riscatto', testo: 'Pagate il riscatto.', effetto: "Costa un quinto della borsa. Tornate a Verona, ma l'atto è fallito.", costo: { borsa: 0.2 }, si: { risposta: "Il riscatto è pagato. Tornate a casa, signore, ma il re ha vinto quest'anno.", va: 'liberato' } },
            { id: 'fuga', testo: 'Portate il vino al guardiano.', effetto: "Non costa scudi. Metà delle volte fuggite, altrimenti restate un inverno nella torre. L'atto fallisce in ogni caso.", sorte: 0.5, si: { risposta: "Il guardiano dorme, la corda è lunga abbastanza. All'alba siete sul Ticino.", va: 'liberato' }, no: { risposta: "Il guardiano ha bevuto il vino e chiamato i soldati. Un inverno nella torre, signore, poi vi rimandano a casa.", va: 'liberato' } },
          ],
        },
        {
          id: 'ugo', tipo: 'dialogo', chi: 'ugo',
          testo: "Signore di Verona. Mi avete battuto sull'Adige, e ora venite a Pavia a guardarmi in faccia.\nSono vecchio, e i Borgognoni costano. Ditemi perché non dovrei ricominciare la guerra, invece di darvi quello che volete.",
          battute: [
            { id: 'baviera', testo: 'Perché la Baviera è con me, maestà.', effetto: "Col favore della Baviera almeno 50: Ugo cede.", se: { favore: ['baviera', 50] }, si: { risposta: "La Baviera, sempre la Baviera. Va bene: tenetevi Verona, e anche la corona che cercate. Io torno in Provenza.", va: 'trionfo' } },
            { id: 'eberardo', testo: "Eberardo di Baviera rinuncia alla corona, se cedete a me.", effetto: "Con la promessa a Eberardo: metà delle volte Ugo accetta. Altrimenti tutto salta, e Arnolfo si offende.", se: { segno: 'eberardo' }, sorte: 0.5, si: { risposta: "Meglio un re italiano che un bavarese. Accetto, signore: la corona è vostra.", va: 'trionfo', favore: { baviera: -10 } }, no: { risposta: "Rinuncia? Arnolfo mi ha scritto ieri che la vuole ancora. Non vi credo, signore.", va: 'rinvio', favore: { baviera: -10 } } },
            { id: 'doni', testo: 'Un tesoro per i vostri Borgognoni, perché tornino a casa.', effetto: 'Costano tre decimi della borsa. Ugo cede.', costo: { borsa: 0.3 }, si: { risposta: "Un tesoro per tornare a casa. I miei Borgognoni non chiedono di meglio. Il regno è vostro.", va: 'trionfo' } },
            { id: 'pace', testo: 'Perché la guerra l\'avete già persa una volta.', effetto: "Non costa nulla. Quattro volte su dieci Ugo cede. Altrimenti rimanda.", sorte: 0.4, si: { risposta: "Una volta. È vero. E alla mia età una volta basta. Il regno è vostro, signore.", va: 'trionfo' }, no: { risposta: "Una volta, sì. Ma non due. Tornate a Verona, signore: ne riparleremo l'anno prossimo.", va: 'rinvio' } },
          ],
        },
        { id: 'trionfo', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "Re Ugo ha ceduto, signore! A Verona suonano tutte le campane, e Raterio ha detto messa senza litigare con nessuno. La corona d'Italia vi aspetta." },
        { id: 'liberato', tipo: 'fine', chi: 'anselmo', riuscito: false, testo: "Siete di nuovo a Verona, signore, ma re Ugo ha vinto il giudizio. Si riprova l'anno prossimo." },
        { id: 'rinvio', tipo: 'fine', chi: 'anselmo', riuscito: false, testo: "Re Ugo non ha ceduto, signore. Torniamo a Verona senza corona. Si riprova l'anno prossimo." },
      ],
    },
  ],
};
