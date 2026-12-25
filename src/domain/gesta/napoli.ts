/**
 * La grande impresa di Napoli: la Lega del Garigliano (915). Papa Giovanni X, lo stratego bizantino Niccolò Picingli e i
 * principi longobardi di Capua si uniscono contro il covo saraceno alla foce del Garigliano, e dopo tre mesi d'assedio lo
 * prendono. Tre atti, uno all'anno: radunare la lega, prendere la torre, spartire il bottino senza che la lega si sfasci.
 *
 * Solo dati (src/domain/gesta/copione.ts). Gli alleati portano una parte dell'esercito nemico in uomini: con tutti e tre
 * la torre si prende quasi sempre, da soli quasi mai.
 */
import type { Copione } from './copione';

export const NAPOLI: Copione = {
  id: 'napoli',
  titolo: 'La Lega del Garigliano',
  sottotitolo: 'Il Papa, Bisanzio e Capua contro il covo saraceno alla foce del Garigliano.',
  potenze: { papato: 40, bisanzio: 40 },
  personaggi: {
    anselmo: { nome: 'Frate Anselmo', ruolo: 'siniscalco del feudo', arte: '' },
    ardengo: { nome: 'Ser Ardengo', ruolo: "capitano d'armi", arte: '' },
    legato: { nome: 'Il legato di papa Giovanni', ruolo: 'vescovo, inviato di Roma', arte: 'legato' },
    stratego: { nome: 'Niccolò Picingli', ruolo: 'stratego di Bisanzio', arte: 'doni-bizantini' },
    landolfo: { nome: 'Landolfo', ruolo: 'principe di Capua', arte: 'doni-longobardi' },
    ipato: { nome: 'Giovanni', ruolo: 'ipato di Gaeta', arte: 'doni-saraceni' },
  },
  atti: [
    {
      titolo: 'Atto primo: la lega',
      luogo: 'Roma',
      arte: 'impresa-napoli-1',
      inizio: 'apertura',
      tranello: { chi: 'anselmo', testo: "Signore, c'è un guaio. Quel che avete detto è arrivato, parola per parola, alle orecchie degli altri alleati, e ognuno ha capito che agli altri promettevate di più. Il legato, lo stratego e Landolfo hanno fatto i bagagli lo stesso giorno. La lega è sciolta prima di nascere." },
      alleati: [2, "Un alleato solo non basta contro il Garigliano, signore: la lega non si fa. Si riprova fra un anno, con argomenti migliori."],
      nodi: [
        {
          id: 'apertura', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, da trent'anni i Saraceni hanno un nido alla foce del Garigliano. Escono, bruciano un monastero, tornano a casa, cenano.\nIl Papa vuole farla finita e cerca alleati. Una lega! Con Bisanzio, con Capua, con noi.\nDa soli non li stanate. Insieme... forse sì. Andiamo a Roma?",
          battute: [
            { id: 'roma', testo: 'Sellate i cavalli: si va dal Papa.', effetto: 'Comincia il giro delle alleanze: servono almeno due alleati.', si: { risposta: 'Porto il mantello buono. E una borraccia. E un altro mantello.', va: 'legato' } },
          ],
        },
        {
          id: 'legato', tipo: 'dialogo', chi: 'legato',
          testo: "Il Santo Padre benedice la vostra venuta. Benedice anche la lega, in linea di principio.\nIn linea di fatto, i soldati costano, e San Pietro non ha mai avuto il senso degli affari. Che cosa offre Napoli alla Chiesa?",
          battute: [
            { id: 'argento', testo: "Cento libbre d'argento per San Pietro.", effetto: 'Costa tre decimi della borsa. Il Papa manda i suoi.', costo: { borsa: 0.3 }, si: { risposta: "San Pietro ringrazia. Anche Giovanni, che è il Papa e ha molte spese. Le milizie di Roma marceranno con voi.", va: 'stratego', alleato: ['papato', 0.35], favore: { papato: 20 } } },
            { id: 'decime', testo: 'Le decime della Liburia, per dieci anni.', effetto: 'Non costa nulla oggi. Sei volte su dieci il legato si fida.', sorte: 0.6, si: { risposta: 'Dieci anni di decime! Il Santo Padre vede lontano, soprattutto quando c\'è da incassare. Roma è con voi.', va: 'stratego', alleato: ['papato', 0.35], favore: { papato: 10 }, segno: 'decime' }, no: { risposta: "Promesse, promesse. Le ultime decime della Liburia le stiamo ancora aspettando dal tempo di vostro nonno. Roma pregherà per voi. Solo pregherà.", va: 'stratego', favore: { papato: -15 } } },
            { id: 'preti', testo: 'Il Papa ha più preti che soldati: che cosa porta?', effetto: 'Nessun alleato, e il Papa se ne ricorda.', si: { risposta: 'Porta il Papa. In persona. Ma non a voi, a quanto pare. La benedizione resta valida, gli uomini no.', va: 'stratego', favore: { papato: -20 } } },
          ],
        },
        {
          id: 'stratego', tipo: 'dialogo', chi: 'stratego',
          testo: "L'imperatore di Costantinopoli guarda all'Italia con affetto. Con molto affetto, e da molto lontano.\nLe mie navi possono chiudere la foce del fiume, così i Saraceni non scappano per mare. Ma le navi non vanno col vento: vanno coi soldi.",
          battute: [
            { id: 'nolo', testo: 'Pago io il nolo della flotta.', effetto: 'Costa tre decimi e mezzo della borsa. Bisanzio chiude la foce.', costo: { borsa: 0.35 }, si: { risposta: 'Un signore che paga in anticipo! Lo scriverò all\'imperatore: non ci crederà. La flotta è vostra.', va: 'landolfo', alleato: ['bisanzio', 0.45], favore: { bisanzio: 10 } } },
            { id: 'omaggio', testo: "Riconosco l'imperatore come mio signore.", effetto: 'Non costa nulla oggi. Bisanzio se lo ricorderà alla spartizione.', si: { risposta: "Parole d'oro, e per una volta non tocca a me pagarle. La flotta è vostra, e voi siete un po' nostro.", va: 'landolfo', alleato: ['bisanzio', 0.45], favore: { bisanzio: 30 }, segno: 'omaggio' } },
            { id: 'dopo', testo: 'Vi pagherò a cose fatte, col bottino.', effetto: 'Meno di una volta su due lo stratego ci sta.', sorte: 0.45, si: { risposta: "Col bottino, dite. Mi piace il bottino. Mi piace di più se lo conto io. Va bene: la flotta viene, e il conto vi aspetta.", va: 'landolfo', alleato: ['bisanzio', 0.45], segno: 'debito' }, no: { risposta: 'A cose fatte! Così dicevano anche gli ultimi tre signori. Due sono morti e il terzo è a Baghdad. Niente flotta.', va: 'landolfo', favore: { bisanzio: -15 } } },
          ],
        },
        {
          id: 'landolfo', tipo: 'dialogo', chi: 'landolfo',
          testo: "Napoli che chiede aiuto a Capua! Mio padre ne avrebbe riso per una settimana. Io sono più serio: ne rido solo oggi.\nI Saraceni del Garigliano bruciano anche le mie terre. Ma i miei cavalieri non si muovono per niente.",
          battute: [
            { id: 'terre', testo: 'Le terre lungo il Garigliano andranno a Capua.', effetto: 'Non costa nulla oggi. Alla spartizione Capua le vorrà.', si: { risposta: 'Terre! Ecco un linguaggio che un longobardo capisce. I cavalieri di Capua sono vostri.', va: 'fine', alleato: ['capua', 0.35], segno: 'terre' } },
            { id: 'oro', testo: "Oro, quanto basta per i vostri cavalieri.", effetto: 'Costa un quarto della borsa.', costo: { borsa: 0.25 }, si: { risposta: "L'oro di Napoli pesa come quello di Capua. Strano: credevo pesasse meno. Si parte.", va: 'fine', alleato: ['capua', 0.35] } },
            { id: 'onore', testo: "Ricordo al principe l'onore dei Longobardi.", effetto: 'Una volta su due funziona.', sorte: 0.5, si: { risposta: "L'onore... sì. Mio nonno ne parlava sempre, prima di bere. Va bene, verremo, ma che resti fra noi.", va: 'fine', alleato: ['capua', 0.35] }, no: { risposta: "L'onore dei Longobardi l'avete preso a calci per due secoli. Andate, Napoletano, e che il fiume vi sia lieve.", va: 'fine' } },
          ],
        },
        { id: 'fine', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "La lega è fatta, signore. L'anno prossimo si marcia sul Garigliano." },
      ],
    },
    {
      titolo: 'Atto secondo: la torre del Garigliano',
      luogo: 'Garigliano',
      arte: 'impresa-napoli-2',
      inizio: 'consiglio',
      tranello: { chi: 'ardengo', testo: "Signore, quel piano l'abbiamo deciso in tenda, ma le tende hanno le orecchie. Un mercante di Gaeta l'ha venduto ai Saraceni per un sacco di sale, e alla torre ci aspettavano già. Gli alleati sono tornati sulle loro rive senza combattere." },
      nodi: [
        {
          id: 'consiglio', tipo: 'dialogo', chi: 'ardengo',
          testo: "Eccola, signore: la torre sul fiume, e attorno il campo saraceno. Hanno grano per mesi e nessuna voglia di andarsene.\nGli alleati sono accampati sulle due rive. Come la prendiamo?",
          battute: [
            { id: 'assalto', testo: "All'assalto, subito, finché gli alleati hanno voglia.", effetto: 'La battaglia, con tutti gli alleati.', si: { risposta: "Così mi piace! Dico ai trombettieri di soffiare forte. Anche ai Bizantini, che di solito soffiano piano.", va: 'torre' } },
            { id: 'fame', testo: 'Li chiudiamo dentro e aspettiamo la fame.', effetto: 'Costa tre decimi della borsa (tre mesi di campo). I Saraceni escono deboli.', costo: { borsa: 0.3 }, si: { risposta: "Tre mesi di campo: polenta, zanzare e Bizantini che si lamentano. Ma quando usciranno, usciranno a pezzi.", va: 'torre', nemici: 0.75 } },
            { id: 'papa', testo: 'Che il Papa scenda in campo coi suoi.', effetto: 'Col favore del Papa: Giovanni guida le sue milizie, e ne porta di più.', se: { alleato: 'papato', favore: ['papato', 55] }, si: { risposta: "Il Papa in armatura! Non l'avevo mai visto. Neanche i Saraceni, e infatti hanno l'aria preoccupata.", va: 'torre', alleato: ['papato', 0.5], nemici: 0.9, favore: { papato: 5 } } },
            { id: 'patti', testo: 'Trattiamo: che se ne vadano senza combattere.', effetto: 'Una volta su tre accettano. Altrimenti si rinforzano.', sorte: 0.35, si: { risposta: "Hanno accettato di uscire disarmati! Poi hanno provato a fuggire sui monti, e gli alleati li hanno presi tutti. La torre è nostra.", va: 'fuga' }, no: { risposta: "Ci hanno riso in faccia, e hanno rinforzato la porta con le nostre stesse offerte di pace. Si combatte, e sarà più dura.", va: 'torre', nemici: 1.15 } },
          ],
        },
        { id: 'torre', tipo: 'battaglia', chi: 'ardengo', titolo: 'La torre del Garigliano', testo: "I Saraceni aspettano dietro la palizzata e sulla torre. Gli alleati attaccano con voi.", fazione: 'saraceni', nemici: 1, mura: 1, vinta: 'vittoria', persa: 'disfatta' },
        { id: 'vittoria', tipo: 'fine', chi: 'ardengo', riuscito: true, testo: 'La torre è presa, signore! Il covo del Garigliano non c\'è più. Resta da spartire il bottino, e sarà la battaglia più dura.' },
        { id: 'fuga', tipo: 'fine', chi: 'ardengo', riuscito: true, testo: 'Senza un colpo di spada, o quasi. Il covo del Garigliano non c\'è più. Resta da spartire il bottino.' },
        { id: 'disfatta', tipo: 'fine', chi: 'ardengo', riuscito: false, testo: "Ci hanno respinti, signore. Gli alleati tornano a casa a leccarsi le ferite: si riprova fra un anno, se ci staranno ancora." },
      ],
    },
    {
      titolo: 'Atto terzo: la spartizione',
      luogo: 'Garigliano',
      arte: 'impresa-napoli-3',
      inizio: 'bottino',
      tranello: { chi: 'anselmo', testo: "Signore, quella parola è stata un sasso nello stagno. Ognuno degli alleati l'ha presa come un torto fatto a lui: Capua ha ritirato i suoi, Gaeta ha richiamato le navi, il legato è partito per Roma senza salutare. Il bottino è rimasto nel cortile, e la lega con lui." },
      nodi: [
        {
          id: 'bottino', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, il bottino dei Saraceni è nel cortile: argento, sete, campane rubate a mezza Campania.\nLa cattiva notizia: tutti gli alleati sono venuti a prenderne un pezzo. Il primo è l'ipato di Gaeta, che i Saraceni li aveva pure ospitati.",
          battute: [
            { id: 'avanti', testo: 'Fatelo entrare.', effetto: 'Comincia la spartizione.', si: { risposta: 'Entra. Ha già le mani in tasca, ma le tasche sono le nostre.', va: 'ipato' } },
          ],
        },
        {
          id: 'ipato', tipo: 'dialogo', chi: 'ipato',
          testo: "Ho cambiato parte al momento giusto, e senza di me la torre non l'avreste presa. O forse sì, ma più tardi.\nLe terre del Papa sul Garigliano spettano a Gaeta. E un poco d'argento, per il disturbo.",
          battute: [
            { id: 'giuste', testo: 'A ciascuno la sua parte, giusta e pesata.', effetto: 'Costa tre decimi della borsa. Il Papa approva.', costo: { borsa: 0.3 }, si: { risposta: "Giusta e pesata! È la prima volta che mi capita. Non so se mi piace, ma la prendo.", va: 'pretese', favore: { papato: 10 } } },
            { id: 'nostro', testo: "Il bottino è di chi ha combattuto. Voi guardavate.", effetto: 'Una volta su due l\'ipato abbozza, e la borsa si riempie.', sorte: 0.5, si: { risposta: "Guardavo, è vero. Ma guardavo con grande impegno. Va bene, va bene: me ne vado con le mani vuote e la lingua lunga.", va: 'pretese', borsa: 0.3 }, no: { risposta: "Allora Gaeta torna a guardare. E i Saraceni, si sa, ritrovano sempre la strada di casa. Lo dico al Papa, lo dico a Capua, lo dico a tutti.", va: 'rottura' } },
            { id: 'papa', testo: 'Decida il Papa, che ha guidato la lega.', effetto: 'Col favore del Papa: Roma dà ragione a voi.', se: { favore: ['papato', 60] }, si: { risposta: 'Il Papa ha deciso. Contro di me. Strano come decide sempre contro chi non gli manda argento.', va: 'pretese' } },
          ],
        },
        {
          id: 'pretese', tipo: 'dialogo', chi: 'stratego',
          testo: "E ora i conti fra amici. Bisanzio ha chiuso il fiume, Capua ha caricato sulla riva, Roma ha pregato molto forte.\nCiascuno ricorda bene le promesse che gli avete fatto. Io, in particolare, ho una memoria eccellente.",
          battute: [
            { id: 'omaggio', testo: "Confermo l'omaggio all'imperatore, davanti a tutti.", effetto: 'Bisanzio è soddisfatto: la lega si scioglie in pace.', se: { segno: 'omaggio' }, si: { risposta: "L'imperatore ne sarà lieto. Io ne sono lieto. Perfino il mio cavallo sembra lieto.", va: 'gloria', favore: { bisanzio: 10 } } },
            { id: 'debito', testo: 'Ecco il nolo della flotta, come promesso.', effetto: 'Costa tre decimi della borsa.', se: { segno: 'debito' }, costo: { borsa: 0.3 }, si: { risposta: 'Un debitore che paga! Scriverò anche questo all\'imperatore. Non crederà neanche a questo.', va: 'gloria' } },
            { id: 'terre', testo: 'Le terre del Garigliano a Capua, come promesso.', effetto: 'Landolfo è soddisfatto, e con lui gli altri.', se: { segno: 'terre' }, si: { risposta: "Landolfo prende le terre e se ne va cantando. Stona, ma è contento. La lega si scioglie in pace.", va: 'gloria' } },
            { id: 'dono', testo: 'Un dono a ciascuno, e grazie di cuore.', effetto: 'Costa un quarto della borsa.', costo: { borsa: 0.25 }, si: { risposta: 'Un dono e un grazie: a Costantinopoli si fa così da cinquecento anni. Vedo che imparate.', va: 'gloria' } },
            { id: 'rimangio', testo: 'Le promesse erano per vincere. Abbiamo vinto.', effetto: 'Tre volte su dieci se ne vanno brontolando. Altrimenti la lega si rompe.', sorte: 0.3, si: { risposta: "Che spudoratezza! Avreste un grande avvenire a Costantinopoli. Me ne vado, ma brontolando.", va: 'gloria', favore: { bisanzio: -20 } }, no: { risposta: 'Allora non c\'è più lega, signore. E senza lega, i Saraceni dei monti torneranno a valle.', va: 'rottura', favore: { bisanzio: -20 } } },
          ],
        },
        {
          id: 'rottura', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, la lega va in pezzi: Capua minaccia, Gaeta tratta coi Saraceni dei monti, il legato scrive lettere lunghissime.\nSe pagate quel che chiedono, forse si rimette insieme. Se no, addio corona, almeno per quest'anno.",
          battute: [
            { id: 'paga', testo: 'Pagate quel che chiedono.', effetto: 'Costa metà della borsa.', costo: { borsa: 0.5 }, si: { risposta: "Pagato. Il tesoro piange, gli alleati ridono, e la lega si scioglie in pace. Dicono che si chiami diplomazia.", va: 'gloria' } },
            { id: 'diavolo', testo: 'Che vadano al diavolo, tutti quanti.', effetto: "L'atto fallisce: penale, e la spartizione si rifà fra due anni.", si: { risposta: 'Al diavolo li mando subito. Spero che lui non chieda una parte del bottino.', va: 'fallita' } },
          ],
        },
        { id: 'gloria', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "Il Garigliano è libero, la lega si scioglie in pace, e da Pavia a Bari tutti parlano di Napoli. Il regno, signore, vi aspetta." },
        { id: 'fallita', tipo: 'fine', chi: 'anselmo', riuscito: false, testo: 'La lega è finita in lite, e la gloria con lei. Bisognerà rimettere insieme i cocci.' },
      ],
    },
  ],
};
