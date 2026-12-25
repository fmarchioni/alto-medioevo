/**
 * La grande impresa di Milano: l'Assemblea di Sant'Ambrogio. Come nel 945, i grandi del regno si radunano a Milano: re Ugo
 * offre di lasciare il trono, Berengario d'Ivrea torna dalla Germania, e l'arcivescovo presiede. Chi ha i voti dell'assemblea
 * ha la corona.
 *
 * Tre atti, uno all'anno: cercare i voti (servono almeno due grandi: i capitanei dell'arcivescovo, il conte di Bergamo,
 * Berengario), la rissa di Sant'Ambrogio (i Borgognoni di re Ugo assaltano la città per uccidere l'arcivescovo, come racconta
 * Liutprando: si difende Milano con gli alleati, oppure si porta via l'arcivescovo), l'assemblea (re Ugo, il patto con
 * Berengario, il voto). La proposta voleva i voti degli altri signori: qui sono i grandi del regno, così l'impresa non tocca gli
 * altri. Il lascito (la soglia del trono più bassa) è rimasto fuori: compiuta, vale la corona come le altre.
 *
 * Solo dati (src/domain/gesta/copione.ts).
 */
import type { Copione } from './copione';

export const MILANO: Copione = {
  id: 'milano',
  titolo: "L'Assemblea di Sant'Ambrogio",
  sottotitolo: "I voti dei grandi, la rissa di Sant'Ambrogio, l'assemblea che fa il re.",
  potenze: { impero: 35, papato: 45 },
  personaggi: {
    anselmo: { nome: 'Frate Anselmo', ruolo: 'siniscalco del feudo', arte: '' },
    ardengo: { nome: 'Ser Ardengo', ruolo: "capitano d'armi", arte: '' },
    arderico: { nome: 'Arderico', ruolo: 'arcivescovo di Milano', arte: 'cattedrale' },
    capitano: { nome: 'Ottone da Baggio', ruolo: "capitano dell'arcivescovo", arte: 'console' },
    giselberto: { nome: 'Giselberto', ruolo: 'conte di Bergamo', arte: 'casata' },
    berengario: { nome: "Berengario d'Ivrea", ruolo: "marchese d'Ivrea", arte: 'franchi' },
    ugo: { nome: 'Re Ugo', ruolo: "re d'Italia", arte: 'visita-re' },
  },
  atti: [
    {
      titolo: 'Atto primo: i voti',
      luogo: 'Milano',
      arte: 'impresa-milano-1',
      inizio: 'apertura',
      tranello: { chi: 'anselmo', testo: "Signore, a Milano le promesse si fanno in Sant'Ambrogio, e in Sant'Ambrogio c'è l'eco. Quel che avete detto l'hanno sentito tutti i grandi, e ognuno ha capito che agli altri davate di più. I voti si sono sciolti come neve a marzo." },
      alleati: [2, "All'assemblea, signore, voterebbe per noi soltanto la nostra ombra. I grandi si cercano di nuovo l'anno prossimo, con argomenti migliori."],
      nodi: [
        {
          id: 'apertura', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, re Ugo è stanco e malvisto, e Berengario d'Ivrea torna dalla Germania con un esercito. L'arcivescovo vuole radunare i grandi del regno qui, in Sant'Ambrogio.\nChi avrà i voti dell'assemblea avrà la corona. Servono almeno due grandi dalla nostra parte.",
          battute: [
            { id: 'voti', testo: 'Andiamo a cercare i voti.', effetto: 'Comincia la caccia ai voti: servono almeno due grandi.', si: { risposta: "Ho preparato una lista. È corta, ma ogni nome costa caro.", va: 'capitano' } },
          ],
        },
        {
          id: 'capitano', tipo: 'dialogo', chi: 'capitano',
          testo: "I capitanei dell'arcivescovo tengono le terre della Chiesa milanese, e hanno spade e voti. Ma ogni volta che un capitano muore, l'arcivescovo si riprende il beneficio, e i figli restano a mani vuote.\nChe cosa promettete ai capitanei?",
          battute: [
            { id: 'feudi', testo: 'I vostri benefici passeranno ai figli.', effetto: "Non costa scudi. I capitanei sono con voi, ma l'arcivescovo non gradisce.", si: { risposta: "Ai figli! Signore, questa la ricorderanno anche i nipoti. I capitanei sono vostri.", va: 'giselberto', alleato: ['capitanei', 0.3], favore: { papato: -10 }, segno: 'feudi' } },
            { id: 'dono', testo: 'Un cavallo da guerra per ogni capitano.', effetto: 'Costa un quinto della borsa. I capitanei sono con voi.', costo: { borsa: 0.2 }, si: { risposta: "Un cavallo a testa! I capitanei voteranno per voi, e ci andranno a cavallo.", va: 'giselberto', alleato: ['capitanei', 0.3] } },
            { id: 'nulla', testo: "Voterete come vi dirà l'arcivescovo.", effetto: 'I capitanei non vi aiutano.', si: { risposta: "Come dirà l'arcivescovo, certo. Ma l'arcivescovo, signore, non ha ancora detto niente.", va: 'giselberto' } },
          ],
        },
        {
          id: 'giselberto', tipo: 'dialogo', chi: 'giselberto',
          testo: "Signore, Bergamo vota per chi le conviene, come tutti. Ho una figlia da maritare e una torre che cade a pezzi.\nE poco amore per chi viene a chiedermi le cose senza portare niente.",
          battute: [
            { id: 'nozze', testo: 'Vostra figlia sposerà mio nipote.', effetto: 'Non costa scudi. Bergamo è con voi.', si: { risposta: "Un nipote del signore di Milano! Mia moglie ne sarà felice, e io pure. Bergamo è vostra.", va: 'berengario', alleato: ['bergamo', 0.25], segno: 'nozze' } },
            { id: 'torre', testo: 'Pagherò la vostra torre nuova.', effetto: 'Costa un quarto della borsa. Bergamo è con voi.', costo: { borsa: 0.25 }, si: { risposta: "Una torre nuova! La chiamerò col vostro nome. Bergamo è vostra.", va: 'berengario', alleato: ['bergamo', 0.25] } },
            { id: 'sfida', testo: 'Bergamo è vicina a Milano, conte. Molto vicina.', effetto: 'Quattro volte su dieci il conte capisce. Altrimenti si offende.', sorte: 0.4, si: { risposta: "Vicina, sì. L'ho sempre pensato anch'io. Bergamo voterà con Milano.", va: 'berengario', alleato: ['bergamo', 0.25] }, no: { risposta: "Vicina, dite? Allora sentirete bene quando Bergamo voterà contro di voi.", va: 'berengario', favore: { impero: -5 } } },
          ],
        },
        {
          id: 'berengario', tipo: 'dialogo', chi: 'berengario',
          testo: "Il signore di Milano! Torno dalla Germania con mille cavalieri e nessuna voglia di aspettare.\nUgo è finito. La domanda è chi prende il suo posto. Io non ho fretta di sedermi sul trono, signore: mi basta stare accanto a chi ci si siede.",
          battute: [
            { id: 'patto', testo: 'Allora governeremo insieme, marchese.', effetto: "Non costa scudi. Berengario e i suoi cavalieri sono con voi, ma all'assemblea vorrà la sua parte.", si: { risposta: "Insieme! Voi la corona, io il consiglio. E il consiglio, signore, conta più della corona.", va: 'pronti', alleato: ['berengario', 0.35], segno: 'patto' } },
            { id: 'oro', testo: "Mille cavalieri mangiano molto. Vi pago il viaggio.", effetto: 'Costano tre decimi della borsa. Berengario è con voi, senza patti.', costo: { borsa: 0.3 }, si: { risposta: "Il viaggio pagato! Siete un uomo pratico. I miei cavalieri sono con voi, per ora.", va: 'pronti', alleato: ['berengario', 0.35] } },
            { id: 'arcivescovo', testo: "L'arcivescovo garantisce per me.", effetto: "Col favore della Chiesa almeno 50: Berengario si fida, senza patti.", se: { favore: ['papato', 50] }, si: { risposta: "Se garantisce Arderico, garantisce Sant'Ambrogio. I miei cavalieri sono con voi.", va: 'pronti', alleato: ['berengario', 0.3] } },
            { id: 'rifiuta', testo: "Milano non ha bisogno di tutori, marchese.", effetto: 'Berengario non vi aiuta.', si: { risposta: "Nessun tutore. Bene. Vedremo chi vi tiene la mano quando cadrete.", va: 'pronti' } },
          ],
        },
        { id: 'pronti', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "I voti ci sono, signore. L'arcivescovo convoca l'assemblea per l'anno prossimo. E re Ugo, dicono, non dorme più." },
      ],
    },
    {
      titolo: "Atto secondo: la rissa di Sant'Ambrogio",
      luogo: 'Milano',
      arte: 'impresa-milano-2',
      inizio: 'consiglio',
      tranello: { chi: 'ardengo', testo: "Signore, il vostro ordine è arrivato ai Borgognoni prima che ai nostri: un sagrestano l'ha venduto per un fiasco. Ci hanno presi alle spalle sul sagrato, e nella rissa i grandi del regno sono scappati, l'arcivescovo per primo." },
      nodi: [
        {
          id: 'consiglio', tipo: 'dialogo', chi: 'arderico',
          testo: "Signore, re Ugo ha capito come finirà l'assemblea, e ha deciso che non ci sarà. I suoi Borgognoni sono alle porte: vogliono una rissa, e nella rissa la mia testa.\nSe muoio io, l'assemblea non si fa. Che cosa facciamo?",
          battute: [
            { id: 'porte', testo: 'Chiudiamo le porte e armiamo la basilica.', effetto: 'Costa un quinto della borsa. I Borgognoni trovano la città pronta.', costo: { borsa: 0.2 }, si: { risposta: "Porte sprangate, balestre sui campanili. Anche i canonici hanno preso un bastone.", va: 'rissa', nemici: 0.8 } },
            { id: 'cavalieri', testo: 'Che entrino i cavalieri di Berengario.', effetto: 'Con Berengario: altri cavalieri dentro le mura.', se: { alleato: 'berengario' }, si: { risposta: "I cavalieri di Berengario entrano da Porta Comasina. Ugo lo saprà entro sera, e non gli piacerà.", va: 'rissa', alleato: ['berengario', 0.5] } },
            { id: 'fuga', testo: "Portiamo via l'arcivescovo, per le vie dietro il coro.", effetto: "Metà delle volte si scappa senza combattere. Altrimenti i Borgognoni vi prendono nei vicoli.", sorte: 0.5, si: { risposta: "Arderico vestito da frate, una mula, e la porta della Vetra. All'alba eravamo a Monza, e i Borgognoni cercavano ancora in sagrestia.", va: 'salvo' }, no: { risposta: "Nei vicoli dietro il coro c'erano già i Borgognoni. Ora si combatte, e nel posto peggiore.", va: 'rissa', nemici: 1.2 } },
            { id: 'difendi', testo: 'Li aspettiamo sulle mura.', effetto: 'Si difende la città, subito.', si: { risposta: "Sulle mura, allora. Sant'Ambrogio ha già cacciato un imperatore dalla sua chiesa: un re di Provenza non ci fa paura.", va: 'rissa' } },
          ],
        },
        { id: 'rissa', tipo: 'battaglia', chi: 'ardengo', titolo: "La rissa di Sant'Ambrogio", testo: "I Borgognoni di re Ugo assaltano Milano per uccidere l'arcivescovo. Difendete la città: i vostri alleati sono con voi.", fazione: 'franchi', nemici: 1.4, mura: 1, difesa: true, vinta: 'salvo', persa: 'strage' },
        { id: 'salvo', tipo: 'fine', chi: 'arderico', riuscito: true, testo: "Sono vivo, signore, e lo devo a voi. Sant'Ambrogio se ne ricorderà, e anche l'assemblea. L'anno prossimo si vota." },
        { id: 'strage', tipo: 'fine', chi: 'anselmo', riuscito: false, testo: "L'arcivescovo si è salvato per un pelo, ma molti grandi sono morti nella rissa, e gli altri sono scappati. Per quest'anno niente assemblea, signore." },
      ],
    },
    {
      titolo: "Atto terzo: l'assemblea",
      luogo: "Sant'Ambrogio",
      arte: 'impresa-milano-3',
      inizio: 'ugo',
      tranello: { chi: 'anselmo', testo: "Signore, davanti all'altare quella frase è suonata come un'offesa al santo e ai grandi insieme. Un mormorio, poi un altro, poi Berengario che ride. L'arcivescovo ha sciolto l'assemblea prima del voto." },
      nodi: [
        {
          id: 'ugo', tipo: 'dialogo', chi: 'ugo',
          testo: "Signore di Milano. Sono vecchio, e i miei Borgognoni sono tornati a casa con meno teste di quante ne avevano.\nLascerò il trono. Ma c'è mio figlio Lotario, che è giovane e ha già la corona in testa. Che cosa ne fate, di lui?",
          battute: [
            { id: 'provenza', testo: 'Un tesoro per il vostro ritiro in Provenza, maestà.', effetto: "Costano tre decimi della borsa. Ugo se ne va contento.", costo: { borsa: 0.3 }, si: { risposta: "La Provenza è bella in primavera, e con un tesoro anche d'inverno. Vi lascio il regno, signore. Trattatelo meglio di me.", va: 'berengario', favore: { impero: 10 } } },
            { id: 'lotario', testo: 'Lotario resterà re di nome.', effetto: "Non costa nulla. Ugo accetta, e all'assemblea Lotario sarà dalla vostra parte.", si: { risposta: "Di nome. Meglio che niente, e i nomi a volte durano più degli uomini. Lotario voterà con voi.", va: 'berengario', segno: 'lotario' } },
            { id: 'minaccia', testo: 'Berengario è alle porte, maestà.', effetto: "Con Berengario: sei volte su dieci Ugo se ne va senza chiedere niente. Altrimenti lo prende come un insulto.", se: { alleato: 'berengario' }, sorte: 0.6, si: { risposta: "Berengario... sì, lo so. Me ne vado, prima che entri. Il regno è vostro, se riuscite a tenerlo.", va: 'berengario', favore: { impero: 5 } }, no: { risposta: "Mi minacciate con un traditore? Me ne vado, ma lo racconterò a ogni corte d'Europa.", va: 'berengario', favore: { impero: -10 } } },
          ],
        },
        {
          id: 'berengario', tipo: 'dialogo', chi: 'berengario',
          testo: "Ugo se ne va. Bene. Ora, signore, prima che l'arcivescovo apra l'assemblea, parliamo di noi due.\nChi siede sul trono, e chi gli sta accanto?",
          battute: [
            { id: 'mantieni', testo: 'Il patto vale: governeremo insieme.', effetto: "Col patto: Berengario vota per voi, ma l'impero vi guarda come un re a metà.", se: { segno: 'patto' }, si: { risposta: "Insieme, come detto. Io avrò il consiglio, voi la corona e le seccature.", va: 'voto', favore: { impero: -5 } } },
            { id: 'tradisci', testo: 'Il trono è uno, marchese. E non è il vostro.', effetto: "Col patto: metà delle volte Berengario cede. Altrimenti se ne va coi suoi cavalieri.", se: { segno: 'patto' }, sorte: 0.5, si: { risposta: "Uno solo, eh? Avete del coraggio. Va bene: per ora mi basta la marca d'Ivrea.", va: 'voto' }, no: { risposta: "Allora votate senza di me, signore. E guardatevi le spalle.", va: 'voto', perde: 'berengario', favore: { impero: -10 } } },
            { id: 'grazie', testo: 'Avete la mia gratitudine, marchese.', effetto: 'Non costa nulla.', si: { risposta: "La gratitudine dei re. La metto insieme alle altre, signore: ne ho una cassa piena.", va: 'voto' } },
          ],
        },
        {
          id: 'voto', tipo: 'dialogo', chi: 'arderico',
          testo: "I grandi del regno sono riuniti davanti all'altare di Sant'Ambrogio. Ugo ha rinunciato, Lotario ascolta.\nChi chiede la corona d'Italia parli ora, e l'assemblea deciderà.",
          battute: [
            { id: 'acclamazione', testo: "Chiedo la corona, per Milano e per il regno.", effetto: "Coi capitanei e col favore della Chiesa almeno 50: l'assemblea vi acclama.", se: { favore: ['papato', 50], alleato: 'capitanei' }, si: { risposta: "I capitanei battono le spade sugli scudi, i vescovi alzano le mani. L'assemblea vi acclama re!", va: 'eletto' } },
            { id: 'doni', testo: 'Prima del voto, un dono per ogni grande.', effetto: "Costano tre decimi della borsa. L'assemblea vota per voi.", costo: { borsa: 0.3 }, si: { risposta: "Ogni grande ha trovato un dono sotto il suo scranno. L'assemblea vota compatta.", va: 'eletto' } },
            { id: 'lotario', testo: 'Lotario dica per chi vota.', effetto: "Con l'accordo su Lotario: sette volte su dieci il giovane re vi dà la corona.", se: { segno: 'lotario' }, sorte: 0.7, si: { risposta: "Lotario si alza, pallido, e dice il vostro nome. L'assemblea lo ripete come un'eco.", va: 'eletto' }, no: { risposta: "Lotario si alza, guarda Berengario, guarda voi, e si siede senza dire niente. L'assemblea si scioglie.", va: 'rinvio' } },
            { id: 'conta', testo: 'Che si contino i voti.', effetto: "Non costa nulla. Quattro volte e mezza su dieci vincete il voto.", sorte: 0.45, si: { risposta: "Si contano i voti due volte, poi una terza. Avete vinto per tre voti, signore. Uno era di un vescovo addormentato.", va: 'eletto' }, no: { risposta: "Si contano i voti due volte, poi una terza. Pari. L'arcivescovo rimanda tutto alla prossima Pasqua.", va: 'rinvio' } },
          ],
        },
        { id: 'eletto', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "L'assemblea vi ha acclamato in Sant'Ambrogio, signore! La corona di ferro aspetta solo la vostra testa." },
        { id: 'rinvio', tipo: 'fine', chi: 'anselmo', riuscito: false, testo: "L'assemblea si è sciolta senza un re. I grandi tornano a casa, e ognuno racconta una storia diversa. Si riprova fra un anno." },
      ],
    },
  ],
};
