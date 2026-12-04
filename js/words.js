// Answer lists for CloseWord. Anything not 5 letters long is filtered out automatically.
const EN = `
apple beach brain bread brush chair chest clock cloud dance diary drink earth feast field fruit glass grape green ghost heart
honey horse house juice light lemon melon money mouse music night ocean party pizza plant radio river salad sheep shirt smile
snake space spoon storm sugar table tiger toast train water whale world write zebra angel blush candy charm dream faith flame
flirt happy bloom sweet peach cream berry cocoa latte movie sunny bunny puppy kitty teddy hello adore amber apron arrow award
bacon badge baker basil berry bench bingo birch black blank blend blind block bloom board boost bound brave bride brook brown
buddy cabin camel candle canoe caper cargo carry chalk charm cheek cheer chess chick chili chips choir cider cinema climb clover
coast comet coral couch cover crane crown crust daisy dairy delta denim dough dozen drama dress dusty eagle elbow ember empty
enjoy entry event extra fairy fancy ferry fiber flask float flock floor flour flute focus forest frame fresh frost funny giant
gift globe glove glow grace grain grand grass gravy guard guess guest guide habit hatch hazel hobby hotel humor igloo image
irony ivory jelly jewel joker jolly kayak kebab knife koala label laser laugh layer leafy lemon level lilac linen lions lodge
loyal lucky lunar lunch magic mango maple march marry match mayor medal metal mirth model molly month moose mossy motor mount
muffin naive nanny navel nerdy nest noble noise north novel nurse nutty oasis olive omega onion opera orbit otter outer owner
paint panda paper pasta patch pearl pecan penny piano pilot pinky pixel plaza plum poems polar poppy pouch power press pride
prize proud quack queen quiet quilt raven ready relax rider robin rocky roses round royal ruby rugby salsa sandy sauce scarf
scene scout shade shell shine shore silly skate skirt slice sloth smart smoky snack sneak socks solar sound south spark spice
spicy spike spray squad stage stamp stars steam stone stool story straw sunny swing sword syrup taste teach thumb tiara toffee
tooth topaz torch towel tower toys trail treat trick trust tulip tutor twirl uncle unity usual valid valley vapor velvet video
vinyl violet visit vivid vocal voice wagon waltz watch wheat wheel whisk witty woman women world worth yacht yummy zesty
`;
const PL = `
żabka kwiat serce lampa miska kotek mleko ławka rybka torty pizza chleb masło obiad deser kubek łyżka półka szafa łóżko dywan
drzwi ogród trawa niebo burza wiatr zimno morze plaża rzeka wyspa ulica droga rower bilet torba pióro farba obraz teatr bęben
radio zegar ekran klucz zamek skarb złoto perła kolor biały żółty szary kotka krowa konik kogut lisek zając orzeł motyl pająk
małpa panda rekin homar bułka jajko mięso kasza burak groch banan melon arbuz mango tarta wafel lizak kakao kefir omlet sushi
tosty córka wujek dzień ranek praca nauka sport piłka kości karta lalka balon tęcza ogień śnieg bluza pasek mydło wanna fotel
kocyk taras brama sklep rynek wieża hotel pokój salon winda pilot aktor czary magia bajka anioł nosek oczko uszko nóżka głowa
włosy broda palec plecy ramię język skóra słowo cyfra punkt linia kółko prawo start medal flaga świat zorza skała bagno łódka
kajak urlop album dobro zgoda humor cisza hałas tango salsa disco scena grosz złoty kupon serek pączki jagoda maliny wiśnie
gruby chudy mądry miły
`;
const clean = s => [...new Set(s.split(/\s+/).map(w => w.trim().toLowerCase().normalize('NFC')).filter(w => [...w].length === 5 && /^\p{L}+$/u.test(w)))];
export const WORDS = { en: clean(EN), pl: clean(PL) };
export const ALPHABET = {
  en: 'abcdefghijklmnopqrstuvwxyz',
  pl: 'aąbcćdeęfghijklłmnńoóprsśtuwyzźżqvx'
};
export const KEYBOARD = {
  en: ['qwertyuiop', 'asdfghjkl', '⏎zxcvbnm⌫'],
  pl: ['ąćęłńóśźż', 'qwertyuiop', 'asdfghjkl', '⏎zxcvbnm⌫']
};
