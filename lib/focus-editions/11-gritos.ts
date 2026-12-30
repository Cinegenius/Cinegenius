// Public reading copies. Names and film credits stay in their original language.
import type {AppLocale} from "../i18n/locales";
import type {FOCUS_GENERAL_QUESTIONS} from "../focus";

// This published interview predates topic-specific prompts.
type InterviewKey = typeof FOCUS_GENERAL_QUESTIONS[number];

type Copy = {
  intro: string;
  body: string;
  expertise: string;
  availableFor: string;
  answers: Record<Exclude<InterviewKey,"team">,string> & {team: [string,string,string]};
};

const versions = {
  "de": {
    "intro": "„11 gritos en la oscuridad“ ist ein Episodenfilm, der mit den Mitteln der Metafiktion die Regeln des klassischen Horrors auf den Kopf stellt. Wir folgen der Erzählerin, einer Schriftstellerin, durch eine beklemmende Nacht. Jede Geschichte, die sie schreibt, wird zu einem eigenständigen Kurzfilm.",
    "body": "Mónica Marchesky wurde 1959 in Salto, Uruguay, geboren. Sie ist Schriftstellerin, Herausgeberin und Drehbuchautorin. Zu ihren Veröffentlichungen zählen die Erzählbände „Cabezas mojadas“ und „Sota de copas“, der Roman „¿Has sido piadoso y bueno Francisco?“ und „Necrópolis de chatarra“. Sie nahm am Filmworkshop des Regisseurs Gabriel Díaz im Ateneo de Montevideo teil. Im selben Jahr wurde ihr Drehbuch „Sospechoso número siete“ für das DETOUR-Labor ausgewählt. Sie nahm am Wettbewerb und am Schreibworkshop teil und gehörte beim CINEFEM in Punta del Este der Kurzfilmjury an.",
    "expertise": "Drittes Ausbildungsjahr im audiovisuellen Bereich. Hauptautorin. Mein Drehbuch „Sospechoso número siete“ nahm am DETOUR-Labor teil. „Flores exóticas“ und „11 gritos en la oscuridad“ wurden bei der ACAU eingereicht und erreichten 2026 die Jury. Ich schreibe Science-Fiction, Fantastik, Horror und Schauerliteratur.",
    "availableFor": "Drehbücher schreiben",
    "answers": {
      "origin": "Ich möchte mit diesem Langfilm die verschiedenen Spielarten des Horrors würdigen. „11 gritos en la oscuridad“ verbindet Geschichten des klassischen Horrors durch eine gemeinsame düstere Gothic-Atmosphäre.",
      "craft": "Zurzeit schreibe ich Drehbücher zu meinen eigenen Erzählungen. Deshalb kenne ich die Handlungen und Figuren aus erster Hand.",
      "scene": "Die Szenen finde ich in meinem Alltag. Einmal fuhr ich mit meiner Mutter im Aufzug. Sie sagte „Das hat gerade noch gefehlt, Ameisen im Aufzug!“ Daraus entstanden „Hormigas en el ascensor“ und die Geschichten, die darauf folgten.",
      "challenge": "Die Herausforderung war, zehn sehr unterschiedliche Horrorgeschichten durch eine Erzählerfigur zu verbinden. Mein Interesse an der Metafiktion hat mir den Weg zum Langfilm gezeigt.",
      "team": [
        "Ich habe mich am Aufbau von „Twilight Zone“ und „Creepshow“ orientiert.",
        "Regie",
        "Drehbuch"
      ],
      "next": "Im März 2027 beginne ich, Serien zu schreiben. Das Format reizt mich, vielleicht werden es Krimis und Thriller.",
      "collaboration": "Ich würde gern die Arbeit anderer Drehbuchautorinnen und -autoren kennenlernen und möglichst zu zweit schreiben, um zu sehen, was wir gemeinsam schaffen. Dabei habe ich keine besonderen Vorlieben.",
      "support": "Finanzielle Unterstützung, ein Produzent mit Interesse am Projekt und ein Regisseur, der sich dem Horrorgenre verschreibt."
    }
  },
  "en": {
    "intro": "“11 gritos en la oscuridad” is a feature-length anthology that uses metafiction to subvert the rules of classic horror. We follow our narrator, a writer, through a stifling night. Each story she writes becomes a self-contained short film.",
    "body": "Mónica Marchesky was born in Salto, Uruguay, in 1959. She is a writer, editor and screenwriter. Her publications include the short story collections “Cabezas mojadas” and “Sota de copas”, the novel “¿Has sido piadoso y bueno Francisco?” and “Necrópolis de chatarra”. She took part in director Gabriel Díaz’s film workshop at the Ateneo de Montevideo. That same year her screenplay “Sospechoso número siete” was selected for the DETOUR lab. She took part in the competition and writing workshop and served on the short film jury at CINEFEM in Punta del Este.",
    "expertise": "Third year of audiovisual studies. Lead screenwriter. My screenplay “Sospechoso número siete” took part in the DETOUR lab. “Flores exóticas” and “11 gritos en la oscuridad” were submitted to ACAU and reached the jury in 2026. I write science fiction, fantasy, horror and Gothic fiction.",
    "availableFor": "Screenwriting",
    "answers": {
      "origin": "I want this feature to pay tribute to the many subgenres of horror. “11 gritos en la oscuridad” brings together tales of classic horror through a shared Gothic atmosphere.",
      "craft": "I’m currently adapting my own short stories for the screen, so I know the plots and characters firsthand.",
      "scene": "The scenes are all around me. One day I was riding the lift with my mother when she said, “Just what we needed, ants in the lift!” That sparked “Hormigas en el ascensor” and the stories that followed.",
      "challenge": "The challenge was to weave ten very different horror stories together through a narrator. My interest in metafiction led me down that path to a feature film.",
      "team": [
        "I drew on the structure of “Twilight Zone” and “Creepshow”.",
        "Directed by",
        "Written by"
      ],
      "next": "In March 2027 I’ll start writing series. The format appeals to me, possibly crime and suspense.",
      "collaboration": "I’d like to see other screenwriters’ work and, if possible, co-write with someone to see whether we can come up with a good final result. I have no particular preferences.",
      "support": "I’m looking for financial support, a producer interested in the project and a director committed to the horror genre."
    }
  },
  "fr": {
    "intro": "« 11 gritos en la oscuridad » est un long métrage à sketches qui détourne les codes de l’horreur classique par la métafiction. Nous suivons la narratrice, une écrivaine, au fil d’une nuit étouffante. Chaque histoire qu’elle écrit devient un court métrage autonome.",
    "body": "Mónica Marchesky, née en 1959 à Salto en Uruguay, est écrivaine, éditrice et scénariste. Elle a publié les recueils « Cabezas mojadas » et « Sota de copas », le roman « ¿Has sido piadoso y bueno Francisco? » et « Necrópolis de chatarra ». Elle a suivi l’atelier de cinéma du réalisateur Gabriel Díaz à l’Ateneo de Montevideo. La même année, son scénario « Sospechoso número siete » a été retenu pour le laboratoire DETOUR. Elle a participé au concours et à l’atelier d’écriture et a fait partie du jury des courts métrages de CINEFEM à Punta del Este.",
    "expertise": "Troisième année de formation audiovisuelle. Scénariste principale. Mon scénario « Sospechoso número siete » a participé au laboratoire DETOUR. Soumis à l’ACAU, « Flores exóticas » et « 11 gritos en la oscuridad » ont été présentés au jury en 2026. J’écris de la science-fiction, du fantastique, de l’horreur et de la fiction gothique.",
    "availableFor": "Écriture de scénarios",
    "answers": {
      "origin": "Je souhaite rendre hommage aux différents sous-genres de l’horreur. « 11 gritos en la oscuridad » réunit des récits d’horreur classique dans une même atmosphère gothique.",
      "craft": "En ce moment, j’adapte mes propres nouvelles à l’écran. Je connais donc intimement les intrigues et les personnages.",
      "scene": "Les scènes sont là, autour de moi. Un jour, dans l’ascenseur avec ma mère, elle m’a dit « Il ne manquait plus que ça, des fourmis dans l’ascenseur ! » C’est ainsi que sont nées « Hormigas en el ascensor » et les histoires qui ont suivi.",
      "challenge": "Il fallait relier dix récits d’horreur très différents par une voix narrative. Mon intérêt pour la métafiction m’a menée sur cette voie jusqu’au long métrage.",
      "team": [
        "Je me suis inspirée de la structure de « Twilight Zone » et de « Creepshow ».",
        "Réalisation",
        "Scénario"
      ],
      "next": "En mars 2027, je commencerai à écrire des séries. C’est un format qui m’attire, peut-être du polar et du suspense.",
      "collaboration": "J’aimerais découvrir le travail d’autres scénaristes et, si possible, écrire à quatre mains pour voir si nous pouvons obtenir un bon résultat. Je n’ai pas de préférence particulière.",
      "support": "Je cherche un soutien financier, un producteur intéressé par le projet et un réalisateur qui s’engage dans le cinéma d’horreur."
    }
  },
  "it": {
    "intro": "“11 gritos en la oscuridad” è un lungometraggio antologico che sovverte le regole dell’orrore classico attraverso la metanarrazione. Seguiamo la narratrice, una scrittrice, in una notte soffocante. Ogni storia che scrive diventa un cortometraggio a sé.",
    "body": "Mónica Marchesky, nata a Salto, Uruguay, nel 1959, è scrittrice, editor e sceneggiatrice. Ha pubblicato le raccolte di racconti “Cabezas mojadas” e “Sota de copas”, il romanzo “¿Has sido piadoso y bueno Francisco?” e “Necrópolis de chatarra”. Ha partecipato al laboratorio di cinema del regista Gabriel Díaz all’Ateneo de Montevideo. Nello stesso anno la sua sceneggiatura “Sospechoso número siete” è stata selezionata per il laboratorio DETOUR. Ha partecipato al concorso e al laboratorio di scrittura ed è stata giurata per i cortometraggi al CINEFEM di Punta del Este.",
    "expertise": "Terzo anno del corso di audiovisivi. Sceneggiatrice principale. “Sospechoso número siete” ha partecipato al laboratorio DETOUR. “Flores exóticas” e “11 gritos en la oscuridad”, presentati all’ACAU, sono arrivati alla giuria nel 2026. Scrivo fantascienza, fantastico, horror e narrativa gotica.",
    "availableFor": "Scrittura di sceneggiature",
    "answers": {
      "origin": "Con questo lungometraggio voglio rendere omaggio ai diversi sottogeneri dell’orrore. “11 gritos en la oscuridad” riunisce storie horror classiche in un’atmosfera gotica.",
      "craft": "In questo periodo sto adattando i miei racconti per lo schermo, quindi conosco in prima persona le trame e i personaggi.",
      "scene": "Le scene sono intorno a me. Un giorno in ascensore mia madre mi disse «Ci mancavano solo le formiche in ascensore!» Da lì sono nati “Hormigas en el ascensor” e i racconti successivi.",
      "challenge": "La sfida era legare dieci storie horror molto diverse attraverso una voce narrante. L’interesse per la metanarrazione mi ha portata su questa strada fino al lungometraggio.",
      "team": [
        "Mi sono ispirata alla struttura di “Twilight Zone” e “Creepshow”.",
        "Regia",
        "Sceneggiatura"
      ],
      "next": "A marzo 2027 inizierò a scrivere serie. È un formato che mi attira, forse polizieschi e thriller.",
      "collaboration": "Vorrei conoscere il lavoro di altri sceneggiatori e possibilmente scrivere a quattro mani per vedere se riusciamo a ottenere un buon risultato. Non ho preferenze particolari.",
      "support": "Cerco sostegno economico, un produttore interessato al progetto e un regista che si dedichi al genere horror."
    }
  },
  "pt-PT": {
    "intro": "«11 gritos en la oscuridad» é uma longa-metragem de antologia que subverte as regras do terror clássico através da metaficção. Acompanhamos a narradora, uma escritora, ao longo de uma noite sufocante. Cada história que escreve torna-se uma curta-metragem independente.",
    "body": "Mónica Marchesky nasceu em Salto, no Uruguai, em 1959. É escritora, editora e argumentista. Publicou os livros de contos «Cabezas mojadas» e «Sota de copas», o romance «¿Has sido piadoso y bueno Francisco?» e «Necrópolis de chatarra». Participou na oficina de cinema do realizador Gabriel Díaz no Ateneo de Montevideo. Nesse ano, o seu argumento «Sospechoso número siete» foi selecionado para o laboratório DETOUR. Participou no concurso e na oficina de escrita e integrou o júri de curtas-metragens do CINEFEM em Punta del Este.",
    "expertise": "Terceiro ano do curso de audiovisual. Argumentista principal. «Sospechoso número siete» participou no laboratório DETOUR. «Flores exóticas» e «11 gritos en la oscuridad» foram apresentados à ACAU e chegaram ao júri em 2026. Escrevo ficção científica, fantástico, terror e ficção gótica.",
    "availableFor": "Escrita de argumentos",
    "answers": {
      "origin": "Quero homenagear os diferentes subgéneros do terror. «11 gritos en la oscuridad» reúne histórias de terror clássico numa atmosfera gótica.",
      "craft": "Estou a adaptar os meus contos para cinema, por isso conheço em primeira mão os enredos e as personagens.",
      "scene": "As cenas estão à minha volta. Um dia, no elevador, a minha mãe disse «Só faltava esta, formigas no elevador!» Foi assim que surgiram «Hormigas en el ascensor» e os contos seguintes.",
      "challenge": "O desafio foi ligar dez histórias de terror muito diferentes através de uma voz narrativa. O meu interesse pela metaficção levou-me por esse caminho até à longa-metragem.",
      "team": [
        "Baseei-me na estrutura de «Twilight Zone» e «Creepshow».",
        "Realização",
        "Argumento"
      ],
      "next": "Em março de 2027 começo a escrever séries. É um formato que me atrai, talvez policiais e suspense.",
      "collaboration": "Gostaria de conhecer o trabalho de outros argumentistas e, se possível, escrever a dois para ver se conseguimos um bom resultado. Não tenho preferências.",
      "support": "Procuro apoio financeiro, um produtor interessado no projeto e um realizador empenhado no género de terror."
    }
  },
  "pt-BR": {
    "intro": "“11 gritos en la oscuridad” é um longa-metragem em episódios que subverte as regras do terror clássico por meio da metaficção. Acompanhamos a narradora, uma escritora, em uma noite sufocante. Cada história que ela escreve se transforma em um curta independente.",
    "body": "Mónica Marchesky nasceu em Salto, no Uruguai, em 1959. É escritora, editora e roteirista. Publicou os livros de contos “Cabezas mojadas” e “Sota de copas”, o romance “¿Has sido piadoso y bueno Francisco?” e “Necrópolis de chatarra”. Participou da oficina de cinema do diretor Gabriel Díaz no Ateneo de Montevideo. No mesmo ano, seu roteiro “Sospechoso número siete” foi selecionado para o laboratório DETOUR. Participou do concurso e da oficina de escrita e foi jurada de curtas no CINEFEM em Punta del Este.",
    "expertise": "Terceiro ano do curso de audiovisual. Roteirista principal. “Sospechoso número siete” participou do laboratório DETOUR. “Flores exóticas” e “11 gritos en la oscuridad” foram apresentados à ACAU e chegaram ao júri em 2026. Escrevo ficção científica, fantasia, terror e ficção gótica.",
    "availableFor": "Escrita de roteiros",
    "answers": {
      "origin": "Quero homenagear os diferentes subgêneros do terror. “11 gritos en la oscuridad” reúne histórias de terror clássico em uma atmosfera gótica.",
      "craft": "Estou escrevendo os roteiros dos meus contos, por isso conheço de perto as tramas e os personagens.",
      "scene": "As cenas estão ao meu redor. Um dia, no elevador, minha mãe disse “Era só o que faltava, formigas no elevador!” Foi o ponto de partida para “Hormigas en el ascensor” e os contos seguintes.",
      "challenge": "O desafio foi unir dez histórias de terror muito diferentes por meio de um narrador. Meu interesse pela metaficção me levou por esse caminho até o longa.",
      "team": [
        "Eu me baseei na estrutura de “Twilight Zone” e “Creepshow”.",
        "Direção",
        "Roteiro"
      ],
      "next": "Em março de 2027 começo a escrever séries. É um formato que me atrai, talvez histórias policiais e de suspense.",
      "collaboration": "Gostaria de conhecer o trabalho de outros roteiristas e, se possível, escrever em dupla para ver se conseguimos um bom resultado. Não tenho preferências.",
      "support": "Procuro apoio financeiro, um produtor interessado no projeto e um diretor comprometido com o gênero de terror."
    }
  },
  "nl": {
    "intro": "‘11 gritos en la oscuridad’ is een avondvullende mozaïekfilm die via metafictie de regels van de klassieke horror doorbreekt. We volgen de verteller, een schrijfster, tijdens een beklemmende nacht. Elk verhaal dat ze schrijft wordt een op zichzelf staande korte film.",
    "body": "Mónica Marchesky werd in 1959 geboren in Salto, Uruguay. Ze is schrijfster, redacteur en scenarist. Ze publiceerde de verhalenbundels ‘Cabezas mojadas’ en ‘Sota de copas’, de roman ‘¿Has sido piadoso y bueno Francisco?’ en ‘Necrópolis de chatarra’. Ze volgde de filmworkshop van regisseur Gabriel Díaz aan het Ateneo de Montevideo. Datzelfde jaar werd haar scenario ‘Sospechoso número siete’ geselecteerd voor het DETOUR-lab. Ze nam deel aan de wedstrijd en de schrijfworkshop en zat in de jury voor korte films van CINEFEM in Punta del Este.",
    "expertise": "Derde jaar van de audiovisuele opleiding. Hoofdscenarist. Mijn scenario ‘Sospechoso número siete’ deed mee aan het DETOUR-lab. ‘Flores exóticas’ en ‘11 gritos en la oscuridad’ werden ingediend bij ACAU en bereikten in 2026 de jury. Ik schrijf sciencefiction, fantastische verhalen, horror en gothic fictie.",
    "availableFor": "Scenario’s schrijven",
    "answers": {
      "origin": "Met deze film wil ik de verschillende subgenres van horror eren. ‘11 gritos en la oscuridad’ verbindt klassieke horrorverhalen door een gotische sfeer.",
      "craft": "Ik bewerk nu mijn eigen verhalen tot scenario’s, dus ik ken de plots en personages uit de eerste hand.",
      "scene": "De scènes vind ik om me heen. In de lift zei mijn moeder eens ‘Dat ontbrak er nog aan, mieren in de lift!’ Zo ontstonden ‘Hormigas en el ascensor’ en de verhalen die volgden.",
      "challenge": "Ik moest tien heel verschillende horrorverhalen via één verteller verbinden. Mijn belangstelling voor metafictie wees me zo de weg naar een lange film.",
      "team": [
        "Ik heb me gebaseerd op de opbouw van ‘Twilight Zone’ en ‘Creepshow’.",
        "Regie",
        "Scenario"
      ],
      "next": "In maart 2027 begin ik series te schrijven. Dat format trekt me aan, misschien misdaad en suspense.",
      "collaboration": "Ik wil graag het werk van andere scenaristen leren kennen en liefst samen met iemand schrijven om te zien of we tot een goed resultaat komen. Ik heb geen bijzondere voorkeur.",
      "support": "Ik zoek financiële steun, een producent met belangstelling voor het project en een regisseur die zich voor het horrorgenre wil inzetten."
    }
  },
  "sv": {
    "intro": "”11 gritos en la oscuridad” är en episodfilm i långfilmsformat som med hjälp av metafiktion bryter mot den klassiska skräckens regler. Vi följer berättaren, en författare, genom en kvävande natt. Varje berättelse hon skriver blir en fristående kortfilm.",
    "body": "Mónica Marchesky föddes 1959 i Salto i Uruguay. Hon är författare, redaktör och manusförfattare. Hon har gett ut novellsamlingarna ”Cabezas mojadas” och ”Sota de copas”, romanen ”¿Has sido piadoso y bueno Francisco?” och ”Necrópolis de chatarra”. Hon deltog i regissören Gabriel Díaz filmverkstad på Ateneo de Montevideo. Samma år valdes hennes manus ”Sospechoso número siete” ut till DETOUR-labbet. Hon deltog i tävlingen och skrivverkstaden och satt i kortfilmsjuryn vid CINEFEM i Punta del Este.",
    "expertise": "Tredje året på en audiovisuell utbildning. Huvudförfattare. Mitt manus ”Sospechoso número siete” ingick i DETOUR-labbet. ”Flores exóticas” och ”11 gritos en la oscuridad” skickades till ACAU och nådde juryn 2026. Jag skriver science fiction, fantastik, skräck och gotisk fiktion.",
    "availableFor": "Manusförfattande",
    "answers": {
      "origin": "Med långfilmen vill jag hylla skräckens olika undergenrer. I ”11 gritos en la oscuridad” binds klassiska skräckberättelser samman av en gotisk stämning.",
      "craft": "Just nu skriver jag manus utifrån mina egna noveller, så jag känner intrigerna och rollfigurerna väl.",
      "scene": "Scenerna finns runt omkring mig. En dag i hissen sa min mamma ”Det var bara det som fattades, myror i hissen!” Så föddes ”Hormigas en el ascensor” och berättelserna som följde.",
      "challenge": "Utmaningen var att knyta ihop tio helt olika skräckberättelser genom en berättare. Mitt intresse för metafiktion ledde mig på den vägen fram till en långfilm.",
      "team": [
        "Jag utgick från strukturen i ”Twilight Zone” och ”Creepshow”.",
        "Regi",
        "Manus"
      ],
      "next": "I mars 2027 börjar jag skriva serier. Formatet lockar mig, kanske blir det kriminaldrama och spänning.",
      "collaboration": "Jag skulle gärna läsa andra manusförfattares verk och om möjligt skriva tillsammans med någon för att se om vi kan nå ett bra resultat. Jag har inga särskilda önskemål.",
      "support": "Jag söker ekonomiskt stöd, en producent som är intresserad av projektet och en regissör som brinner för skräckgenren."
    }
  },
  "cs": {
    "intro": "„11 gritos en la oscuridad“ je celovečerní povídkový film, který pomocí metafikce obrací naruby pravidla klasického hororu. Dusnou nocí nás provází vypravěčka, spisovatelka. Každý příběh, který napíše, se promění v samostatný krátký film.",
    "body": "Mónica Marchesky se narodila roku 1959 v uruguayském Saltu. Je spisovatelka, redaktorka a scenáristka. Vydala povídkové soubory „Cabezas mojadas“ a „Sota de copas“, román „¿Has sido piadoso y bueno Francisco?“ a „Necrópolis de chatarra“. Absolvovala filmovou dílnu režiséra Gabriela Díaze v Ateneo de Montevideo. Téhož roku byl její scénář „Sospechoso número siete“ vybrán do laboratoře DETOUR. Zúčastnila se soutěže i tvůrčí dílny a zasedala v porotě krátkých filmů CINEFEM v Punta del Este.",
    "expertise": "Třetí ročník audiovizuálního kurzu. Hlavní scenáristka. Můj scénář „Sospechoso número siete“ byl součástí laboratoře DETOUR. „Flores exóticas“ a „11 gritos en la oscuridad“ byly předloženy ACAU a v roce 2026 postoupily k porotě. Píšu sci-fi, fantastiku, horory a gotickou prózu.",
    "availableFor": "Psaní scénářů",
    "answers": {
      "origin": "Tímto filmem chci vzdát hold různým podžánrům hororu. „11 gritos en la oscuridad“ spojuje klasické hororové příběhy gotickou atmosférou.",
      "craft": "Právě píšu scénáře podle vlastních povídek, takže zápletky i postavy znám z první ruky.",
      "scene": "Scény jsou všude kolem mě. Jednou ve výtahu maminka řekla „To nám ještě scházelo, mravenci ve výtahu!“ Tak vznikla povídka „Hormigas en el ascensor“ a další příběhy.",
      "challenge": "Výzvou bylo propojit deset velmi odlišných hororových příběhů jedním vypravěčem. Zájem o metafikci mě touto cestou přivedl k celovečernímu filmu.",
      "team": [
        "Vycházela jsem ze struktury filmů „Twilight Zone“ a „Creepshow“.",
        "Režie",
        "Scénář"
      ],
      "next": "V březnu 2027 začnu psát seriály. Ten formát mě láká, možná půjde o detektivky a thrillery.",
      "collaboration": "Ráda bych poznala práci jiných scenáristů a pokud možno s někým psala ve dvojici, abychom zjistili, zda se nám podaří vytvořit něco dobrého. Nemám zvláštní preference.",
      "support": "Hledám finanční podporu, producenta se zájmem o projekt a režiséra oddaného hororovému žánru."
    }
  },
  "hu": {
    "intro": "A „11 gritos en la oscuridad” egész estés antológiafilm, amely a metafikció eszközeivel forgatja fel a klasszikus horror szabályait. Az elbeszélőt, egy írónőt követünk egy fojtogató éjszakán. Minden története önálló rövidfilmmé válik.",
    "body": "Mónica Marchesky 1959-ben született az uruguayi Saltóban. Író, szerkesztő és forgatókönyvíró. Megjelent a „Cabezas mojadas” és a „Sota de copas” című novelláskötete, a „¿Has sido piadoso y bueno Francisco?” című regénye és a „Necrópolis de chatarra”. Részt vett Gabriel Díaz rendező filmes műhelyében az Ateneo de Montevideóban. Ugyanabban az évben a „Sospechoso número siete” forgatókönyvét beválogatták a DETOUR műhelyébe. Részt vett a versenyen és az íróműhelyben, és tagja volt a Punta del Este-i CINEFEM rövidfilmes zsűrijének.",
    "expertise": "Az audiovizuális képzés harmadik éve. Vezető forgatókönyvíró. A „Sospechoso número siete” részt vett a DETOUR műhelyében. A „Flores exóticas” és a „11 gritos en la oscuridad” az ACAU-hoz került, majd 2026-ban a zsűri elé jutott. Sci-fit, fantasztikus, horror- és gótikus történeteket írok.",
    "availableFor": "Forgatókönyvírás",
    "answers": {
      "origin": "A filmmel a horror különböző alműfajai előtt szeretnék tisztelegni. A „11 gritos en la oscuridad” klasszikus horrortörténeteit a gótikus hangulat köti össze.",
      "craft": "Most a saját novelláimból írok forgatókönyvet, így első kézből ismerem a cselekményt és a szereplőket.",
      "scene": "A jelenetek körülöttem vannak. Egyszer a liftben anyám azt mondta „Már csak ez hiányzott, hangyák a liftben!” Ebből született a „Hormigas en el ascensor” és a későbbi történetek.",
      "challenge": "Tíz nagyon különböző horrortörténetet kellett egyetlen elbeszélő segítségével összefűznöm. A metafikció iránti érdeklődésem ezen az úton vezetett el a nagyjátékfilmig.",
      "team": [
        "A „Twilight Zone” és a „Creepshow” szerkezetéből indultam ki.",
        "Rendezte",
        "Írta"
      ],
      "next": "2027 márciusában kezdek sorozatokat írni. Vonz ez a forma, talán krimit és thrillert írok.",
      "collaboration": "Szeretném megismerni más forgatókönyvírók munkáját és lehetőleg valakivel közösen írni, hogy lássuk, mire jutunk együtt. Nincs különösebb megkötésem.",
      "support": "Anyagi támogatást, a projekt iránt érdeklődő producert és a horror iránt elkötelezett rendezőt keresek."
    }
  },
  "pl": {
    "intro": "„11 gritos en la oscuridad” to pełnometrażowy film nowelowy, który za pomocą metafikcji podważa reguły klasycznego horroru. Towarzyszymy narratorce, pisarce, podczas dusznej nocy. Każda napisana przez nią historia staje się samodzielnym krótkim filmem.",
    "body": "Mónica Marchesky urodziła się w 1959 roku w Salto w Urugwaju. Jest pisarką, redaktorką i scenarzystką. Wydała zbiory opowiadań „Cabezas mojadas” i „Sota de copas”, powieść „¿Has sido piadoso y bueno Francisco?” oraz „Necrópolis de chatarra”. Uczestniczyła w warsztatach filmowych reżysera Gabriela Díaza w Ateneo de Montevideo. W tym samym roku jej scenariusz „Sospechoso número siete” wybrano do laboratorium DETOUR. Wzięła udział w konkursie i warsztatach pisarskich oraz zasiadała w jury krótkich filmów CINEFEM w Punta del Este.",
    "expertise": "Trzeci rok kursu audiowizualnego. Główna scenarzystka. „Sospechoso número siete” uczestniczył w laboratorium DETOUR. „Flores exóticas” i „11 gritos en la oscuridad” zgłoszono do ACAU i w 2026 roku trafiły do jury. Piszę science fiction, fantastykę, horror i prozę gotycką.",
    "availableFor": "Pisanie scenariuszy",
    "answers": {
      "origin": "Tym filmem chcę oddać hołd różnym odmianom horroru. „11 gritos en la oscuridad” łączy klasyczne opowieści grozy gotycką atmosferą.",
      "craft": "Piszę teraz scenariusze na podstawie własnych opowiadań, więc znam fabułę i postacie z pierwszej ręki.",
      "scene": "Sceny znajduję wokół siebie. Kiedyś w windzie mama powiedziała „Tylko tego brakowało, mrówki w windzie!” Tak powstały „Hormigas en el ascensor” i kolejne opowiadania.",
      "challenge": "Wyzwaniem było połączenie dziesięciu bardzo różnych opowieści grozy głosem jednego narratora. Zainteresowanie metafikcją poprowadziło mnie tą drogą aż do pełnego metrażu.",
      "team": [
        "Wzorowałam się na strukturze filmów „Twilight Zone” i „Creepshow”.",
        "Reżyseria",
        "Scenariusz"
      ],
      "next": "W marcu 2027 roku zacznę pisać seriale. Pociąga mnie ten format, może będą to kryminały i thrillery.",
      "collaboration": "Chciałabym poznać twórczość innych scenarzystów i w miarę możliwości pisać z kimś w duecie, żeby zobaczyć, czy uda nam się stworzyć coś dobrego. Nie mam szczególnych preferencji.",
      "support": "Szukam wsparcia finansowego, producenta zainteresowanego projektem oraz reżysera oddanego konwencji horroru."
    }
  },
  "ru": {
    "intro": "«11 gritos en la oscuridad» — полнометражный киноальманах, в котором метапроза переворачивает правила классического ужаса. Мы следуем за рассказчицей, писательницей, сквозь удушливую ночь. Каждая её история превращается в самостоятельную короткометражку.",
    "body": "Mónica Marchesky родилась в 1959 году в Сальто, Уругвай. Писательница, редактор и сценаристка. Опубликовала сборники рассказов «Cabezas mojadas» и «Sota de copas», роман «¿Has sido piadoso y bueno Francisco?» и «Necrópolis de chatarra». Посещала киномастерскую режиссёра Габриэля Диаса в Ateneo de Montevideo. В том же году её сценарий «Sospechoso número siete» отобрали в лабораторию DETOUR. Участвовала в конкурсе и писательской мастерской, входила в жюри короткометражных фильмов CINEFEM в Пунта-дель-Эсте.",
    "expertise": "Третий год обучения на аудиовизуальном курсе. Ведущая сценаристка. Мой сценарий «Sospechoso número siete» участвовал в лаборатории DETOUR. «Flores exóticas» и «11 gritos en la oscuridad» были поданы в ACAU и дошли до жюри в 2026 году. Пишу научную фантастику, фантастическую и готическую прозу, ужасы.",
    "availableFor": "Написание сценариев",
    "answers": {
      "origin": "Этим фильмом я хочу отдать дань разным поджанрам ужасов. В «11 gritos en la oscuridad» классические истории ужасов объединены готической атмосферой.",
      "craft": "Сейчас я пишу сценарии по собственным рассказам, поэтому знаю сюжеты и героев из первых рук.",
      "scene": "Сцены окружают меня повсюду. Однажды мы с мамой ехали в лифте, и она сказала «Только этого не хватало, муравьи в лифте!» Так появились «Hormigas en el ascensor» и последующие рассказы.",
      "challenge": "Задача состояла в том, чтобы связать десять очень разных страшных историй с помощью одного рассказчика. Интерес к метапрозе привёл меня этим путём к полнометражному фильму.",
      "team": [
        "Я опиралась на структуру фильмов «Twilight Zone» и «Creepshow».",
        "Режиссура",
        "Сценарий"
      ],
      "next": "В марте 2027 года начну писать сериалы. Меня привлекает этот формат, возможно, это будут детективы и триллеры.",
      "collaboration": "Хочу познакомиться с работами других сценаристов и по возможности написать что-то в соавторстве, чтобы понять, получится ли у нас хорошая работа. Особых предпочтений нет.",
      "support": "Ищу финансовую поддержку, заинтересованного в проекте продюсера и режиссёра, преданного жанру ужасов."
    }
  },
  "uk": {
    "intro": "«11 gritos en la oscuridad» — повнометражний кіноальманах, що за допомогою метапрози перевертає правила класичного горору. Ми йдемо за оповідачкою, письменницею, крізь задушливу ніч. Кожна її історія стає самостійним короткометражним фільмом.",
    "body": "Mónica Marchesky народилася 1959 року в Сальто, Уругвай. Письменниця, редакторка й сценаристка. Видала збірки оповідань «Cabezas mojadas» і «Sota de copas», роман «¿Has sido piadoso y bueno Francisco?» та «Necrópolis de chatarra». Відвідувала кіномайстерню режисера Габріеля Діаса в Ateneo de Montevideo. Того ж року її сценарій «Sospechoso número siete» відібрали до лабораторії DETOUR. Брала участь у конкурсі та письменницькій майстерні, входила до журі короткометражних фільмів CINEFEM у Пунта-дель-Есте.",
    "expertise": "Третій рік навчання на аудіовізуальному курсі. Головна сценаристка. Мій сценарій «Sospechoso número siete» брав участь у лабораторії DETOUR. «Flores exóticas» та «11 gritos en la oscuridad» подали до ACAU, і 2026 року вони потрапили до журі. Пишу наукову фантастику, фантастичну й готичну прозу та горор.",
    "availableFor": "Написання сценаріїв",
    "answers": {
      "origin": "Цим фільмом я хочу віддати шану різним піджанрам горору. У «11 gritos en la oscuridad» класичні історії жахів поєднує готична атмосфера.",
      "craft": "Зараз я пишу сценарії за власними оповіданнями, тож добре знаю сюжети та персонажів.",
      "scene": "Сцени всюди навколо мене. Одного разу ми з мамою їхали в ліфті, і вона сказала «Тільки цього бракувало, мурахи в ліфті!» Так з’явилися «Hormigas en el ascensor» та наступні оповідання.",
      "challenge": "Треба було пов’язати десять дуже різних історій жахів через одного оповідача. Захоплення метапрозою привело мене цим шляхом до повнометражного фільму.",
      "team": [
        "Я спиралася на структуру фільмів «Twilight Zone» і «Creepshow».",
        "Режисура",
        "Сценарій"
      ],
      "next": "У березні 2027 року почну писати серіали. Мене приваблює цей формат, можливо, це будуть детективи й трилери.",
      "collaboration": "Хочу ознайомитися з роботами інших сценаристів і за можливості писати з кимось удвох, щоб побачити, чи вдасться створити щось хороше. Особливих уподобань не маю.",
      "support": "Шукаю фінансову підтримку, зацікавленого у проєкті продюсера й режисера, відданого жанру жахів."
    }
  },
  "tr": {
    "intro": "“11 gritos en la oscuridad”, üstkurmaca yoluyla klasik korkunun kurallarını altüst eden uzun metrajlı bir antoloji filmi. Boğucu bir gecede anlatıcımız olan bir yazarı izliyoruz. Yazdığı her öykü kendi içinde tamamlanan bir kısa filme dönüşüyor.",
    "body": "Mónica Marchesky 1959’da Uruguay’ın Salto kentinde doğdu. Yazar, editör ve senarist. “Cabezas mojadas” ve “Sota de copas” adlı öykü kitaplarını, “¿Has sido piadoso y bueno Francisco?” romanını ve “Necrópolis de chatarra”yı yayımladı. Ateneo de Montevideo’da yönetmen Gabriel Díaz’ın sinema atölyesine katıldı. Aynı yıl “Sospechoso número siete” senaryosu DETOUR laboratuvarına seçildi. Yarışmaya ve yazarlık atölyesine katıldı, Punta del Este’deki CINEFEM kısa film jürisinde yer aldı.",
    "expertise": "Görsel-işitsel eğitimin üçüncü yılı. Başsenarist. “Sospechoso número siete” senaryom DETOUR laboratuvarında yer aldı. ACAU’ya sunulan “Flores exóticas” ve “11 gritos en la oscuridad” 2026’da jüriye ulaştı. Bilimkurgu, fantastik, korku ve gotik kurgu yazıyorum.",
    "availableFor": "Senaryo yazımı",
    "answers": {
      "origin": "Bu uzun metrajlı filmle korkunun farklı alt türlerine saygı sunmak istiyorum. “11 gritos en la oscuridad” klasik korku öykülerini gotik bir atmosferde buluşturuyor.",
      "craft": "Şu anda kendi öykülerimi senaryolaştırıyorum, dolayısıyla olay örgülerini ve karakterleri yakından tanıyorum.",
      "scene": "Sahneler çevremde gizli. Bir gün asansörde annem “Bir bu eksikti, asansörde karıncalar!” dedi. “Hormigas en el ascensor” ve sonraki öyküler böyle doğdu.",
      "challenge": "Birbirinden çok farklı on korku öyküsünü tek bir anlatıcıyla birleştirmem gerekiyordu. Üstkurmacaya duyduğum ilgi beni bu yoldan uzun metrajlı filme götürdü.",
      "team": [
        "“Twilight Zone” ve “Creepshow”un yapısını temel aldım.",
        "Yönetmen",
        "Senaryo"
      ],
      "next": "Mart 2027’de dizi yazmaya başlayacağım. Bu format ilgimi çekiyor, belki polisiye ve gerilim türünde yazarım.",
      "collaboration": "Diğer senaristlerin çalışmalarını görmek ve mümkünse biriyle birlikte yazarak iyi bir sonuç elde edip edemeyeceğimizi görmek isterim. Özel bir tercihim yok.",
      "support": "Maddi destek, projeyle ilgilenen bir yapımcı ve korku türüne gönül vermiş bir yönetmen arıyorum."
    }
  },
  "zh-Hans": {
    "intro": "《11 gritos en la oscuridad》是一部由多个故事组成的恐怖长片，借助元小说手法颠覆经典恐怖片的规则。在一个令人窒息的夜晚，我们跟随讲述故事的女作家。她写下的每个故事都会变成一部独立的短片。",
    "body": "Mónica Marchesky 于1959年出生在乌拉圭萨尔托，是作家、编辑和编剧。她出版了短篇小说集《Cabezas mojadas》和《Sota de copas》、长篇小说《¿Has sido piadoso y bueno Francisco?》以及《Necrópolis de chatarra》。她在 Ateneo de Montevideo 参加了导演 Gabriel Díaz 主持的电影工作坊。同年，剧本《Sospechoso número siete》入选 DETOUR 实验室。她参加了比赛和写作工作坊，还在埃斯特角城的 CINEFEM 担任短片评委。",
    "expertise": "视听课程三年级，首席编剧。我的剧本《Sospechoso número siete》参加了 DETOUR 实验室。《Flores exóticas》和《11 gritos en la oscuridad》已提交至 ACAU，并于2026年进入评审环节。我创作科幻、奇幻、恐怖和哥特小说。",
    "availableFor": "剧本创作",
    "answers": {
      "origin": "我想用这部长片向恐怖片的各个分支致敬。《11 gritos en la oscuridad》用哥特氛围串联起多个经典恐怖故事。",
      "craft": "我正在把自己的短篇小说改编成剧本，所以对情节和人物都非常熟悉。",
      "scene": "这些场景就在我身边。有一次我和妈妈乘电梯，她说：“这下可好，电梯里还有蚂蚁！”这句话催生了《Hormigas en el ascensor》和后来的故事。",
      "challenge": "难点在于通过一个叙述者把十个迥然不同的恐怖故事串联起来。我对元小说的兴趣让我沿着这条路走下去，最终写成了长片。",
      "team": [
        "我借鉴了《Twilight Zone》和《Creepshow》的结构。",
        "导演",
        "编剧"
      ],
      "next": "2027年3月我将开始创作剧集。这种形式很吸引我，可能会写犯罪和悬疑题材。",
      "collaboration": "我想了解其他编剧的作品，如果有机会，也想和人合写，看看能否创作出好作品。我没有特别的偏好。",
      "support": "我在寻找资金支持、一位对项目感兴趣的制片人和一位愿意投入恐怖片创作的导演。"
    }
  },
  "ja": {
    "intro": "『11 gritos en la oscuridad』は、メタフィクションの手法で古典的なホラーの定石を覆す長編オムニバス映画です。息の詰まるような夜、語り手である女性作家を追います。彼女が書く物語はそれぞれ独立した短編映画になります。",
    "body": "Mónica Marchesky は1959年、ウルグアイのサルト生まれ。作家、編集者、脚本家。著書に短編集『Cabezas mojadas』『Sota de copas』、長編小説『¿Has sido piadoso y bueno Francisco?』、『Necrópolis de chatarra』があります。Ateneo de Montevideo で Gabriel Díaz 監督の映画ワークショップに参加。同年、脚本『Sospechoso número siete』が DETOUR ラボに選ばれました。コンテストと執筆ワークショップに参加し、プンタ・デル・エステの CINEFEM で短編部門の審査員を務めました。",
    "expertise": "映像コース3年目。メイン脚本家。脚本『Sospechoso número siete』は DETOUR ラボに参加しました。『Flores exóticas』と『11 gritos en la oscuridad』を ACAU に提出し、2026年に審査員のもとに届きました。SF、幻想文学、ホラー、ゴシック小説を書いています。",
    "availableFor": "脚本執筆",
    "answers": {
      "origin": "この長編でホラーのさまざまなサブジャンルに敬意を表したいと思っています。『11 gritos en la oscuridad』では、ゴシックな雰囲気が古典的な恐怖の物語を結びます。",
      "craft": "今は自分の短編小説を脚本にしているので、筋書きも登場人物もよく知っています。",
      "scene": "場面の種は身近にあります。ある日エレベーターで母が「まったく、今度はエレベーターにアリまでいる！」と言いました。これが『Hormigas en el ascensor』とその後の物語のきっかけでした。",
      "challenge": "まったく異なる十の恐怖の物語を、一人の語り手を通してつなぐことが課題でした。メタフィクションへの関心からその道を進み、長編にたどり着きました。",
      "team": [
        "『Twilight Zone』と『Creepshow』の構成を参考にしました。",
        "監督",
        "脚本"
      ],
      "next": "2027年3月から連続ドラマを書き始めます。形式に魅力を感じていて、犯罪ものやサスペンスになるかもしれません。",
      "collaboration": "ほかの脚本家の作品に触れ、できれば誰かと共同で書いて、良い作品に仕上げられるか試してみたいです。特に希望はありません。",
      "support": "資金面での支援、この企画に興味のあるプロデューサー、ホラーに情熱を注げる監督を探しています。"
    }
  },
  "ko": {
    "intro": "‘11 gritos en la oscuridad’는 메타픽션을 통해 고전 공포물의 규칙을 뒤집는 장편 옴니버스 영화입니다. 숨 막히는 밤, 화자인 여성 작가를 따라갑니다. 작가가 쓰는 이야기 하나하나가 독립된 단편 영화가 됩니다.",
    "body": "Mónica Marchesky는 1959년 우루과이 살토에서 태어난 작가이자 편집자, 시나리오 작가입니다. 단편집 ‘Cabezas mojadas’와 ‘Sota de copas’, 장편소설 ‘¿Has sido piadoso y bueno Francisco?’와 ‘Necrópolis de chatarra’를 출간했습니다. Ateneo de Montevideo에서 Gabriel Díaz 감독의 영화 워크숍에 참여했고 같은 해 시나리오 ‘Sospechoso número siete’가 DETOUR 랩에 선정됐습니다. 공모전과 집필 워크숍에 참가했으며 푼타델에스테의 CINEFEM에서 단편 심사위원을 맡았습니다.",
    "expertise": "영상 과정 3년 차, 메인 작가입니다. ‘Sospechoso número siete’ 시나리오로 DETOUR 랩에 참여했습니다. ‘Flores exóticas’와 ‘11 gritos en la oscuridad’를 ACAU에 제출했고 2026년 심사위원단에 전달됐습니다. SF, 판타지, 공포, 고딕 소설을 씁니다.",
    "availableFor": "시나리오 집필",
    "answers": {
      "origin": "이 장편 영화로 공포물의 다양한 하위 장르에 경의를 표하고 싶습니다. ‘11 gritos en la oscuridad’는 고딕 분위기로 고전적인 공포 이야기를 연결합니다.",
      "craft": "지금은 제 단편소설을 시나리오로 옮기는 중이라 줄거리와 인물을 누구보다 잘 알고 있습니다.",
      "scene": "장면은 제 주변에 있습니다. 어느 날 엘리베이터에서 어머니가 “이젠 엘리베이터에 개미까지 있네!”라고 하셨어요. 그 말이 ‘Hormigas en el ascensor’와 뒤이은 이야기의 출발점이 됐습니다.",
      "challenge": "전혀 다른 공포 이야기 열 편을 한 명의 화자로 연결하는 것이 과제였습니다. 메타픽션에 대한 관심을 따라가다 장편 영화에 이르렀습니다.",
      "team": [
        "‘Twilight Zone’과 ‘Creepshow’의 구성을 참고했습니다.",
        "감독",
        "각본"
      ],
      "next": "2027년 3월부터 시리즈 집필을 시작합니다. 이 형식에 끌려요. 범죄물이나 서스펜스가 될 것 같습니다.",
      "collaboration": "다른 작가들의 작품을 보고 가능하다면 함께 집필해 좋은 결과를 낼 수 있을지 알아보고 싶습니다. 특별히 선호하는 조건은 없습니다.",
      "support": "제작비 지원과 함께 이 프로젝트에 관심 있는 프로듀서, 공포 장르에 열정을 쏟을 감독을 찾고 있습니다."
    }
  },
  "ar": {
    "intro": "«11 gritos en la oscuridad» فيلم طويل يجمع حكايات تقلب قواعد الرعب الكلاسيكي عبر السرد الذي يتأمل فعل الكتابة نفسه. نتبع الراوية، وهي كاتبة تعيش ليلة خانقة. وتتحول كل قصة تكتبها إلى فيلم قصير مستقل.",
    "body": "وُلدت Mónica Marchesky عام 1959 في سالتو بأوروغواي. هي كاتبة ومحررة وكاتبة سيناريو. نشرت مجموعتي «Cabezas mojadas» و«Sota de copas» ورواية «¿Has sido piadoso y bueno Francisco?» وكتاب «Necrópolis de chatarra». شاركت في ورشة السينما التي أشرف عليها المخرج Gabriel Díaz في Ateneo de Montevideo. وفي العام نفسه اختير سيناريو «Sospechoso número siete» لمختبر DETOUR. شاركت في المسابقة وورشة الكتابة وكانت عضوة في لجنة تحكيم الأفلام القصيرة في CINEFEM في بونتا دل إستي.",
    "expertise": "في السنة الثالثة من دراسة الفنون السمعية البصرية. كاتبة السيناريو الرئيسية. شارك سيناريو «Sospechoso número siete» في مختبر DETOUR. قُدّم «Flores exóticas» و«11 gritos en la oscuridad» إلى ACAU ووصلا إلى لجنة التحكيم عام 2026. أكتب الخيال العلمي والفانتازيا والرعب والأدب القوطي.",
    "availableFor": "كتابة السيناريو",
    "answers": {
      "origin": "أريد بهذا الفيلم أن أحيّي مختلف أنواع الرعب. تجمع أجواء قوطية بين حكايات الرعب الكلاسيكي في «11 gritos en la oscuridad».",
      "craft": "أحوّل حاليًا قصصي القصيرة إلى سيناريوهات، ولذلك أعرف الحبكات والشخصيات عن قرب.",
      "scene": "المشاهد من حولي. ذات يوم كنت في المصعد مع أمي فقالت «هذا ما كان ينقصنا، نمل في المصعد!» ومن هنا جاءت «Hormigas en el ascensor» والقصص التي تلتها.",
      "challenge": "كان التحدي أن أربط عشر قصص رعب شديدة الاختلاف عبر راوٍ واحد. وقادني اهتمامي بالسرد الذي يتأمل ذاته في هذا الطريق حتى صار العمل فيلمًا طويلًا.",
      "team": [
        "استلهمت بنية «Twilight Zone» و«Creepshow».",
        "إخراج",
        "سيناريو"
      ],
      "next": "في مارس 2027 سأبدأ كتابة المسلسلات. يجذبني هذا القالب، وربما أكتب في الجريمة والتشويق.",
      "collaboration": "أودّ الاطلاع على أعمال كتّاب سيناريو آخرين، وإن أمكن أن أكتب مع أحدهم لنرى إن كان بوسعنا تقديم عمل جيد. ليس لدي تفضيل محدد.",
      "support": "أبحث عن دعم مالي ومنتج مهتم بالمشروع ومخرج ملتزم بأفلام الرعب."
    }
  },
  "sw": {
    "intro": "“11 gritos en la oscuridad” ni filamu ndefu ya visa vinavyopindua kanuni za hofu ya jadi kwa kutumia simulizi inayotafakari uandishi wenyewe. Tunamfuata msimulizi wetu, mwandishi, katika usiku wenye hali ya kubana pumzi. Kila hadithi anayoandika inakuwa filamu fupi inayojitegemea.",
    "body": "Mónica Marchesky alizaliwa mwaka 1959 huko Salto, Uruguay. Ni mwandishi, mhariri na mwandishi wa miswada ya filamu. Amechapisha mikusanyo ya hadithi “Cabezas mojadas” na “Sota de copas”, riwaya “¿Has sido piadoso y bueno Francisco?” na “Necrópolis de chatarra”. Alishiriki katika warsha ya filamu ya mwongozaji Gabriel Díaz katika Ateneo de Montevideo. Mwaka huohuo mswada wake “Sospechoso número siete” ulichaguliwa kwa maabara ya DETOUR. Alishiriki katika shindano na warsha ya uandishi na alikuwa mjumbe wa jopo la waamuzi wa filamu fupi la CINEFEM huko Punta del Este.",
    "expertise": "Mwaka wa tatu wa masomo ya sauti na picha. Mwandishi mkuu wa mswada. “Sospechoso número siete” ilishiriki katika maabara ya DETOUR. “Flores exóticas” na “11 gritos en la oscuridad” ziliwasilishwa kwa ACAU na kufikia jopo la waamuzi mwaka 2026. Ninaandika hadithi za sayansi bunifu, fantasia, hofu na fasihi ya Kigothiki.",
    "availableFor": "Uandishi wa miswada ya filamu",
    "answers": {
      "origin": "Ninataka kuheshimu aina mbalimbali za filamu za hofu. Katika “11 gritos en la oscuridad” hali ya Kigothiki inaunganisha visa vya hofu ya jadi.",
      "craft": "Kwa sasa ninaandika miswada ya filamu kutokana na hadithi zangu, hivyo ninajua visa na wahusika kwa undani.",
      "scene": "Matukio yako karibu nami. Siku moja nikiwa kwenye lifti na mama yangu alisema “Hili tu ndilo lililobaki, siafu kwenye lifti!” Hapo ndipo “Hormigas en el ascensor” na hadithi zilizofuata zilipoanzia.",
      "challenge": "Changamoto ilikuwa kuunganisha hadithi kumi za hofu tofauti sana kupitia msimulizi mmoja. Kuvutiwa kwangu na simulizi inayotafakari uandishi kuliniongoza hadi kwenye filamu ndefu.",
      "team": [
        "Nilifuata muundo wa “Twilight Zone” na “Creepshow”.",
        "Uongozaji",
        "Mswada"
      ],
      "next": "Machi 2027 nitaanza kuandika tamthilia za mfululizo. Ninavutiwa na muundo huu, labda nitaandika kuhusu uhalifu na taharuki.",
      "collaboration": "Ningependa kusoma kazi za waandishi wengine wa miswada na ikiwezekana kuandika na mwenzangu ili tuone kama tunaweza kupata matokeo mazuri. Sina upendeleo maalumu.",
      "support": "Natafuta msaada wa kifedha, mtayarishaji anayevutiwa na mradi na mwongozaji mwenye ari ya kutengeneza filamu za hofu."
    }
  },
  "hi": {
    "intro": "“11 gritos en la oscuridad” कई कहानियों से बनी एक फ़ीचर फ़िल्म है। कहानी लिखने की प्रक्रिया को कहानी का हिस्सा बनाकर यह पारंपरिक हॉरर के नियम तोड़ती है। एक घुटन भरी रात में हम कथावाचक का साथ देते हैं, जो एक लेखिका है। उसकी हर कहानी एक स्वतंत्र लघु फ़िल्म बन जाती है।",
    "body": "Mónica Marchesky का जन्म 1959 में साल्टो, उरुग्वे में हुआ। वे लेखिका, संपादक और पटकथा लेखिका हैं। उनकी प्रकाशित कृतियों में कहानी संग्रह “Cabezas mojadas” और “Sota de copas”, उपन्यास “¿Has sido piadoso y bueno Francisco?” और “Necrópolis de chatarra” शामिल हैं। उन्होंने Ateneo de Montevideo में निर्देशक Gabriel Díaz की फ़िल्म कार्यशाला में भाग लिया। उसी वर्ष उनकी पटकथा “Sospechoso número siete” को DETOUR लैब के लिए चुना गया। उन्होंने प्रतियोगिता और लेखन कार्यशाला में भाग लिया और पुंटा डेल एस्ते में CINEFEM की लघु फ़िल्म जूरी की सदस्य रहीं।",
    "expertise": "दृश्य-श्रव्य पाठ्यक्रम का तीसरा वर्ष। मुख्य पटकथा लेखिका। मेरी पटकथा “Sospechoso número siete” DETOUR लैब में शामिल हुई। “Flores exóticas” और “11 gritos en la oscuridad” को ACAU में भेजा गया और 2026 में वे जूरी तक पहुँचीं। मैं विज्ञान कथा, फ़ैंटेसी, हॉरर और गॉथिक साहित्य लिखती हूँ।",
    "availableFor": "पटकथा लेखन",
    "answers": {
      "origin": "इस फ़िल्म के ज़रिए मैं हॉरर की अलग-अलग उपशैलियों को सम्मान देना चाहती हूँ। “11 gritos en la oscuridad” में एक गॉथिक माहौल पारंपरिक डरावनी कहानियों को जोड़ता है।",
      "craft": "अभी मैं अपनी कहानियों की पटकथाएँ लिख रही हूँ, इसलिए कथानक और पात्रों को बहुत अच्छी तरह जानती हूँ।",
      "scene": "दृश्य मेरे आसपास ही हैं। एक दिन लिफ़्ट में माँ बोलीं, “बस इसी की कमी थी, लिफ़्ट में चींटियाँ!” यहीं से “Hormigas en el ascensor” और बाद की कहानियाँ शुरू हुईं।",
      "challenge": "चुनौती थी दस बिल्कुल अलग डरावनी कहानियों को एक कथावाचक के ज़रिए जोड़ना। मेटाफ़िक्शन में मेरी दिलचस्पी मुझे इसी रास्ते फ़ीचर फ़िल्म तक ले गई।",
      "team": [
        "मैंने “Twilight Zone” और “Creepshow” की संरचना से प्रेरणा ली।",
        "निर्देशन",
        "पटकथा"
      ],
      "next": "मार्च 2027 में मैं सीरीज़ लिखना शुरू करूँगी। यह प्रारूप मुझे आकर्षित करता है, शायद अपराध और रहस्य पर लिखूँ।",
      "collaboration": "मैं दूसरे पटकथा लेखकों का काम देखना और संभव हो तो किसी के साथ मिलकर लिखना चाहती हूँ, ताकि देखें कि हम कितना अच्छा काम कर सकते हैं। मेरी कोई ख़ास पसंद नहीं है।",
      "support": "मुझे आर्थिक सहायता, इस परियोजना में रुचि रखने वाले निर्माता और हॉरर के लिए समर्पित निर्देशक की तलाश है।"
    }
  },
  "ta": {
    "intro": "“11 gritos en la oscuridad” பல கதைகளை இணைக்கும் முழுநீளத் திரைப்படம். கதை எழுதுவதையே கதையின் ஒரு பகுதியாக்கி, மரபான திகில் படங்களின் விதிகளை இது புரட்டிப் போடுகிறது. மூச்சுத் திணற வைக்கும் ஓர் இரவில் கதைசொல்லியான எழுத்தாளரைப் பின்தொடர்கிறோம். அவர் எழுதும் ஒவ்வொரு கதையும் தனிக் குறும்படமாகிறது.",
    "body": "Mónica Marchesky 1959 இல் உருகுவேயின் சால்டோவில் பிறந்தவர். எழுத்தாளர், பதிப்பாசிரியர், திரைக்கதை ஆசிரியர். “Cabezas mojadas”, “Sota de copas” ஆகிய சிறுகதைத் தொகுப்புகள், “¿Has sido piadoso y bueno Francisco?” நாவல் மற்றும் “Necrópolis de chatarra” ஆகியவற்றை வெளியிட்டுள்ளார். Ateneo de Montevideo இல் இயக்குநர் Gabriel Díaz நடத்திய திரைப்படப் பட்டறையில் பங்கேற்றார். அதே ஆண்டு அவரது “Sospechoso número siete” திரைக்கதை DETOUR ஆய்வகத்திற்குத் தேர்வானது. போட்டியிலும் எழுத்துப் பட்டறையிலும் பங்கேற்றார். புன்டா டெல் எஸ்தே நகரில் CINEFEM குறும்பட நடுவர் குழுவில் இருந்தார்.",
    "expertise": "ஒலி ஒளிப் படிப்பில் மூன்றாம் ஆண்டு. முதன்மைத் திரைக்கதை ஆசிரியர். எனது “Sospechoso número siete” திரைக்கதை DETOUR ஆய்வகத்தில் இடம்பெற்றது. ACAUக்கு அனுப்பிய “Flores exóticas”, “11 gritos en la oscuridad” ஆகியவை 2026 இல் நடுவர் குழுவைச் சென்றடைந்தன. அறிவியல் புனைவு, கற்பனை, திகில், கோதிக் கதைகளை எழுதுகிறேன்.",
    "availableFor": "திரைக்கதை எழுதுதல்",
    "answers": {
      "origin": "திகில் படங்களின் பல்வேறு பிரிவுகளுக்கு இத்திரைப்படம் மூலம் மரியாதை செலுத்த விரும்புகிறேன். “11 gritos en la oscuridad” படத்தில் கோதிக் சூழல் மரபான திகில் கதைகளை இணைக்கிறது.",
      "craft": "இப்போது என் சிறுகதைகளுக்கே திரைக்கதை எழுதுவதால் கதைப்பின்னலையும் கதாபாத்திரங்களையும் நேரடியாக அறிவேன்.",
      "scene": "காட்சிகள் என்னைச் சுற்றியே உள்ளன. ஒருநாள் மின்தூக்கியில் அம்மா “இது ஒன்றுதான் குறை, மின்தூக்கியில் எறும்புகள்!” என்றார். அதுவே “Hormigas en el ascensor” மற்றும் அடுத்தடுத்த கதைகளுக்குத் தொடக்கம்.",
      "challenge": "மிகவும் வேறுபட்ட பத்து திகில் கதைகளை ஒரு கதைசொல்லி மூலம் இணைப்பதே சவால். புனைவைப் பற்றிய புனைவில் எனக்கிருந்த ஆர்வம் இந்த வழியில் முழுநீளப் படத்திற்கு இட்டுச் சென்றது.",
      "team": [
        "“Twilight Zone”, “Creepshow” ஆகியவற்றின் அமைப்பை அடிப்படையாகக் கொண்டேன்.",
        "இயக்கம்",
        "திரைக்கதை"
      ],
      "next": "2027 மார்ச்சில் தொடர்கள் எழுதத் தொடங்குவேன். இந்த வடிவம் என்னைக் கவர்கிறது. குற்றம், மர்மம் சார்ந்த கதைகளாக இருக்கலாம்.",
      "collaboration": "மற்ற திரைக்கதை ஆசிரியர்களின் படைப்புகளை அறியவும், முடிந்தால் ஒருவருடன் சேர்ந்து எழுதி நல்ல படைப்பை உருவாக்க முடியுமா எனப் பார்க்கவும் விரும்புகிறேன். குறிப்பிட்ட விருப்பம் எதுவுமில்லை.",
      "support": "நிதியுதவி, திட்டத்தில் ஆர்வமுள்ள தயாரிப்பாளர் மற்றும் திகில் படங்களில் அர்ப்பணிப்புள்ள இயக்குநரைத் தேடுகிறேன்."
    }
  },
  "te": {
    "intro": "“11 gritos en la oscuridad” అనేక కథలతో కూడిన పూర్తి నిడివి చిత్రం. కథ రాయడాన్నే కథలో భాగం చేస్తూ సంప్రదాయ భయానక చిత్రాల నియమాలను తలకిందులు చేస్తుంది. ఊపిరాడని ఓ రాత్రి కథ చెబుతున్న రచయిత్రిని మనం అనుసరిస్తాం. ఆమె రాసే ప్రతి కథా స్వతంత్ర లఘుచిత్రంగా మారుతుంది.",
    "body": "Mónica Marchesky 1959లో ఉరుగ్వేలోని సాల్టోలో జన్మించారు. ఆమె రచయిత్రి, సంపాదకురాలు, స్క్రీన్‌ప్లే రచయిత్రి. “Cabezas mojadas”, “Sota de copas” కథా సంకలనాలు, “¿Has sido piadoso y bueno Francisco?” నవల, “Necrópolis de chatarra” ప్రచురించారు. Ateneo de Montevideoలో దర్శకుడు Gabriel Díaz నిర్వహించిన సినిమా శిక్షణ శిబిరంలో పాల్గొన్నారు. అదే ఏడాది ఆమె స్క్రీన్‌ప్లే “Sospechoso número siete” DETOUR ల్యాబ్‌కు ఎంపికైంది. పోటీలోనూ రచనా శిబిరంలోనూ పాల్గొన్నారు. పుంటా డెల్ ఎస్తేలో CINEFEM లఘుచిత్రాల న్యాయనిర్ణేతగా పనిచేశారు.",
    "expertise": "దృశ్యశ్రవణ కోర్సులో మూడో సంవత్సరం. ప్రధాన స్క్రీన్‌ప్లే రచయిత్రిని. నా “Sospechoso número siete” స్క్రీన్‌ప్లే DETOUR ల్యాబ్‌లో భాగమైంది. ACAUకు సమర్పించిన “Flores exóticas”, “11 gritos en la oscuridad” 2026లో న్యాయనిర్ణేతల దశకు చేరాయి. సైన్స్ ఫిక్షన్, ఫాంటసీ, హారర్, గోతిక్ కథలు రాస్తాను.",
    "availableFor": "స్క్రీన్‌ప్లే రచన",
    "answers": {
      "origin": "ఈ సినిమాతో భయానక చిత్రాల్లోని వివిధ ఉపశైలులకు నివాళి అర్పించాలనుకుంటున్నాను. “11 gritos en la oscuridad”లో సంప్రదాయ భయానక కథలను గోతిక్ వాతావరణం కలుపుతుంది.",
      "craft": "ఇప్పుడు నా సొంత కథలకే స్క్రీన్‌ప్లే రాస్తున్నాను కాబట్టి కథాంశాలు, పాత్రలు నాకు బాగా తెలుసు.",
      "scene": "సన్నివేశాలు నా చుట్టూనే ఉన్నాయి. ఒకరోజు లిఫ్టులో అమ్మ “ఇదొక్కటే తక్కువ, లిఫ్టులో చీమలు!” అన్నారు. అదే “Hormigas en el ascensor”కు, ఆ తర్వాతి కథలకు ప్రేరణ.",
      "challenge": "చాలా భిన్నమైన పది భయానక కథలను ఒక కథకుడి ద్వారా కలపడం సవాలు. మెటాఫిక్షన్‌పై ఆసక్తి నన్ను ఆ దారిలో పూర్తి నిడివి చిత్రం వరకు తీసుకెళ్లింది.",
      "team": [
        "“Twilight Zone”, “Creepshow” నిర్మాణ శైలిని ఆధారంగా తీసుకున్నాను.",
        "దర్శకత్వం",
        "స్క్రీన్‌ప్లే"
      ],
      "next": "2027 మార్చిలో సిరీస్‌లు రాయడం మొదలుపెడతాను. ఈ రూపం నన్ను ఆకట్టుకుంటుంది. బహుశా నేరం, ఉత్కంఠతో కూడిన కథలు రాస్తాను.",
      "collaboration": "ఇతర స్క్రీన్‌ప్లే రచయితల పనిని చూడాలని, వీలైతే మరొకరితో కలిసి రాసి మంచి ఫలితం వస్తుందేమో చూడాలని ఉంది. ప్రత్యేక ప్రాధాన్యాలేవీ లేవు.",
      "support": "ఆర్థిక సహాయం, ఈ ప్రాజెక్టుపై ఆసక్తి ఉన్న నిర్మాత, భయానక చిత్రాలకు అంకితమైన దర్శకుడి కోసం చూస్తున్నాను."
    }
  }
} satisfies Record<Exclude<AppLocale,"es"|"nl-BE">,Copy>;

export const gritos = {
  id: "12b46f47-c2b6-4f5a-95ff-ab766eaa79e3",
  publishedAt: "2026-12-29T13:28:30.152762+00:00",
  original: "es" as const,
  read(locale: AppLocale) {
    if(locale==="es") return;
    const edition=versions[locale==="nl-BE" ? "nl" : locale];
    const [inspiration,direction,script]=edition.answers.team;
    const team=[
      inspiration,
      "Twilight Zone",
      direction+" · John Landis, Steven Spielberg, Joe Dante, George Miller",
      script+" · Richard Matheson, John Landis, Melissa Mathison, George Clayton Johnson, Jerome Bixby, Robert Garland",
      "Creepshow",
      direction+" · George A. Romero",
      script+" · Stephen King",
    ].join("\n");
    return {...edition,answers:{...edition.answers,team}};
  }
};
