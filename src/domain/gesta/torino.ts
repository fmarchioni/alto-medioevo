/**
 * La grande impresa di Torino: le reliquie della Novalesa (circa 906). I Saraceni di Frassineto passano le Alpi e saccheggiano
 * l'abbazia della Novalesa; i monaci fuggono a Torino con le reliquie e i libri e vi rifondano la comunità, a Sant'Andrea.
 * Tre atti, uno all'anno: convincere l'abate e radunare la scorta, passare il valico coi Saraceni addosso, rifondare l'abbazia
 * a Torino senza che vescovo, monaci e marchese litighino sulle reliquie.
 *
 * Solo dati (src/domain/gesta/copione.ts). La battaglia del secondo atto è in campo aperto (senza mura): chi gioca assale i
 * Saraceni che sbarrano il passo, con gli uomini della scorta radunata nel primo atto.
 */
import type { Copione } from './copione';

export const TORINO: Copione = {
  id: 'torino',
  titolo: 'Le reliquie della Novalesa',
  sottotitolo: "I monaci in fuga dai Saraceni di Frassineto, le reliquie oltre il passo, l'abbazia rifondata a Torino.",
  potenze: { papato: 40 },
  personaggi: {
    anselmo: { nome: 'Frate Anselmo', ruolo: 'siniscalco del feudo', arte: '' },
    ardengo: { nome: 'Ser Ardengo', ruolo: "capitano d'armi", arte: '' },
    abate: { nome: 'Donniverto', ruolo: 'abate della Novalesa', arte: 'reliquia' },
    guida: { nome: 'Orso', ruolo: 'montanaro della valle di Susa', arte: 'immigrati' },
    vescovo: { nome: 'Il vescovo di Torino', ruolo: 'pastore della città', arte: 'decime-abate' },
    marchese: { nome: 'Adalberto', ruolo: "marchese d'Ivrea", arte: 'titolo-conte' },
  },
  atti: [
    {
      titolo: "Atto primo: l'abbazia in pericolo",
      luogo: 'Novalesa',
      arte: 'impresa-torino-1',
      inizio: 'apertura',
      tranello: { chi: 'anselmo', testo: "Signore, una cattiva notizia dalla Novalesa. L'abate ci ha ripensato nella notte: ha preso quella vostra parola per un'offesa al santo, e ha chiuso le reliquie in cripta: dice che sant'Eldrado gli è apparso in sogno e non vuole scendere a valle con chi parla così. I monaci restano lassù." },
      alleati: [1, "Senza una scorta le reliquie non passano il valico, signore. I monaci restano lassù ad aspettare, e i Saraceni anche. Si riprova fra un anno."],
      nodi: [
        {
          id: 'apertura', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, sono arrivati due monaci dalla Novalesa, scalzi e senza fiato. I Saraceni di Frassineto sono sulle Alpi: bruciano, rubano, e la prossima è l'abbazia.\nL'abate vuole salvare le reliquie di sant'Eldrado e i libri. Ma a chi li affida? A noi, a Pavia, a Vercelli?\nSe vengono a Torino, Torino diventa la città dei santi. E i santi, signore, portano pellegrini.",
          battute: [
            { id: 'sali', testo: "Saliamo alla Novalesa: parlerò io con l'abate.", effetto: "Comincia l'impresa: serve il sì dell'abate, e almeno una scorta.", si: { risposta: "Porto le scarpe buone. E una coperta. Lassù fa freddo anche ad agosto, e siamo a novembre.", va: 'abate' } },
          ],
        },
        {
          id: 'abate', tipo: 'dialogo', chi: 'abate',
          testo: "Da trecento anni questi monti sono nostri. Ora i Saraceni vengono a prenderseli, e noi dobbiamo scappare come ladri.\nLe reliquie di sant'Eldrado non le do al primo signore che passa. Che cosa offre Torino ai miei monaci?",
          battute: [
            { id: 'chiesa', testo: "La chiesa di Sant'Andrea, dentro le mura, tutta per voi.", effetto: "Non costa nulla oggi. A Torino il vescovo ne vorrà sapere.", si: { risposta: "Dentro le mura! È la cosa più bella che ho sentito da quando ho visto il fumo sul passo. Le reliquie verranno a Torino.", va: 'guida', segno: 'santandrea', favore: { papato: 10 } } },
            { id: 'terre', testo: 'Terre e mulini per mantenere la comunità.', effetto: "Costa un quarto della borsa. L'abate si fida.", costo: { borsa: 0.25 }, si: { risposta: "Mulini! I monaci pregano meglio a pancia piena. Lo dice la Regola, più o meno. Verremo a Torino.", va: 'guida', favore: { papato: 15 } } },
            { id: 'paura', testo: 'Fra tre giorni i Saraceni sono qui: non c\'è tempo per trattare.', effetto: "Sei volte su dieci l'abate cede alla paura. Altrimenti si offende.", sorte: 0.6, si: { risposta: "Avete ragione, che Dio mi perdoni. Prendete le reliquie, e prendete anche me, che sono vecchio e corro piano.", va: 'guida' }, no: { risposta: "La paura è cattiva consigliera, figliolo. Verremo a Torino, ma per la strada pregherò per la vostra anima, che ne ha bisogno.", va: 'guida', favore: { papato: -15 } } },
          ],
        },
        {
          id: 'guida', tipo: 'dialogo', chi: 'guida',
          testo: "Il valico lo conosco come la mia capra. Anche i Saraceni lo conoscono, però: stanno sulla strada grande, e la strada grande è l'unica che conoscete voi.\nIo e i miei cugini sappiamo i sentieri. I cugini sono undici. Hanno fame tutti e undici.",
          battute: [
            { id: 'grano', testo: 'Grano per le vostre famiglie, tutto l\'inverno.', effetto: 'Costano seicento misure di grano. I montanari vi guidano.', costo: { grano: 600 }, si: { risposta: "Grano per l'inverno! Allora i sentieri sono vostri, e i cugini anche. Il più piccolo morde, ma solo i Saraceni.", va: 'vescovo', alleato: ['montanari', 0.25], segno: 'sentiero' } },
            { id: 'argento', testo: "Argento, a cose fatte.", effetto: 'Metà delle volte Orso si fida.', sorte: 0.5, si: { risposta: "A cose fatte. Va bene: tanto se non tornate, non torno neanch'io, e il conto è pari.", va: 'vescovo', alleato: ['montanari', 0.25], segno: 'sentiero' }, no: { risposta: "Argento a cose fatte, dice il signore di città. L'ultimo che l'ha detto l'abbiamo trovato in primavera, sotto la neve. Arrangiatevi.", va: 'vescovo' } },
            { id: 'solo', testo: 'La strada grande ci basta.', effetto: 'Niente guide: sul passo andrete per la via dei Saraceni.', si: { risposta: "La strada grande. Salutatemi i Saraceni, allora: stanno proprio lì.", va: 'vescovo' } },
          ],
        },
        {
          id: 'vescovo', tipo: 'dialogo', chi: 'vescovo',
          testo: "Reliquie a Torino! Benedetto il Signore. E benedetta la cattedrale, che è il posto giusto per le reliquie.\nVolete i miei uomini per la scorta? Le milizie della Chiesa costano poco, ma qualcosa costano.",
          battute: [
            { id: 'cattedrale', testo: 'Le reliquie staranno un anno in cattedrale, prima di Sant\'Andrea.', effetto: 'Non costa nulla oggi. Il vescovo manda i suoi.', si: { risposta: "Un anno in cattedrale! I pellegrini lasceranno le offerte a me, per un anno. Le mie milizie sono vostre.", va: 'fine', alleato: ['vescovo', 0.2], segno: 'cattedrale' } },
            { id: 'decima', testo: 'Una decima del raccolto per la cattedrale.', effetto: 'Costa un quinto della borsa.', costo: { borsa: 0.2 }, si: { risposta: "Una decima: la parola più dolce del latino. Le milizie della Chiesa marceranno con voi.", va: 'fine', alleato: ['vescovo', 0.2], favore: { papato: 10 } } },
            { id: 'basta', testo: 'Pregate per noi, eccellenza: basta questo.', effetto: 'Nessun uomo dal vescovo.', si: { risposta: "Pregherò. Ma le preghiere, senza le lance, arrivano un po' tardi.", va: 'fine', favore: { papato: -5 } } },
          ],
        },
        { id: 'fine', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "L'abate ha detto sì, la scorta è pronta. Le reliquie sono già nelle casse, i libri nei sacchi, i monaci sui muli. L'anno prossimo si passa il valico." },
      ],
    },
    {
      titolo: 'Atto secondo: il passo',
      luogo: 'Valle di Susa',
      arte: 'impresa-torino-2',
      inizio: 'consiglio',
      tranello: { chi: 'ardengo', testo: "Signore, il piano era buono, ma qualcuno l'ha raccontato all'osteria di Susa, e all'osteria beveva anche un Saraceno vestito da pellegrino. Alla stretta ci aspettavano da tutte e due le parti. Le casse sono salve in una grotta, il passo no." },
      nodi: [
        {
          id: 'consiglio', tipo: 'dialogo', chi: 'ardengo',
          testo: "Signore, la colonna è in marcia: muli, casse, monaci e un abate che si lamenta. Ma sul passo, alla stretta, ci sono i Saraceni di Frassineto. Ci aspettano.\nCome passiamo?",
          battute: [
            { id: 'sentiero', testo: 'Per i sentieri dei montanari, e li prendiamo alle spalle.', effetto: 'Con le guide di Orso: i Saraceni si girano tardi.', se: { segno: 'sentiero' }, si: { risposta: "Orso ci porta su per un sentiero dove passano solo le capre. Le capre e noi. I Saraceni guardano a valle e ci vedono arrivare da monte.", va: 'stretta', nemici: 0.7 } },
            { id: 'esca', testo: "Mandiamo avanti un carro di casse vuote, per farli uscire.", effetto: "Costa un quinto della borsa (il carro, i muli, i carrettieri). Metà dei Saraceni corre dietro all'esca.", costo: { borsa: 0.2 }, si: { risposta: "Il carro è partito pieno di sassi e di coperte. I Saraceni l'hanno visto, e mezzo campo gli è corso dietro. Resta l'altra metà.", va: 'stretta', nemici: 0.8 } },
            { id: 'notte', testo: 'Passiamo di notte, in silenzio.', effetto: "Una volta su due passate senza combattere. Altrimenti vi sentono, e sono più arrabbiati.", sorte: 0.5, si: { risposta: "Neanche un raglio, neanche una preghiera ad alta voce. All'alba eravamo già di là, e i Saraceni dormivano ancora.", va: 'salvi' }, no: { risposta: "Un mulo ha starnutito. Poi un monaco ha detto «salute». Poi sono arrivati i Saraceni.", va: 'stretta', nemici: 1.15 } },
            { id: 'avanti', testo: 'Avanti per la strada grande, spade in pugno.', effetto: 'La battaglia, subito.', si: { risposta: "Spade in pugno e reliquie in mezzo. Se c'è un momento per i miracoli, signore, è questo.", va: 'stretta' } },
          ],
        },
        { id: 'stretta', tipo: 'battaglia', chi: 'ardengo', titolo: 'La stretta del passo', testo: "I Saraceni sbarrano la stretta fra le rocce. Le casse delle reliquie sono dietro di voi.", fazione: 'saraceni', nemici: 1.1, mura: 0, vinta: 'vittoria', persa: 'disfatta' },
        { id: 'vittoria', tipo: 'fine', chi: 'ardengo', riuscito: true, testo: "Il passo è nostro, signore! I Saraceni scappano verso Frassineto, e le reliquie scendono a valle senza un graffio. L'abate dice che è un miracolo. Io dico che sono state le lance." },
        { id: 'salvi', tipo: 'fine', chi: 'ardengo', riuscito: true, testo: "Passati senza un colpo, signore. Le reliquie scendono a valle, e i Saraceni non sanno ancora niente. L'abate dice che è un miracolo, e stavolta gli do ragione." },
        { id: 'disfatta', tipo: 'fine', chi: 'ardengo', riuscito: false, testo: "Ci hanno ricacciati indietro, signore. Le casse sono salve, nascoste in una grotta coi monaci, ma il passo è loro. Si riprova fra un anno, se la grotta regge." },
      ],
    },
    {
      titolo: "Atto terzo: l'abbazia rifondata",
      luogo: 'Torino',
      arte: 'impresa-torino-3',
      inizio: 'arrivo',
      tranello: { chi: 'anselmo', testo: "Signore, quella frase ha fatto il giro della città in un pomeriggio, e ognuno l'ha capita a modo suo: il vescovo come un'offesa alla cattedrale, l'abate come un tradimento, il marchese come un invito a chiudere il valico. Le reliquie tornano nelle casse finché non si calmano." },
      nodi: [
        {
          id: 'arrivo', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, le reliquie di sant'Eldrado sono a Torino! Mezza città è in strada, l'altra mezza è sui tetti.\nEcco la cattiva notizia: il vescovo le vuole in cattedrale, l'abate le vuole a Sant'Andrea, e il marchese d'Ivrea è arrivato a cavallo per dire la sua. Nessuno l'aveva invitato.",
          battute: [
            { id: 'festa', testo: 'Prima la festa: pane e vino per tutti.', effetto: 'Costano cinquecento misure di grano. La città è con voi, e il vescovo si addolcisce.', costo: { grano: 500 }, si: { risposta: "Pane, vino e una processione lunga mezzo miglio. Il vescovo canta, l'abate canta, perfino il marchese muove le labbra.", va: 'contesa', favore: { papato: 10 } } },
            { id: 'subito', testo: 'Sentiamo subito chi ha da dire.', effetto: 'Si comincia dalla contesa.', si: { risposta: 'Subito, signore. Comincio a contarli: sono tre, e ognuno vale per dieci.', va: 'contesa' } },
          ],
        },
        {
          id: 'contesa', tipo: 'dialogo', chi: 'vescovo',
          testo: "Signore, le reliquie di un santo stanno in cattedrale. Così è sempre stato, così vuole la Chiesa. Un'abbazia in città, coi suoi privilegi e le sue offerte, è una spina nel fianco del vescovo.\nChe cosa decidete?",
          battute: [
            { id: 'patto', testo: "Ricordate il patto: un anno in cattedrale, poi a Sant'Andrea.", effetto: "Col patto del primo atto: il vescovo lo rispetta.", se: { segno: 'cattedrale' }, si: { risposta: "Un anno di offerte in cattedrale. Patto è patto, e un vescovo che non mantiene i patti non ne fa altri. Sant'Andrea avrà le sue reliquie.", va: 'marchese' } },
            { id: 'promessa', testo: "Ho promesso Sant'Andrea all'abate, e mantengo.", effetto: "Con la promessa all'abate: col favore della Chiesa almeno 50, il vescovo cede.", se: { segno: 'santandrea', favore: ['papato', 50] }, si: { risposta: "Una promessa a un abate vale quanto una a un vescovo. Quasi. Va bene: Sant'Andrea, ma la processione parte dalla cattedrale.", va: 'marchese' } },
            { id: 'dono', testo: 'Un altare d\'argento per la cattedrale, e le reliquie all\'abbazia.', effetto: 'Costa tre decimi della borsa.', costo: { borsa: 0.3 }, si: { risposta: "Un altare d'argento! Sant'Eldrado starà benissimo a Sant'Andrea. Io starò benissimo davanti all'altare.", va: 'marchese' } },
            { id: 'decido', testo: 'Decido io: le reliquie a Sant\'Andrea, e basta.', effetto: 'Quattro volte su dieci il vescovo abbozza. Altrimenti scrive a Roma.', sorte: 0.4, si: { risposta: "Il signore decide, il vescovo obbedisce. Per questa volta. Me lo segno.", va: 'marchese', favore: { papato: -10 } }, no: { risposta: "Allora scriverò al Papa, e il Papa scriverà a voi, e intanto le reliquie restano nelle casse.", va: 'lite', favore: { papato: -20 } } },
          ],
        },
        {
          id: 'marchese', tipo: 'dialogo', chi: 'marchese',
          testo: "Bella festa, bei santi. Ma il valico della Novalesa è nella mia marca, e le reliquie sono passate sulla mia strada.\nUn marchese che lascia passare i santi senza un pedaggio, che marchese è?",
          battute: [
            { id: 'pedaggio', testo: 'Ecco il vostro pedaggio, marchese.', effetto: 'Costa un quinto della borsa.', costo: { borsa: 0.2 }, si: { risposta: "Un pedaggio pagato con garbo. Sant'Eldrado vi protegga, e anche la mia marca. Buona fortuna, signore.", va: 'gloria' } },
            { id: 'scorta', testo: 'Le mie lance hanno liberato il vostro valico: il pedaggio lo pagate voi a me.', effetto: 'Coi montanari di Orso che vi danno ragione: il marchese ride, e se ne va.', se: { alleato: 'montanari' }, si: { risposta: "Ah! I montanari dicono che il valico l'avete liberato voi, e io non c'ero. Va bene: niente pedaggio. E niente debito, eh.", va: 'gloria' } },
            { id: 'santo', testo: 'Sant\'Eldrado non paga pedaggi: chiedetelo a lui.', effetto: 'Metà delle volte il marchese teme il santo. Altrimenti la contesa si inasprisce.', sorte: 0.5, si: { risposta: "A lui no, eh. Con i santi non si scherza, me lo diceva mia madre. Buona fortuna, signore.", va: 'gloria' }, no: { risposta: "Chiederò al santo, sì. Intanto chiudo il valico. Vediamo quanti pellegrini arrivano a Torino senza strada.", va: 'lite' } },
          ],
        },
        {
          id: 'lite', tipo: 'dialogo', chi: 'anselmo',
          testo: "Signore, la contesa si è fatta brutta: lettere a Roma, il valico chiuso, l'abate che minaccia di riportare le reliquie in montagna.\nSi può ancora comporre tutto, pagando. Oppure lasciar perdere, almeno per quest'anno.",
          battute: [
            { id: 'paga', testo: 'Paghiamo quel che serve, e facciamo pace.', effetto: 'Costa metà della borsa.', costo: { borsa: 0.5 }, si: { risposta: "Pagato. La pace costa più della guerra, signore, ma fa meno rumore.", va: 'gloria' } },
            { id: 'basta', testo: 'Che si arrangino: le reliquie restino nelle casse.', effetto: "L'atto fallisce: penale, e la contesa si rifà fra due anni.", si: { risposta: 'Nelle casse. Sant\'Eldrado ha aspettato trecento anni, aspetterà anche questi.', va: 'fallita' } },
          ],
        },
        { id: 'gloria', tipo: 'fine', chi: 'anselmo', riuscito: true, testo: "Sant'Andrea ha la sua abbazia, Torino i suoi santi, e i pellegrini arrivano da tutte le valli. Da Aosta a Pavia si dice che le Alpi le tiene Torino. Il regno, signore, vi aspetta." },
        { id: 'fallita', tipo: 'fine', chi: 'anselmo', riuscito: false, testo: 'Le reliquie sono nelle casse, i monaci sul piede di guerra, il vescovo scrive a Roma. Bisognerà ricominciare la pace da capo.' },
      ],
    },
  ],
};
