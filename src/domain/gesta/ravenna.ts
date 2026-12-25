/**
 * La grande impresa di Ravenna: la Corte Imperiale. L'imperatore tiene concilio a Ravenna (come Lamberto con papa Giovanni IX
 * nell'898): il signore prepara la corte e si trova chi parli per lui, difende la sua causa dalle accuse e, dopo la scorta
 * dell'imperatore lungo il Po, riceve il suo giudizio.
 *
 * Tre atti, uno all'anno: la corte (servono almeno due sostenitori: i giudici, l'abbazia di Classe, i Veneziani), il concilio
 * (le accuse dell'arcivescovo e del conte di Comacchio; il favore dell'imperatore decide), la scorta e il giudizio (battaglia
 * sugli argini contro gli Ungari, poi l'imperatore giudica, e le promesse degli atti prima contano). La proposta voleva le
 * accuse portate dai signori rivali: qui le portano due potenti della città, così l'impresa non tocca gli altri.
 *
 * Solo dati (src/domain/gesta/copione.ts).
 */
import type { Copione } from './copione';

export const RAVENNA: Copione = {
  id: 'ravenna',
  titolo: 'La Corte Imperiale',
  sottotitolo: "La corte per l'imperatore, il concilio e le accuse, la scorta sul Po e il giudizio.",
  potenze: { impero: 40, papato: 40 },
  personaggi: {
    anselmo: { nome: 'Frate Anselmo', ruolo: 'siniscalco del feudo', arte: '' },
    ardengo: { nome: 'Ser Ardengo', ruolo: "capitano d'armi", arte: '' },
    ciambellano: { nome: 'Il ciambellano', ruolo: "maestro della casa dell'imperatore", arte: 'console' },
    giudice: { nome: 'Martino', ruolo: 'primo dei giudici di Ravenna', arte: 'titolo-conte' },
    abate: { nome: "L'abate di Classe", ruolo: "abate di Sant'Apollinare in Classe", arte: 'decime-abate' },
    pietro: { nome: 'Pietro Candiano', ruolo: 'mercante di Venezia', arte: 'fiera-spedizioni' },
    arcivescovo: { nome: "L'arcivescovo", ruolo: 'arcivescovo di Ravenna', arte: 'cattedrale' },
    comacchio: { nome: 'Il conte di Comacchio', ruolo: 'signore delle saline', arte: 'contrabbando' },
    imperatore: { nome: "L'imperatore", ruolo: "imperatore d'Occidente", arte: 'visita-re' },
  },
  atti: [
    {
      titolo: 'Atto primo: la corte',
      luogo: 'Ravenna',
      arte: 'impresa-ravenna-1',
      inizio: 'apertura',
      tranello: { chi: 'anselmo', testo: "Signore, il ciambellano dell'imperatore annota tutto, e quel che avete detto è finito nel suo registro col segno sbagliato. Il registro l'ha letto l'arcivescovo, che ha subito scritto all'imperatore: la corte si fermerà a Pavia, non a Ravenna." },
      alleati: [2, "L'imperatore arriva, signore, e al concilio nessuno parlerà per noi. Così non ci si presenta: la corte si rifà l'anno prossimo, con più amici."],
      nodi: [
        {
          id: 'apertura', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, l'imperatore terrà il concilio a Ravenna, col Papa e tutti i vescovi del regno. Da secoli non si vede tanta gente importante sotto i nostri mosaici.\nSe la corte è degna e la città parla per voi, l'imperatore vi guarderà come si guardava l'esarca. Ma servono un palazzo pronto e almeno due voci amiche.",
          battute: [
            { id: 'corte', testo: "Prepariamo il palazzo per l'imperatore.", effetto: 'Comincia la corte: servono almeno due sostenitori.', si: { risposta: "Ho già fatto spolverare i mosaici. I santi sembrano più contenti.", va: 'palazzo' } },
          ],
        },
        {
          id: 'palazzo', tipo: 'dialogo', chi: 'ciambellano',
          testo: "L'imperatore porta con sé trecento persone, quaranta cavalli e un cuoco che non sopporta il pesce.\nChe cosa offre Ravenna alla sua corte?",
          battute: [
            { id: 'banchetto', testo: 'Un banchetto ogni sera, e le stanze di Teodorico.', effetto: "Costa un quarto della borsa. L'imperatore se ne ricorderà.", costo: { borsa: 0.25 }, si: { risposta: "Le stanze di Teodorico! Il cuoco piange di gioia, e l'imperatore anche.", va: 'giudice', favore: { impero: 15 } } },
            { id: 'grano', testo: 'Il grano per tutta la corte, fino alla partenza.', effetto: 'Costano milleduecento misure di grano.', costo: { grano: 1200 }, si: { risposta: "Trecento bocche sfamate. Non è poesia, ma la poesia non si mangia.", va: 'giudice', favore: { impero: 10 } } },
            { id: 'bellezza', testo: 'Ravenna è antica: le basta la sua bellezza.', effetto: "Non costa nulla. Metà delle volte la corte si offende.", sorte: 0.5, si: { risposta: "L'imperatore è rimasto un'ora davanti ai mosaici di San Vitale. Ha detto che si mangia anche con gli occhi.", va: 'giudice', favore: { impero: 5 } }, no: { risposta: "Il cuoco ha trovato solo pesce. L'imperatore ha cenato a pane e rancore.", va: 'giudice', favore: { impero: -10 } } },
          ],
        },
        {
          id: 'giudice', tipo: 'dialogo', chi: 'giudice',
          testo: "Signore, al concilio i giudici di Ravenna siedono vicino all'imperatore. Se noi diciamo che governate secondo la legge, lui ci crede.\nMa i giudici, signore, hanno i loro privilegi. Vecchi privilegi, che nessuno ci conferma da anni.",
          battute: [
            { id: 'privilegi', testo: 'Vi confermo i privilegi della città.', effetto: "Non costa scudi. I giudici e le milizie della città sono con voi, ma l'arcivescovo se ne ricorderà.", si: { risposta: "Confermati! Allora la legge siete voi, signore. E le milizie della città marciano dove dite.", va: 'abate', alleato: ['milizie', 0.3], segno: 'privilegi' } },
            { id: 'dono', testo: 'Una toga nuova per ogni giudice.', effetto: 'Costa un sesto della borsa. I giudici sono con voi.', costo: { borsa: 0.15 }, si: { risposta: "Toghe di seta! La giustizia, signore, deve anche farsi guardare.", va: 'abate', alleato: ['milizie', 0.3] } },
            { id: 'ordine', testo: 'I giudici parleranno per me. È un ordine.', effetto: 'Quattro volte su dieci obbediscono. Altrimenti restano zitti.', sorte: 0.4, si: { risposta: "Un ordine è un ordine. I giudici parleranno, e le milizie verranno. A malincuore, ma verranno.", va: 'abate', alleato: ['milizie', 0.3] }, no: { risposta: "I giudici hanno ascoltato con grande rispetto, e poi si sono ricordati di un impegno a Faenza.", va: 'abate' } },
          ],
        },
        {
          id: 'abate', tipo: 'dialogo', chi: 'abate',
          testo: "Pace a voi, signore. L'abbazia di Classe è più vecchia di questa città, e il Papa ci ascolta.\nVi aiuteremo volentieri, se vi ricordate delle saline di Cervia. Erano nostre, prima che il vostro bisnonno se le dimenticasse in tasca.",
          battute: [
            { id: 'cervia', testo: "Le saline di Cervia tornano all'abbazia.", effetto: "Non costa scudi. L'abbazia e il Papa sono con voi.", si: { risposta: "Dio vi benedica, signore, e benedica anche il sale. I vassalli dell'abbazia sono vostri.", va: 'pietro', alleato: ['classe', 0.2], favore: { papato: 10 }, segno: 'cervia' } },
            { id: 'reliquiario', testo: "Un reliquiario d'oro per Sant'Apollinare.", effetto: "Costa un quinto della borsa. L'abbazia è con voi.", costo: { borsa: 0.2 }, si: { risposta: "D'oro! Il santo lo apprezzerà, e il Papa ancora di più.", va: 'pietro', alleato: ['classe', 0.2], favore: { papato: 5 } } },
            { id: 'preghiere', testo: 'Pregate per me, padre: è già molto.', effetto: "L'abbazia prega, ma non viene al concilio.", si: { risposta: "Pregheremo, signore. Pregheremo molto. Per le saline, soprattutto.", va: 'pietro' } },
          ],
        },
        {
          id: 'pietro', tipo: 'dialogo', chi: 'pietro',
          testo: "Signore, i Veneziani hanno barche su tutto il Po, e orecchie in tutte le corti. L'imperatore non si muove senza che noi lo sappiamo.\nCi servirebbe passare col sale per le vostre acque. Senza troppe domande.",
          battute: [
            { id: 'sale', testo: 'Il vostro sale passa per Ravenna. Senza domande.', effetto: 'Non costa scudi. I Veneziani sono con voi, ma il conte di Comacchio vi accuserà di contrabbando.', si: { risposta: "Senza domande! Siete il signore più ragionevole della costa. Le nostre barche sono vostre.", va: 'pronti', alleato: ['veneziani', 0.25], segno: 'sale' } },
            { id: 'dazi', testo: 'Vi abbasso i dazi del porto, per dieci anni.', effetto: 'Costa un quinto della borsa. I Veneziani sono con voi.', costo: { borsa: 0.2 }, si: { risposta: "Dieci anni! A Venezia è quasi l'eternità. Le nostre barche sono vostre.", va: 'pronti', alleato: ['veneziani', 0.25] } },
            { id: 'congedo', testo: 'Ravenna non è un porto di contrabbandieri.', effetto: 'I Veneziani non vi aiutano.', si: { risposta: "Ma certo, signore. Nessun porto lo è. Arrivederci.", va: 'pronti' } },
          ],
        },
        { id: 'pronti', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "Il palazzo è pronto e la città sa che cosa dire. L'anno prossimo, signore, il concilio." },
      ],
    },
    {
      titolo: 'Atto secondo: il concilio',
      luogo: 'Ravenna',
      arte: 'impresa-ravenna-2',
      inizio: 'apertura',
      tranello: { chi: 'anselmo', testo: "Signore, nel concilio quella parola è risuonata sotto la cupola come un tuono. L'arcivescovo l'ha ripetuta tre volte, sempre più forte, e i vescovi si sono fatti il segno della croce. L'imperatore si è alzato e ha rinviato tutto." },
      nodi: [
        {
          id: 'apertura', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, il concilio è aperto: l'imperatore, il legato del Papa, i vescovi, e i vostri nemici in prima fila.\nParleranno l'arcivescovo e il conte di Comacchio. Alla fine l'imperatore ascolterà voi: più favore avete, meno parole servono.",
          battute: [
            { id: 'entra', testo: 'Entriamo. A testa alta.', effetto: 'Cominciano le accuse.', si: { risposta: "A testa alta, signore. Ma non troppo: il soffitto di San Vitale è basso, sotto l'arco.", va: 'arcivescovo' } },
          ],
        },
        {
          id: 'arcivescovo', tipo: 'dialogo', chi: 'arcivescovo',
          testo: "Maestà, padri. Quest'uomo tiene le terre dell'esarcato, che gli imperatori d'Oriente lasciarono alla Chiesa di Ravenna. Le tiene, le tassa, e non ne rende conto.\nChiedo che le restituisca, o che sia dichiarato usurpatore davanti a tutti.",
          battute: [
            { id: 'carte', testo: 'Le carte del mio notaio dicono il contrario.', effetto: "Costa un quinto della borsa (il notaio). Sei volte su dieci le carte convincono. Altrimenti si scopre che sono false.", costo: { borsa: 0.2 }, sorte: 0.6, si: { risposta: "Le carte sono in ordine, sigilli compresi. L'arcivescovo diventa rosso come la sua veste.", va: 'comacchio', favore: { impero: 10 } }, no: { risposta: "Il legato ha guardato il sigillo controluce. Il sigillo è di cera nuova, e il notaio è scappato a Bologna.", va: 'comacchio', favore: { impero: -10 }, segno: 'false' } },
            { id: 'giudici', testo: 'Parlino i giudici di Ravenna.', effetto: 'Con le milizie della città: i giudici testimoniano per voi.', se: { alleato: 'milizie' }, si: { risposta: "Martino giura sui Vangeli che le terre sono del feudo da tre generazioni. Mezzo concilio annuisce.", va: 'comacchio', favore: { impero: 10 } } },
            { id: 'legato', testo: 'Chiedo al legato del Papa di parlare.', effetto: "Col favore del Papa almeno 50: il legato smentisce l'arcivescovo.", se: { favore: ['papato', 50] }, si: { risposta: "Il legato ricorda all'arcivescovo che le terre della Chiesa le giudica Roma, non Ravenna. L'arcivescovo si siede.", va: 'comacchio', favore: { impero: 10, papato: -5 } } },
            { id: 'mie', testo: 'Le terre sono del feudo, e basta.', effetto: "Non costa nulla. Quattro volte su dieci il concilio vi dà ragione. Altrimenti l'imperatore vi guarda storto.", sorte: 0.4, si: { risposta: "L'arcivescovo cerca una carta, non la trova, e si siede borbottando.", va: 'comacchio' }, no: { risposta: "«E basta» non è un argomento, signore, nemmeno a Ravenna. L'imperatore aggrotta la fronte.", va: 'comacchio', favore: { impero: -10 } } },
            { id: 'decime', testo: 'Renderò alla Chiesa le decime arretrate.', effetto: "Costa un sesto della borsa. L'arcivescovo ritira l'accusa.", costo: { borsa: 0.15 }, si: { risposta: "L'arcivescovo conta le decime con gli occhi, poi dice che forse si era sbagliato.", va: 'comacchio', favore: { papato: 10 }, segno: 'decime' } },
          ],
        },
        {
          id: 'comacchio', tipo: 'dialogo', chi: 'comacchio',
          testo: "Maestà, io non ho carte e non ho preti. Ho le saline, e so chi ci ruba.\nIl sale passa per Ravenna senza pagare il dazio dell'impero. Lo portano i Veneziani, e il signore di Ravenna guarda da un'altra parte.",
          battute: [
            { id: 'nega', testo: 'Menzogne di un rivale geloso.', effetto: 'Non costa nulla. Metà delle volte il concilio vi crede.', sorte: 0.5, si: { risposta: "Il conte non ha un solo testimone. L'imperatore sbadiglia.", va: 'imperatore', favore: { impero: 5 } }, no: { risposta: "Il conte ha un testimone, un barcaiolo con un occhio solo. Ma ci vede benissimo.", va: 'imperatore', favore: { impero: -10 } } },
            { id: 'registri', testo: 'Pietro mostri i registri del porto.', effetto: "Coi Veneziani: i registri sono in ordine. Almeno questi.", se: { alleato: 'veneziani' }, si: { risposta: "Pietro apre registri lunghi un braccio, pieni di numeri che nessuno capisce. Sembrano onestissimi.", va: 'imperatore', favore: { impero: 10 } } },
            { id: 'accordo', testo: 'Conte, parliamone in privato.', effetto: "Costa un quarto della borsa. Il conte ritira l'accusa.", costo: { borsa: 0.25 }, si: { risposta: "Dopo un'ora il conte torna e dice di essersi confuso con un altro porto. Ce ne sono tanti.", va: 'imperatore' } },
            { id: 'confessa', testo: "Sì, e il dazio lo pago all'impero da domani.", effetto: "Col patto coi Veneziani. Metà delle volte l'imperatore apprezza la franchezza.", se: { segno: 'sale' }, sorte: 0.5, si: { risposta: "L'imperatore ride: «Un ladro che paga il dazio è un mercante.» Il conte non ride.", va: 'imperatore', favore: { impero: 10 } }, no: { risposta: "L'imperatore non ride. Annota il dazio, e annota anche il vostro nome.", va: 'imperatore', favore: { impero: -15 } } },
          ],
        },
        {
          id: 'imperatore', tipo: 'dialogo', chi: 'imperatore',
          testo: "Abbiamo ascoltato l'arcivescovo, abbiamo ascoltato il conte. Il concilio aspetta.\nChe cosa dice in sua difesa il signore di Ravenna?",
          battute: [
            { id: 'fedele', testo: "Sono il servo più fedele dell'impero.", effetto: "Col favore dell'imperatore almeno 60: le accuse cadono.", se: { favore: ['impero', 60] }, si: { risposta: "Lo sappiamo. Le accuse sono respinte. E ora, a cena.", va: 'assolto' } },
            { id: 'clemenza', testo: "Mi rimetto alla clemenza dell'imperatore.", effetto: 'Costano tre decimi della borsa (una multa, e un dono). Le accuse cadono.', costo: { borsa: 0.3 }, si: { risposta: "La clemenza è una virtù imperiale. Anche la multa. Le accuse sono respinte.", va: 'assolto' } },
            { id: 'arringa', testo: 'Lasciatemi parlare, maestà.', effetto: "Una lunga arringa: tre volte su dieci convince. Altrimenti l'accusa resta.", sorte: 0.3, si: { risposta: "Avete parlato un'ora, citando Giustiniano, Teodorico e vostra nonna. Il concilio applaude, l'imperatore anche.", va: 'assolto', favore: { impero: 5 } }, no: { risposta: "Avete parlato un'ora. L'imperatore si è addormentato al minuto venti, e si è svegliato di cattivo umore.", va: 'condannato' } },
          ],
        },
        { id: 'assolto', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "Le accuse sono cadute, signore. L'imperatore riparte per Pavia l'anno prossimo, e vuole voi alla sua scorta. Poi, dice, vi giudicherà." },
        { id: 'condannato', tipo: 'fine', chi: 'anselmo', riuscito: false, testo: "L'imperatore non ha deciso, e ha rimandato tutto al prossimo concilio. L'arcivescovo sorride. Si ricomincia fra un anno." },
      ],
    },
    {
      titolo: 'Atto terzo: la scorta e il giudizio',
      luogo: 'Gli argini del Po',
      arte: 'impresa-ravenna-3',
      inizio: 'consiglio',
      tranello: { chi: 'anselmo', testo: "Signore, quel che avete detto l'ha sentito un barcaiolo del Po, che vende notizie a chi paga meglio. Stavolta pagavano meglio i vostri nemici a corte. L'imperatore è arrivato a Pavia, ma il giudizio è rinviato e voi siete guardato storto." },
      nodi: [
        {
          id: 'consiglio', tipo: 'dialogo', chi: 'ardengo',
          testo: "Signore, l'imperatore risale verso Pavia, e noi gli facciamo scorta. Ma nelle paludi hanno visto cavalieri ungari: hanno saputo chi passa, e vogliono il riscatto di un imperatore.\nCome lo portiamo a casa?",
          battute: [
            { id: 'barche', testo: 'Per fiume, sulle barche dei Veneziani.', effetto: "Coi Veneziani: gli Ungari a cavallo sul fiume valgono poco.", se: { alleato: 'veneziani' }, si: { risposta: "Le barche risalgono il Po, e gli Ungari galoppano sull'argine senza poterci arrivare. Solo all'approdo ci aspettano, e sono meno.", va: 'argine', nemici: 0.75 } },
            { id: 'esploratori', testo: 'Esploratori avanti, a ogni miglio.', effetto: 'Costa un quinto della borsa. Gli Ungari non ci sorprendono.', costo: { borsa: 0.2 }, si: { risposta: "Gli esploratori li hanno visti per primi. Gli Ungari, per una volta, sono sorpresi loro.", va: 'argine', nemici: 0.85 } },
            { id: 'notte', testo: 'Di notte, per gli argini.', effetto: "Metà delle volte si passa senza combattere. Altrimenti ci prendono nel buio.", sorte: 0.5, si: { risposta: "Una notte senza luna, l'imperatore avvolto in un mantello da mercante. All'alba eravamo oltre le paludi.", va: 'giudizio' }, no: { risposta: "Nel buio gli Ungari ci vedono meglio di noi. Ci sono addosso prima che si accendano le torce.", va: 'argine', nemici: 1.15 } },
            { id: 'avanti', testo: 'Avanti, per la strada maestra.', effetto: 'Se gli Ungari ci aspettano, si combatte.', si: { risposta: "La strada maestra, coi vessilli al vento. Che ci vedano pure: siamo la scorta dell'imperatore.", va: 'argine' } },
          ],
        },
        { id: 'argine', tipo: 'battaglia', chi: 'ardengo', titolo: "L'agguato sull'argine", testo: "I cavalieri ungari sbarrano la strada fra le paludi. Dietro di voi c'è l'imperatore: i vostri sostenitori combattono con voi.", fazione: 'ungari', nemici: 1, mura: 0, vinta: 'giudizio', persa: 'fuga' },
        {
          id: 'giudizio', tipo: 'dialogo', chi: 'imperatore',
          testo: "Signore di Ravenna, siamo arrivati a Pavia vivi, e lo dobbiamo a voi.\nAbbiamo promesso un giudizio. Che cosa chiedete all'impero?",
          battute: [
            { id: 'esarca', testo: "Il titolo che fu degli esarchi: la corona d'Italia passa da Ravenna.", effetto: 'Se al concilio le vostre carte non erano false.', se: { senza: 'false' }, si: { risposta: "Ravenna torna la prima città del regno, e il suo signore il primo dei grandi. Quando la corona d'Italia cercherà una testa, sapremo dove guardare.", va: 'trionfo', favore: { impero: 10 } } },
            { id: 'perdono', testo: 'Il perdono per le carte false, e il titolo.', effetto: 'Con le carte false: costano tre decimi della borsa, e il titolo è vostro.', se: { segno: 'false' }, costo: { borsa: 0.3 }, si: { risposta: "Un notaio infedele può capitare a tutti. Anche a noi, due volte. Il perdono, e il titolo.", va: 'trionfo' } },
            { id: 'legato', testo: 'Che il legato del Papa garantisca per me.', effetto: 'Con le decime rese alla Chiesa: il legato garantisce.', se: { segno: 'decime' }, si: { risposta: "Il legato garantisce, e se garantisce Roma garantiamo anche noi. Il titolo è vostro.", va: 'trionfo', favore: { papato: 5 } } },
            { id: 'gratitudine', testo: 'Vi chiedo solo di ricordarvi di Ravenna, maestà.', effetto: "Non costa nulla. Metà delle volte l'imperatore vi dà il titolo. Altrimenti lo rimanda.", sorte: 0.5, si: { risposta: "Ce ne ricorderemo, e lo scriviamo subito, perché la memoria degli imperatori è corta. Il titolo è vostro.", va: 'trionfo' }, no: { risposta: "Ce ne ricorderemo, signore. Ce ne ricorderemo al prossimo concilio.", va: 'rinvio' } },
            { id: 'cervia', testo: "L'abate di Classe garantisca per me.", effetto: "Con le saline di Cervia rese all'abbazia: l'abate garantisce.", se: { segno: 'cervia' }, si: { risposta: "L'abate scrive al Papa, il Papa scrive a noi. Che lettera! Il titolo è vostro.", va: 'trionfo' } },
          ],
        },
        { id: 'trionfo', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "Il diploma dell'imperatore, col sigillo d'oro! Ravenna è la prima città del regno, signore, e il regno vi aspetta." },
        { id: 'rinvio', tipo: 'fine', chi: 'anselmo', riuscito: false, testo: "L'imperatore è grato, ma la gratitudine non è un diploma. Si torna a Pavia fra un anno, con argomenti migliori." },
        { id: 'fuga', tipo: 'fine', chi: 'ardengo', riuscito: false, testo: "Gli Ungari ci hanno dispersi nelle paludi. L'imperatore è scappato verso Pavia, da solo, e del giudizio non parla più. Si riprova fra un anno." },
      ],
    },
  ],
};
