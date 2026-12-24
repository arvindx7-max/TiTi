/* TiTi built-in catalogue: neutral starter data. Anything personal lives only in the browser on the user's device. */
'use strict';

var SECTIONS = [
  ['veg', 'Vegetables', 'tomatoes'], ['fruit', 'Fruits', 'apples'], ['dairy', 'Dairy & eggs', 'milk'],
  ['meat', 'Meat & fish', 'chicken'], ['bakery', 'Bakery', 'bread'], ['pantry', 'Pantry & spices', 'rice'], ['snacks', 'Snacks & sweets', 'pretzel'],
  ['frozen', 'Frozen', 'ice-cream'], ['drinks', 'Drinks', 'orange-juice'], ['liquor', 'Liquor', 'red-wine'], ['baby', 'Baby', 'diapers'], ['care', 'Personal care', 'toothpaste'],
  ['household', 'Household', 'sponges'], ['other', 'Other', 'generic-basket']
];

// Pastel tile tints, cycled for sections added later: [light bg, light border, dark bg, dark border]
var TINTS = [
  ['#E6F0D8', '#C9DDB4', '#37481E', '#5C7934'], ['#FCE5DC', '#F2C6B4', '#482A1E', '#794834'], ['#ECEFEA', '#D3D9D0', '#2F481E', '#507934'],
  ['#FCE3D6', '#F1C2AB', '#482C1E', '#794C34'], ['#FCEBD3', '#F0D1A3', '#48371E', '#795D34'], ['#FBEECB', '#EDD796', '#483D1E', '#796734'],
  ['#E3EDF4', '#C3D5E3', '#1E3748', '#345D79'], ['#FDEBD5', '#F3CC9E', '#48351E', '#795A34'], ['#F8E3E4', '#ECC3C6', '#481E20', '#793437'], ['#E2F1F0', '#BFDCDA', '#1E4846', '#347975'],
  ['#FAF1D9', '#EADCAE', '#483D1E', '#796634'], ['#EFE6F4', '#D9C8E4', '#391E48', '#613479']
];

// id, display name, section, note, search aliases (German words)
var ITEMS = [
  ['tomatoes', 'Tomatoes', 'veg', '', 'tomaten'], ['onions', 'Onions', 'veg', '', 'zwiebeln'], ['potatoes', 'Potatoes', 'veg', '', 'kartoffeln'],
  ['coriander', 'Coriander', 'veg', '', 'koriander'], ['cucumber', 'Cucumber', 'veg', '', 'gurke'], ['broccoli', 'Broccoli', 'veg', '', 'brokkoli'],
  ['lettuce', 'Lettuce', 'veg', '', 'salat'], ['garlic', 'Garlic', 'veg', '', 'knoblauch'], ['ginger', 'Ginger', 'veg', '', 'ingwer'],
  ['capsicum', 'Capsicum', 'veg', '', 'paprika'], ['mushrooms', 'Mushrooms', 'veg', '', 'pilze champignons'], ['green-chilli', 'Green chilli', 'veg', '', 'chili'],
  ['carrots', 'Carrots', 'veg', '', 'karotten moehren'], ['cauliflower', 'Cauliflower', 'veg', '', 'blumenkohl'], ['spinach', 'Spinach', 'veg', '', 'spinat'],
  ['zucchini', 'Zucchini', 'veg', '', ''], ['aubergine', 'Aubergine', 'veg', '', 'brinjal eggplant'], ['cabbage', 'Cabbage', 'veg', '', 'kohl'],
  ['sweet-potato', 'Sweet potato', 'veg', '', 'suesskartoffel'], ['spring-onions', 'Spring onions', 'veg', '', 'fruehlingszwiebeln'], ['beetroot', 'Beetroot', 'veg', '', 'rote bete'],
  ['corn', 'Corn', 'veg', '', 'mais'], ['peas-pod', 'Peas in pod', 'veg', '', 'erbsen'], ['green-beans', 'Green beans', 'veg', '', 'bohnen beans'],
  ['mint', 'Mint', 'veg', '', 'minze'], ['soup-vegetables', 'Soup vegetables', 'veg', '', 'suppengruen'], ['mixed-vegetables', 'Mixed vegetables', 'veg', '', 'gemuese'],
  ['bananas', 'Bananas', 'fruit', '', 'bananen'], ['avocado', 'Avocado', 'fruit', '', ''], ['raspberries', 'Raspberries', 'fruit', 'or other berries', 'himbeeren berries'],
  ['blueberries', 'Blueberries', 'fruit', '', 'heidelbeeren berries'], ['apples', 'Apples', 'fruit', '', 'aepfel apfel'], ['lemons', 'Lemons', 'fruit', '', 'zitronen'],
  ['oranges', 'Oranges', 'fruit', '', 'orangen'], ['grapes', 'Grapes', 'fruit', '', 'trauben'], ['strawberries', 'Strawberries', 'fruit', '', 'erdbeeren berries'],
  ['mango', 'Mango', 'fruit', '', ''], ['pineapple', 'Pineapple', 'fruit', '', 'ananas'], ['pears', 'Pears', 'fruit', '', 'birnen'],
  ['milk', 'Milk', 'dairy', '', 'milch'], ['eggs', 'Eggs', 'dairy', '', 'eier'], ['butter', 'Butter', 'dairy', '', ''], ['yogurt', 'Yogurt', 'dairy', '', 'joghurt curd'],
  ['cheese-slices', 'Cheese slices', 'dairy', '', 'kaese'], ['mozzarella', 'Mozzarella', 'dairy', '', ''], ['cream', 'Cream', 'dairy', '', 'sahne'],
  ['paneer', 'Paneer', 'dairy', '', ''], ['cream-cheese', 'Cream cheese', 'dairy', '', 'frischkaese'], ['parmesan', 'Parmesan', 'dairy', '', ''],
  ['cottage-cheese', 'Cottage cheese', 'dairy', '', 'koernerfrischkaese'], ['plant-milk', 'Plant milk', 'dairy', '', 'hafermilch'], ['sour-cream', 'Sour cream', 'dairy', '', 'schmand'],
  ['cheddar', 'Grated cheddar', 'dairy', '', 'kaese'],
  ['chicken', 'Chicken', 'meat', '', 'haehnchen huhn'], ['chicken-mince', 'Chicken mince', 'meat', 'for patties', 'hackfleisch'], ['fish-fillet', 'Fish fillet', 'meat', '', 'fisch'],
  ['prawns', 'Prawns', 'meat', '', 'garnelen'], ['salmon', 'Salmon', 'meat', '', 'lachs'], ['minced-beef', 'Minced beef', 'meat', '', 'hackfleisch rinderhack'],
  ['sausages', 'Sausages', 'meat', '', 'wurst'], ['bacon', 'Bacon', 'meat', '', 'speck'], ['ham', 'Ham', 'meat', '', 'schinken'], ['turkey', 'Turkey', 'meat', '', 'pute'],
  ['tuna', 'Tuna', 'meat', '', 'thunfisch'], ['lamb-chops', 'Lamb chops', 'meat', '', 'lamm'],
  ['bread', 'Bread', 'bakery', '', 'brot'], ['burger-buns', 'Burger buns', 'bakery', '', 'brioche'], ['pizza-base', 'Pizza base', 'bakery', '', 'pizzateig'],
  ['baguette', 'Baguette', 'bakery', '', ''], ['croissant', 'Croissant', 'bakery', '', ''], ['rolls', 'Bread rolls', 'bakery', '', 'broetchen'], ['toast', 'Toast', 'bakery', '', ''],
  ['wraps', 'Wraps', 'bakery', '', 'tortilla'], ['pita', 'Pita', 'bakery', '', ''], ['naan', 'Naan', 'bakery', '', ''], ['pretzel', 'Pretzel', 'bakery', '', 'brezel'],
  ['cake', 'Cake', 'bakery', '', 'kuchen'], ['chapati', 'Chapati', 'bakery', '', 'chapathi roti'], ['corn-tortillas', 'Corn tortillas', 'bakery', '', 'tortilla'],
  ['waffles', 'Waffles', 'bakery', '', 'waffeln'],
  ['rice', 'Rice', 'pantry', '', 'reis'], ['wheat-flour', 'Wheat flour', 'pantry', '', 'mehl atta'], ['all-purpose-flour', 'All-purpose flour', 'pantry', '', 'mehl maida'],
  ['yeast', 'Yeast', 'pantry', '', 'hefe'], ['sugar', 'Sugar', 'pantry', '', 'zucker'], ['salt', 'Salt', 'pantry', '', 'salz'], ['sunflower-oil', 'Sunflower oil', 'pantry', '', 'sonnenblumenoel oel'],
  ['olive-oil', 'Olive oil', 'pantry', '', 'olivenoel oel'], ['penne', 'Pasta', 'pantry', '', 'nudeln penne'], ['pizza-sauce', 'Pizza sauce', 'pantry', '', 'tomatensauce'],
  ['burger-sauce', 'Burger sauce', 'pantry', '', ''], ['peppercorns', 'Pepper', 'pantry', '', 'pfeffer'], ['chilli-powder', 'Chilli powder', 'pantry', '', 'chilipulver gewuerz spice'],
  ['sesame', 'Sesame seeds', 'pantry', '', 'sesam'], ['coconut-milk', 'Coconut milk', 'pantry', '', 'kokosmilch'], ['oats', 'Oats', 'pantry', '', 'haferflocken'],
  ['lentils', 'Lentils', 'pantry', '', 'linsen dal'], ['chickpeas', 'Chickpeas', 'pantry', '', 'kichererbsen'], ['honey', 'Honey', 'pantry', '', 'honig'], ['jam', 'Jam', 'pantry', '', 'marmelade'],
  ['peanut-butter', 'Peanut butter', 'pantry', '', 'erdnussbutter'], ['tomato-puree', 'Tomato puree', 'pantry', '', 'tomatenmark'], ['noodles', 'Noodles', 'pantry', '', 'nudeln'],
  ['cereal', 'Cereal', 'pantry', '', 'cornflakes'], ['hummus', 'Hummus', 'pantry', '', 'humus'], ['lemon-juice', 'Lemon juice', 'pantry', '', 'zitronensaft'],
  ['bread-crumbs', 'Bread crumbs', 'pantry', '', 'paniermehl'], ['cornflour', 'Cornflour', 'pantry', '', 'speisestaerke'], ['pasta-sauce', 'Pasta sauce', 'pantry', '', 'passata'],
  ['muesli', 'Muesli', 'pantry', '', 'muesli'], ['nachos', 'Nachos', 'pantry', '', 'tortilla chips'], ['ground-coffee', 'Coffee powder', 'pantry', '', 'kaffee'],
  ['canned-beans', 'Canned beans', 'pantry', '', 'bohnen dose'], ['mexican-spread', 'Mexican spread', 'pantry', '', 'guacamole'], ['salsa', 'Salsa', 'pantry', '', ''],
  ['refried-beans', 'Refried beans', 'pantry', '', ''], ['black-beans', 'Black beans', 'pantry', '', ''], ['jalapenos', 'Jalapenos', 'pantry', '', ''],
  ['puff-pastry', 'Puff pastry sheets', 'frozen', '', 'bluetterteig'], ['ice-cream', 'Ice cream', 'frozen', '', 'eis'], ['frozen-peas', 'Frozen peas', 'frozen', '', 'erbsen'],
  ['frozen-pizza', 'Frozen pizza', 'frozen', '', 'tiefkuehlpizza'], ['frozen-veg', 'Frozen vegetables', 'frozen', '', 'tiefkuehlgemuese'],
  ['orange-juice', 'Juice', 'drinks', '', 'saft'], ['water', 'Water', 'drinks', '', 'wasser'], ['tea', 'Tea', 'drinks', '', 'tee'], ['coffee', 'Coffee', 'drinks', '', 'kaffee'],
  ['soda', 'Soda', 'drinks', 'or other carbonated drinks', 'limo'], ['cola', 'Cola', 'drinks', '', ''], ['sparkling-water', 'Sparkling water', 'drinks', '', 'mineralwasser sprudel'],
  ['lemonade', 'Lemonade', 'drinks', '', 'limonade'], ['tonic-water', 'Tonic water', 'drinks', '', ''],
  ['beer', 'Beer', 'liquor', '', 'bier'], ['whiskey', 'Whiskey', 'liquor', '', 'whisky'], ['vodka', 'Vodka', 'liquor', '', ''], ['rum', 'Rum', 'liquor', '', ''],
  ['red-wine', 'Red wine', 'liquor', '', 'rotwein wine'], ['rose-wine', 'Rose wine', 'liquor', '', 'rosewein wine'], ['white-wine', 'White wine', 'liquor', '', 'weisswein wine'],
  ['sparkling-wine', 'Sparkling wine', 'liquor', '', 'sekt'], ['gin', 'Gin', 'liquor', '', ''],
  ['kitchen-paper', 'Kitchen tissue', 'household', '', 'kuechenrolle'], ['plastic-bags', 'Bags', 'household', '', 'tueten'], ['dish-soap', 'Dish soap', 'household', '', 'spuelmittel'],
  ['laundry-detergent', 'Laundry detergent', 'household', '', 'waschmittel'], ['toilet-paper', 'Toilet paper', 'household', '', 'klopapier'], ['sponges', 'Sponges', 'household', '', 'schwaemme'],
  ['foil', 'Aluminium foil', 'household', '', 'alufolie'], ['cling-film', 'Cling film', 'household', '', 'frischhaltefolie'], ['candles', 'Candles', 'household', '', 'kerzen'],
  ['batteries', 'Batteries', 'household', '', 'batterien'], ['bin-liners', 'Bin liners', 'household', '', 'muellbeutel'], ['toothpaste', 'Toothpaste', 'household', '', 'zahnpasta'],
  ['baby-cereal', 'Baby cereal', 'baby', 'porridge', 'babybrei porridge'], ['baby-muesli', 'Baby muesli', 'baby', '', 'baby muesli'], ['formula', 'Baby formula', 'baby', '', 'babymilch milchpulver'],
  ['baby-food-jar', 'Baby food jar', 'baby', '', 'babynahrung glas'], ['fruit-pouch', 'Fruit pouch', 'baby', '', 'quetschie fruchtmus'], ['baby-snacks', 'Baby snacks', 'baby', 'puffs', 'babysnack'],
  ['rusks', 'Rusks', 'baby', '', 'zwieback babykeks biscuits'], ['diapers', 'Diapers', 'baby', '', 'windeln nappies'], ['wipes', 'Baby wipes', 'baby', '', 'feuchttuecher'],
  ['baby-lotion', 'Baby lotion', 'baby', '', 'babycreme babylotion'], ['baby-shampoo', 'Baby shampoo', 'baby', '', 'babyshampoo'], ['nappy-cream', 'Nappy cream', 'baby', '', 'wundcreme popocreme'],
  ['baby-bottle', 'Baby bottle', 'baby', '', 'babyflasche flasche'],
  ['tissues', 'Facial tissues', 'household', '', 'taschentuecher tempo'], ['napkins', 'Napkins', 'household', '', 'servietten'],
  ['pacifier', 'Pacifier', 'baby', '', 'schnuller nuckel'], ['baby-bib', 'Baby bibs', 'baby', '', 'laetzchen'], ['sippy-cup', 'Sippy cup', 'baby', '', 'trinklernbecher schnabeltasse'],
  ['baby-spoon', 'Baby spoons', 'baby', '', 'babyloeffel'], ['teether', 'Teether', 'baby', '', 'beissring zahnungshilfe'], ['baby-toothbrush', 'Baby toothbrush', 'baby', '', 'babyzahnbuerste'],
  ['cotton-buds', 'Cotton buds', 'household', '', 'wattestaebchen'], ['sanitiser', 'Hand sanitiser', 'household', '', 'desinfektionsmittel handdesinfektion'], ['plasters', 'Plasters', 'household', '', 'pflaster'],
  ['ready-meal', 'Ready meal', 'other', 'ready to eat', 'fertiggericht'],
  ['leek', 'Leek', 'veg', '', 'lauch porree', ''], ['celery', 'Celery', 'veg', '', 'sellerie stangensellerie', ''], ['radish', 'Radish', 'veg', '', 'radieschen', ''],
  ['kohlrabi', 'Kohlrabi', 'veg', '', 'kohlrabi', ''], ['fennel', 'Fennel', 'veg', '', 'fenchel', ''], ['pumpkin', 'Pumpkin', 'veg', '', 'kuerbis', ''],
  ['red-cabbage', 'Red cabbage', 'veg', '', 'rotkohl', 'cabbage'], ['brussels-sprouts', 'Brussels sprouts', 'veg', '', 'rosenkohl', ''], ['asparagus', 'Asparagus', 'veg', '', 'spargel', ''],
  ['okra', 'Okra', 'veg', '', 'okra', ''], ['parsley', 'Parsley', 'veg', '', 'petersilie', ''], ['dill', 'Dill', 'veg', '', 'dill', ''],
  ['chives', 'Chives', 'veg', '', 'schnittlauch', ''], ['basil', 'Basil', 'veg', '', 'basilikum', ''], ['rocket', 'Rocket', 'veg', '', 'rucola', 'lettuce'],
  ['red-onions', 'Red onions', 'veg', '', 'rote zwiebeln', 'onions'], ['shallots', 'Shallots', 'veg', '', 'schalotten', 'onions'], ['cherry-tomatoes', 'Cherry tomatoes', 'veg', '', 'cherrytomaten kirschtomaten', 'tomatoes'],
  ['pak-choi', 'Pak choi', 'veg', '', 'pak choi', ''], ['curry-leaves', 'Curry leaves', 'veg', '', 'curryblaetter', ''], ['celeriac', 'Celeriac', 'veg', '', 'knollensellerie', ''],
  ['parsnip', 'Parsnip', 'veg', '', 'pastinake', ''], ['coconut', 'Coconut', 'fruit', '', 'kokosnuss kokos', ''], ['kiwi', 'Kiwi', 'fruit', '', 'kiwi', ''],
  ['watermelon', 'Watermelon', 'fruit', '', 'wassermelone', ''], ['melon', 'Melon', 'fruit', '', 'melone honigmelone', ''], ['peaches', 'Peaches', 'fruit', '', 'pfirsiche nektarinen', ''],
  ['plums', 'Plums', 'fruit', '', 'pflaumen zwetschgen', ''], ['cherries', 'Cherries', 'fruit', '', 'kirschen', ''], ['apricots', 'Apricots', 'fruit', '', 'aprikosen', ''],
  ['blackberries', 'Blackberries', 'fruit', '', 'brombeeren', 'raspberries'], ['pomegranate', 'Pomegranate', 'fruit', '', 'granatapfel', ''], ['papaya', 'Papaya', 'fruit', '', 'papaya', ''],
  ['grapefruit', 'Grapefruit', 'fruit', '', 'grapefruit pampelmuse', ''], ['mandarins', 'Mandarins', 'fruit', '', 'mandarinen clementinen', ''], ['limes', 'Limes', 'fruit', '', 'limetten', ''],
  ['dates', 'Dates', 'fruit', '', 'datteln', ''], ['figs', 'Figs', 'fruit', '', 'feigen', ''], ['raisins', 'Raisins', 'fruit', '', 'rosinen', ''],
  ['quark', 'Quark', 'dairy', '', 'quark magerquark', ''], ['skyr', 'Skyr', 'dairy', '', 'skyr', 'yogurt'], ['buttermilk', 'Buttermilk', 'dairy', '', 'buttermilch', 'milk'],
  ['kefir', 'Kefir', 'dairy', '', 'kefir', 'yogurt'], ['ghee', 'Ghee', 'dairy', '', 'ghee butterschmalz', ''], ['feta', 'Feta', 'dairy', '', 'feta schafskaese', ''],
  ['gouda', 'Gouda', 'dairy', '', 'gouda', 'cheese-slices'], ['emmental', 'Emmental', 'dairy', '', 'emmentaler', 'cheese-slices'], ['camembert', 'Camembert', 'dairy', '', 'camembert', ''],
  ['whipped-cream', 'Whipped cream', 'dairy', '', 'schlagsahne', 'cream'], ['cooking-cream', 'Cooking cream', 'dairy', '', 'kochsahne', 'cream'], ['pudding', 'Pudding', 'dairy', '', 'pudding', ''],
  ['tofu', 'Tofu', 'dairy', '', 'tofu', ''], ['veggie-sausages', 'Veggie sausages', 'dairy', '', 'vegetarische wurst veggie', ''], ['chicken-breast', 'Chicken breast', 'meat', '', 'haehnchenbrust huehnerbrust', 'chicken'],
  ['chicken-thighs', 'Chicken thighs', 'meat', '', 'haehnchenkeulen schenkel', 'chicken'], ['mixed-mince', 'Mixed mince', 'meat', '', 'gemischtes hack', 'minced-beef'], ['pork', 'Pork', 'meat', '', 'schwein schnitzel', ''],
  ['bratwurst', 'Bratwurst', 'meat', '', 'bratwurst', 'sausages'], ['salami', 'Salami', 'meat', '', 'salami', ''], ['cold-cuts', 'Cold cuts', 'meat', '', 'aufschnitt wurst', 'ham'],
  ['smoked-salmon', 'Smoked salmon', 'meat', '', 'raeucherlachs', 'salmon'], ['trout', 'Trout', 'meat', '', 'forelle', ''], ['sardines', 'Sardines', 'meat', '', 'sardinen', ''],
  ['ciabatta', 'Ciabatta', 'bakery', '', 'ciabatta', ''], ['wholegrain-bread', 'Wholegrain bread', 'bakery', '', 'vollkornbrot', 'bread'], ['rye-bread', 'Rye bread', 'bakery', '', 'roggenbrot', 'bread'],
  ['bagels', 'Bagels', 'bakery', '', 'bagels', ''], ['crispbread', 'Crispbread', 'bakery', '', 'knaeckebrot', ''], ['muffins', 'Muffins', 'bakery', '', 'muffins', ''],
  ['hotdog-buns', 'Hot dog buns', 'bakery', '', 'hotdog broetchen', 'burger-buns'], ['pastry', 'Pastry', 'bakery', '', 'plundergebaeck teilchen', ''], ['spaghetti', 'Spaghetti', 'pantry', '', 'spaghetti nudeln', 'penne'],
  ['basmati-rice', 'Basmati rice', 'pantry', '', 'basmati reis', 'rice'], ['couscous', 'Couscous', 'pantry', '', 'couscous', ''], ['semolina', 'Semolina', 'pantry', '', 'griess', ''],
  ['red-lentils', 'Red lentils', 'pantry', '', 'rote linsen', 'lentils'], ['kidney-beans', 'Kidney beans', 'pantry', '', 'kidneybohnen', 'canned-beans'], ['chopped-tomatoes', 'Chopped tomatoes', 'pantry', '', 'dosentomaten gehackte tomaten passata', ''],
  ['sweetcorn-tin', 'Sweetcorn tin', 'pantry', '', 'mais dose', 'corn'], ['ketchup', 'Ketchup', 'pantry', '', 'ketchup', ''], ['mayonnaise', 'Mayonnaise', 'pantry', '', 'mayonnaise mayo', ''],
  ['mustard', 'Mustard', 'pantry', '', 'senf', ''], ['vinegar', 'Vinegar', 'pantry', '', 'essig', ''], ['soy-sauce', 'Soy sauce', 'pantry', '', 'sojasauce sojasosse', ''],
  ['sweet-chilli-sauce', 'Sweet chilli sauce', 'pantry', '', 'chilisosse sweet chili', ''], ['curry-paste', 'Curry paste', 'pantry', '', 'currypaste', ''], ['pesto', 'Pesto', 'pantry', '', 'pesto', ''],
  ['pickles', 'Pickles', 'pantry', '', 'gewuerzgurken', ''], ['olives', 'Olives', 'pantry', '', 'oliven', ''], ['stock-cubes', 'Stock cubes', 'pantry', '', 'bruehe gemuesebruehe', ''],
  ['instant-noodles', 'Instant noodles', 'pantry', '', 'instantnudeln', 'noodles'], ['rice-noodles', 'Rice noodles', 'pantry', '', 'reisnudeln', 'noodles'], ['curry-powder', 'Curry powder', 'pantry', '', 'currypulver curry', 'chilli-powder'],
  ['turmeric', 'Turmeric', 'pantry', '', 'kurkuma', 'chilli-powder'], ['cumin', 'Cumin', 'pantry', '', 'kreuzkuemmel', 'chilli-powder'], ['garam-masala', 'Garam masala', 'pantry', '', 'garam masala', 'chilli-powder'],
  ['cinnamon', 'Cinnamon', 'pantry', '', 'zimt', ''], ['paprika-powder', 'Paprika powder', 'pantry', '', 'paprikapulver', 'chilli-powder'], ['cardamom', 'Cardamom', 'pantry', '', 'kardamom', ''],
  ['mustard-seeds', 'Mustard seeds', 'pantry', '', 'senfkoerner', 'sesame'], ['baking-powder', 'Baking powder', 'pantry', '', 'backpulver', ''], ['baking-soda', 'Baking soda', 'pantry', '', 'natron', ''],
  ['vanilla-sugar', 'Vanilla sugar', 'pantry', '', 'vanillezucker', ''], ['icing-sugar', 'Icing sugar', 'pantry', '', 'puderzucker', 'sugar'], ['brown-sugar', 'Brown sugar', 'pantry', '', 'brauner zucker', 'sugar'],
  ['cocoa', 'Cocoa', 'pantry', '', 'kakao', ''], ['almonds', 'Almonds', 'pantry', '', 'mandeln', ''], ['cashews', 'Cashews', 'pantry', '', 'cashews cashewkerne', ''],
  ['walnuts', 'Walnuts', 'pantry', '', 'walnuesse', ''], ['peanuts', 'Peanuts', 'pantry', '', 'erdnuesse', ''], ['mixed-nuts', 'Mixed nuts', 'pantry', '', 'nuesse nussmischung', ''],
  ['chocolate-spread', 'Chocolate spread', 'pantry', '', 'nuss nougat creme schokoaufstrich', 'jam'], ['maple-syrup', 'Maple syrup', 'pantry', '', 'ahornsirup', ''], ['tahini', 'Tahini', 'pantry', '', 'tahini sesampaste', ''],
  ['canned-fish', 'Canned fish', 'pantry', '', 'fischkonserve', 'tuna'], ['soup', 'Soup', 'pantry', '', 'suppe', ''], ['frozen-momos', 'Frozen momos', 'frozen', '', 'momos tk teigtaschen', ''],
  ['frozen-fries', 'Frozen fries', 'frozen', '', 'pommes tk', ''], ['fish-fingers', 'Fish fingers', 'frozen', '', 'fischstaebchen', ''], ['frozen-spinach', 'Frozen spinach', 'frozen', '', 'tk spinat', 'frozen-veg'],
  ['frozen-berries', 'Frozen berries', 'frozen', '', 'tk beeren', 'frozen-veg'], ['frozen-fish', 'Frozen fish', 'frozen', '', 'tk fisch', 'fish-fillet'], ['chicken-nuggets', 'Chicken nuggets', 'frozen', '', 'nuggets', ''],
  ['frozen-dumplings', 'Frozen dumplings', 'frozen', '', 'tk maultaschen gyoza', 'frozen-pizza'], ['frozen-herbs', 'Frozen herbs', 'frozen', '', 'tk kraeuter', 'frozen-veg'], ['bake-off-rolls', 'Bake-off rolls', 'frozen', '', 'aufbackbroetchen', 'rolls'],
  ['apple-juice', 'Apple juice', 'drinks', '', 'apfelsaft apfelschorle', 'orange-juice'], ['iced-tea', 'Iced tea', 'drinks', '', 'eistee', ''], ['energy-drink', 'Energy drink', 'drinks', '', 'energy drink', ''],
  ['coffee-beans', 'Coffee beans', 'drinks', '', 'kaffeebohnen', 'coffee'], ['coffee-capsules', 'Coffee capsules', 'drinks', '', 'kaffeekapseln', 'coffee'], ['green-tea', 'Green tea', 'drinks', '', 'gruener tee', 'tea'],
  ['herbal-tea', 'Herbal tea', 'drinks', '', 'kraeutertee', 'tea'], ['hot-chocolate', 'Hot chocolate', 'drinks', '', 'kakao trinkschokolade', ''], ['coconut-water', 'Coconut water', 'drinks', '', 'kokoswasser', ''],
  ['non-alcoholic-beer', 'Non-alcoholic beer', 'drinks', '', 'alkoholfreies bier', 'beer'], ['fabric-softener', 'Fabric softener', 'household', '', 'weichspueler', ''], ['dishwasher-tabs', 'Dishwasher tabs', 'household', '', 'spuelmaschinentabs', ''],
  ['all-purpose-cleaner', 'All-purpose cleaner', 'household', '', 'allzweckreiniger', ''], ['glass-cleaner', 'Glass cleaner', 'household', '', 'glasreiniger', ''], ['toilet-cleaner', 'Toilet cleaner', 'household', '', 'wc reiniger', ''],
  ['light-bulbs', 'Light bulbs', 'household', '', 'gluehbirne leuchtmittel', ''], ['baking-paper', 'Baking paper', 'household', '', 'backpapier', 'foil'], ['freezer-bags', 'Freezer bags', 'household', '', 'gefrierbeutel', 'plastic-bags'],
  ['matches', 'Matches', 'household', '', 'streichhoelzer', ''], ['dishwasher-salt', 'Dishwasher salt', 'household', '', 'spuelmaschinensalz', ''], ['shampoo', 'Shampoo', 'care', '', 'shampoo', 'baby-shampoo'],
  ['shower-gel', 'Shower gel', 'care', '', 'duschgel', ''], ['deodorant', 'Deodorant', 'care', '', 'deo deodorant', ''], ['toothbrush', 'Toothbrush', 'care', '', 'zahnbuerste', 'baby-toothbrush'],
  ['mouthwash', 'Mouthwash', 'care', '', 'mundspuelung', ''], ['hand-soap', 'Hand soap', 'care', '', 'handseife', ''], ['body-lotion', 'Body lotion', 'care', '', 'bodylotion koerperlotion', 'baby-lotion'],
  ['razors', 'Razors', 'care', '', 'rasierer', ''], ['chips', 'Chips', 'snacks', '', 'chips kartoffelchips', ''], ['chocolate', 'Chocolate', 'snacks', '', 'schokolade', ''],
  ['biscuits', 'Biscuits', 'snacks', '', 'kekse', ''], ['crackers', 'Crackers', 'snacks', '', 'cracker salzgebaeck', ''], ['popcorn', 'Popcorn', 'snacks', '', 'popcorn', ''],
  ['gummy-sweets', 'Gummy sweets', 'snacks', '', 'gummibaerchen fruchtgummi', ''], ['pretzel-sticks', 'Pretzel sticks', 'snacks', '', 'salzstangen', 'pretzel'], ['muesli-bars', 'Muesli bars', 'snacks', '', 'muesliriegel', ''],
  ['rice-cakes', 'Rice cakes', 'snacks', '', 'reiswaffeln', ''], ['dessert-cups', 'Dessert cups', 'snacks', '', 'dessert', ''],
  ['dip', 'Dip', 'pantry', '', 'dip', 'nachos-dip'], ['coleslaw', 'Coleslaw', 'pantry', '', 'krautsalat', 'cabbage'], ['marker', 'Marker', 'household', '', 'filzstift', 'generic-box'],
  ['ramen-paste', 'Ramen paste', 'pantry', '', 'ramenpaste', 'generic-jar']
];

// German display names (shown under the English name; the user can change them per item)
// Words German tills print for common groceries, used only to link bill lines ("_" joins words that must all appear).
var TILL = {
  'tomatoes': 'rispentomate cherrytomate romatomate', 'onions': 'speisezwiebel', 'potatoes': 'speisekartoffel', 'mushrooms': 'champignon champignons egerlinge', 'capsicum': 'spitzpaprika bratpaprika', 'green-chilli': 'peperoni bratpaprika chilischote',
  'spring-onions': 'lauchzwiebel', 'carrots': 'moehre karotte', 'lettuce': 'eisbergsalat', 'apples': 'tafelapfel', 'bananas': 'banane',
  'milk': 'vollmilch h_milch frischmilch', 'eggs': 'freilandeier bodenhaltung', 'parmesan': 'parmigiano reggiano grana_padano', 'yogurt': 'joghurt', 'cheese-slices': 'scheibenkaese gouda',
  'frozen-pizza': 'pizza steinofen_pizza steinofenpizza holzofenpizza flammkuchen', 'pizza-base': 'pizza_teig pizzateig', 'frozen-momos': 'dumpling dumplings momo gyoza', 'frozen-dumplings': 'dumpling dumplings gyoza',
  'orange-juice': 'saft nektar apfel_trueb apfelsaft orangensaft multivitamin', 'apple-juice': 'apfel_trueb apfelsaft apfel_klar',
  'chips': 'chips lays pringles chipsfrisch', 'toilet-paper': 'toilettenpapier klopapier', 'kitchen-paper': 'kuechenrolle haushaltstuecher',
  'sour-cream': 'creme_fraiche schmand', 'noodles': 'udon', 'instant-noodles': 'ramen', 'turkey': 'putenbrust', 'toast': 'sandwich',
  'peas-pod': 'kaiserschoten zuckerschoten', 'stock-cubes': 'gefluegelfond gefluegelfon', 'pumpkin': 'butternut', 'cake': 'tarte',
  'frozen-spinach': 'rahmspinat', 'diapers': 'pants windelpants', 'baby-muesli': 'kindermuesli kinder_muesli', 'muesli-bars': 'fruchtriegel'
};
// more till words for items that already have some above
(function (more) { for (var k in more) TILL[k] = TILL[k] ? TILL[k] + ' ' + more[k] : more[k]; })({
  'cheese-slices': 'gruenlaender gratinkaese', 'green-chilli': 'chili_rot', 'frozen-dumplings': 'maultaschen mault',
  'dip': 'ganoush', 'coleslaw': 'cole_slaw krautsalat', 'marker': 'fasermaler', 'ramen-paste': 'ramen_paste',
  'wraps': 'vollkorntortilla', 'yogurt': 'actimel', 'sweet-chilli-sauce': 'chilisauce', 'red-wine': 'zweigelt dornfelder merlot',
  'green-beans': 'prinzessbohnen', 'chicken-thighs': 'drumsticks', 'pasta-sauce': 'bolognese', 'trout': 'regenbogenforelle regenb_for',
  'coffee': 'instant_kaffee', 'lemon-juice': 'zitronenwuerze', 'chocolate': 'nussini schokotafel', 'noodles': 'soba', 'cherry-tomatoes': 'minirispe'
});
// Till words that show a line is something else than the item (word starts). Stops confident wrong matches.
var NOT_TILL = {
  'lettuce': ['slaw', 'kraut'], 'spinach': ['mault', 'rahm'], 'penne': ['udon', 'ramen', 'paste', 'soba'], 'spaghetti': ['udon', 'ramen', 'soba'],
  'cola': ['chocola', 'schokola', 'rucola'], 'instant-noodles': ['paste'], 'muesli': ['kindermuesli', 'riegel'],
  'chocolate-spread': ['fraiche', 'tarte'], 'chocolate': ['tarte']
};

var DE = {
  'dip': 'Dip', 'coleslaw': 'Krautsalat', 'marker': 'Filzstift', 'ramen-paste': 'Ramenpaste',
  'tomatoes': 'Tomaten', 'onions': 'Zwiebeln', 'potatoes': 'Kartoffeln', 'coriander': 'Koriander',
  'cucumber': 'Gurke', 'broccoli': 'Brokkoli', 'lettuce': 'Salat', 'garlic': 'Knoblauch',
  'ginger': 'Ingwer', 'capsicum': 'Paprika', 'mushrooms': 'Pilze', 'green-chilli': 'Grüne Chili',
  'carrots': 'Möhren', 'cauliflower': 'Blumenkohl', 'spinach': 'Spinat', 'zucchini': 'Zucchini',
  'aubergine': 'Aubergine', 'cabbage': 'Kohl', 'sweet-potato': 'Süßkartoffel', 'spring-onions': 'Frühlingszwiebeln',
  'beetroot': 'Rote Bete', 'corn': 'Mais', 'peas-pod': 'Erbsen', 'green-beans': 'Grüne Bohnen',
  'mint': 'Minze', 'soup-vegetables': 'Suppengrün', 'mixed-vegetables': 'Gemüse (gemischt)', 'bananas': 'Bananen',
  'avocado': 'Avocado', 'raspberries': 'Himbeeren', 'blueberries': 'Heidelbeeren', 'apples': 'Äpfel',
  'lemons': 'Zitronen', 'oranges': 'Orangen', 'grapes': 'Trauben', 'strawberries': 'Erdbeeren',
  'mango': 'Mango', 'pineapple': 'Ananas', 'pears': 'Birnen', 'milk': 'Milch',
  'eggs': 'Eier', 'butter': 'Butter', 'yogurt': 'Joghurt', 'cheese-slices': 'Käsescheiben',
  'mozzarella': 'Mozzarella', 'cream': 'Sahne', 'paneer': 'Paneer', 'cream-cheese': 'Frischkäse',
  'parmesan': 'Parmesan', 'cottage-cheese': 'Körniger Frischkäse', 'plant-milk': 'Pflanzenmilch', 'sour-cream': 'Schmand',
  'cheddar': 'Geriebener Cheddar', 'chicken': 'Hähnchen', 'chicken-mince': 'Hähnchenhack', 'fish-fillet': 'Fischfilet',
  'prawns': 'Garnelen', 'salmon': 'Lachs', 'minced-beef': 'Rinderhack', 'sausages': 'Würstchen',
  'bacon': 'Speck', 'ham': 'Schinken', 'turkey': 'Pute', 'tuna': 'Thunfisch',
  'lamb-chops': 'Lammkoteletts', 'bread': 'Brot', 'burger-buns': 'Burgerbrötchen', 'pizza-base': 'Pizzateig',
  'baguette': 'Baguette', 'croissant': 'Croissant', 'rolls': 'Brötchen', 'toast': 'Toast',
  'wraps': 'Wraps', 'pita': 'Pita', 'naan': 'Naan', 'pretzel': 'Brezel',
  'cake': 'Kuchen', 'chapati': 'Chapati', 'corn-tortillas': 'Maistortillas', 'waffles': 'Waffeln',
  'rice': 'Reis', 'wheat-flour': 'Weizenmehl', 'all-purpose-flour': 'Mehl', 'yeast': 'Hefe',
  'sugar': 'Zucker', 'salt': 'Salz', 'sunflower-oil': 'Sonnenblumenöl', 'olive-oil': 'Olivenöl',
  'penne': 'Nudeln', 'pizza-sauce': 'Pizzasauce', 'burger-sauce': 'Burgersauce', 'peppercorns': 'Pfeffer',
  'chilli-powder': 'Chilipulver', 'sesame': 'Sesam', 'coconut-milk': 'Kokosmilch', 'oats': 'Haferflocken',
  'lentils': 'Linsen', 'chickpeas': 'Kichererbsen', 'honey': 'Honig', 'jam': 'Marmelade',
  'peanut-butter': 'Erdnussbutter', 'tomato-puree': 'Tomatenmark', 'noodles': 'Nudeln (Asia)', 'cereal': 'Cornflakes',
  'hummus': 'Hummus', 'lemon-juice': 'Zitronensaft', 'bread-crumbs': 'Paniermehl', 'cornflour': 'Speisestärke',
  'pasta-sauce': 'Pastasauce', 'muesli': 'Müsli', 'nachos': 'Nachos', 'ground-coffee': 'Kaffeepulver',
  'canned-beans': 'Bohnen (Dose)', 'mexican-spread': 'Guacamole', 'salsa': 'Salsa', 'refried-beans': 'Refried Beans',
  'black-beans': 'Schwarze Bohnen', 'jalapenos': 'Jalapeños', 'puff-pastry': 'Blätterteig', 'ice-cream': 'Eis',
  'frozen-peas': 'Erbsen (TK)', 'frozen-pizza': 'Pizza (TK)', 'frozen-veg': 'Gemüse (TK)', 'orange-juice': 'Saft',
  'water': 'Wasser', 'tea': 'Tee', 'coffee': 'Kaffee', 'soda': 'Limo',
  'cola': 'Cola', 'sparkling-water': 'Mineralwasser', 'lemonade': 'Limonade', 'tonic-water': 'Tonic Water',
  'beer': 'Bier', 'whiskey': 'Whisky', 'vodka': 'Wodka', 'rum': 'Rum',
  'red-wine': 'Rotwein', 'rose-wine': 'Roséwein', 'white-wine': 'Weißwein', 'sparkling-wine': 'Sekt',
  'gin': 'Gin', 'kitchen-paper': 'Küchenrolle', 'plastic-bags': 'Tüten', 'dish-soap': 'Spülmittel',
  'laundry-detergent': 'Waschmittel', 'toilet-paper': 'Toilettenpapier', 'sponges': 'Schwämme', 'foil': 'Alufolie',
  'cling-film': 'Frischhaltefolie', 'candles': 'Kerzen', 'batteries': 'Batterien', 'bin-liners': 'Müllbeutel',
  'toothpaste': 'Zahnpasta', 'baby-cereal': 'Babybrei', 'baby-muesli': 'Baby-Müsli', 'formula': 'Babymilch',
  'baby-food-jar': 'Babynahrung', 'fruit-pouch': 'Quetschie', 'baby-snacks': 'Babysnacks', 'rusks': 'Zwieback',
  'diapers': 'Windeln', 'wipes': 'Feuchttücher', 'baby-lotion': 'Babycreme', 'baby-shampoo': 'Babyshampoo',
  'nappy-cream': 'Wundcreme', 'baby-bottle': 'Babyflasche', 'tissues': 'Taschentücher', 'napkins': 'Servietten',
  'pacifier': 'Schnuller', 'baby-bib': 'Lätzchen', 'sippy-cup': 'Trinklernbecher', 'baby-spoon': 'Babylöffel',
  'teether': 'Beißring', 'baby-toothbrush': 'Baby-Zahnbürste', 'cotton-buds': 'Wattestäbchen', 'sanitiser': 'Desinfektionsmittel',
  'plasters': 'Pflaster', 'ready-meal': 'Fertiggericht', 'leek': 'Lauch', 'celery': 'Staudensellerie',
  'radish': 'Radieschen', 'kohlrabi': 'Kohlrabi', 'fennel': 'Fenchel', 'pumpkin': 'Kürbis',
  'red-cabbage': 'Rotkohl', 'brussels-sprouts': 'Rosenkohl', 'asparagus': 'Spargel', 'okra': 'Okra',
  'parsley': 'Petersilie', 'dill': 'Dill', 'chives': 'Schnittlauch', 'basil': 'Basilikum',
  'rocket': 'Rucola', 'red-onions': 'Rote Zwiebeln', 'shallots': 'Schalotten', 'cherry-tomatoes': 'Kirschtomaten',
  'pak-choi': 'Pak Choi', 'curry-leaves': 'Curryblätter', 'celeriac': 'Knollensellerie', 'parsnip': 'Pastinake',
  'coconut': 'Kokosnuss', 'kiwi': 'Kiwi', 'watermelon': 'Wassermelone', 'melon': 'Melone',
  'peaches': 'Pfirsiche', 'plums': 'Pflaumen', 'cherries': 'Kirschen', 'apricots': 'Aprikosen',
  'blackberries': 'Brombeeren', 'pomegranate': 'Granatapfel', 'papaya': 'Papaya', 'grapefruit': 'Grapefruit',
  'mandarins': 'Mandarinen', 'limes': 'Limetten', 'dates': 'Datteln', 'figs': 'Feigen',
  'raisins': 'Rosinen', 'quark': 'Quark', 'skyr': 'Skyr', 'buttermilk': 'Buttermilch',
  'kefir': 'Kefir', 'ghee': 'Ghee', 'feta': 'Feta', 'gouda': 'Gouda',
  'emmental': 'Emmentaler', 'camembert': 'Camembert', 'whipped-cream': 'Schlagsahne', 'cooking-cream': 'Kochsahne',
  'pudding': 'Pudding', 'tofu': 'Tofu', 'veggie-sausages': 'Vegetarische Wurst', 'chicken-breast': 'Hähnchenbrust',
  'chicken-thighs': 'Hähnchenkeulen', 'mixed-mince': 'Gemischtes Hackfleisch', 'pork': 'Schweinefleisch', 'bratwurst': 'Bratwurst',
  'salami': 'Salami', 'cold-cuts': 'Aufschnitt', 'smoked-salmon': 'Räucherlachs', 'trout': 'Forelle',
  'sardines': 'Sardinen', 'ciabatta': 'Ciabatta', 'wholegrain-bread': 'Vollkornbrot', 'rye-bread': 'Roggenbrot',
  'bagels': 'Bagels', 'crispbread': 'Knäckebrot', 'muffins': 'Muffins', 'hotdog-buns': 'Hotdog-Brötchen',
  'pastry': 'Plundergebäck', 'spaghetti': 'Spaghetti', 'basmati-rice': 'Basmatireis', 'couscous': 'Couscous',
  'semolina': 'Grieß', 'red-lentils': 'Rote Linsen', 'kidney-beans': 'Kidneybohnen', 'chopped-tomatoes': 'Dosentomaten',
  'sweetcorn-tin': 'Mais (Dose)', 'ketchup': 'Ketchup', 'mayonnaise': 'Mayonnaise', 'mustard': 'Senf',
  'vinegar': 'Essig', 'soy-sauce': 'Sojasauce', 'sweet-chilli-sauce': 'Süße Chilisauce', 'curry-paste': 'Currypaste',
  'pesto': 'Pesto', 'pickles': 'Gewürzgurken', 'olives': 'Oliven', 'stock-cubes': 'Brühe',
  'instant-noodles': 'Instantnudeln', 'rice-noodles': 'Reisnudeln', 'curry-powder': 'Currypulver', 'turmeric': 'Kurkuma',
  'cumin': 'Kreuzkümmel', 'garam-masala': 'Garam Masala', 'cinnamon': 'Zimt', 'paprika-powder': 'Paprikapulver',
  'cardamom': 'Kardamom', 'mustard-seeds': 'Senfkörner', 'baking-powder': 'Backpulver', 'baking-soda': 'Natron',
  'vanilla-sugar': 'Vanillezucker', 'icing-sugar': 'Puderzucker', 'brown-sugar': 'Brauner Zucker', 'cocoa': 'Kakao',
  'almonds': 'Mandeln', 'cashews': 'Cashewkerne', 'walnuts': 'Walnüsse', 'peanuts': 'Erdnüsse',
  'mixed-nuts': 'Nussmischung', 'chocolate-spread': 'Nuss-Nougat-Creme', 'maple-syrup': 'Ahornsirup', 'tahini': 'Tahini',
  'canned-fish': 'Fischkonserve', 'soup': 'Suppe', 'frozen-momos': 'Momos (TK)', 'frozen-fries': 'Pommes (TK)',
  'fish-fingers': 'Fischstäbchen', 'frozen-spinach': 'TK-Spinat', 'frozen-berries': 'TK-Beeren', 'frozen-fish': 'TK-Fisch',
  'chicken-nuggets': 'Nuggets', 'frozen-dumplings': 'Maultaschen (TK)', 'frozen-herbs': 'TK-Kräuter', 'bake-off-rolls': 'Aufbackbrötchen',
  'apple-juice': 'Apfelsaft', 'iced-tea': 'Eistee', 'energy-drink': 'Energydrink', 'coffee-beans': 'Kaffeebohnen',
  'coffee-capsules': 'Kaffeekapseln', 'green-tea': 'Grüner Tee', 'herbal-tea': 'Kräutertee', 'hot-chocolate': 'Trinkschokolade',
  'coconut-water': 'Kokoswasser', 'non-alcoholic-beer': 'Alkoholfreies Bier', 'fabric-softener': 'Weichspüler', 'dishwasher-tabs': 'Spülmaschinentabs',
  'all-purpose-cleaner': 'Allzweckreiniger', 'glass-cleaner': 'Glasreiniger', 'toilet-cleaner': 'WC-Reiniger', 'light-bulbs': 'Glühbirnen',
  'baking-paper': 'Backpapier', 'freezer-bags': 'Gefrierbeutel', 'matches': 'Streichhölzer', 'dishwasher-salt': 'Spülmaschinensalz',
  'shampoo': 'Shampoo', 'shower-gel': 'Duschgel', 'deodorant': 'Deodorant', 'toothbrush': 'Zahnbürste',
  'mouthwash': 'Mundspülung', 'hand-soap': 'Handseife', 'body-lotion': 'Körperlotion', 'razors': 'Rasierer',
  'chips': 'Chips', 'chocolate': 'Schokolade', 'biscuits': 'Kekse', 'crackers': 'Cracker',
  'popcorn': 'Popcorn', 'gummy-sweets': 'Gummibärchen', 'pretzel-sticks': 'Salzstangen', 'muesli-bars': 'Müsliriegel',
  'rice-cakes': 'Reiswaffeln', 'dessert-cups': 'Dessert',
};


// Pictures for the picture grid, in display order (all files in img/).
var PIC_IDS = ['tomatoes', 'onions', 'potatoes', 'coriander', 'cucumber', 'broccoli', 'lettuce', 'garlic', 'ginger', 'capsicum', 'mushrooms', 'green-chilli', 'carrots', 'cauliflower', 'spinach', 'zucchini', 'aubergine', 'cabbage', 'sweet-potato', 'spring-onions', 'beetroot', 'corn', 'peas-pod', 'green-beans', 'mint', 'soup-vegetables', 'mixed-vegetables', 'avocado-half',
  'bananas', 'avocado', 'raspberries', 'blueberries', 'apples', 'lemons', 'oranges', 'grapes', 'strawberries', 'mango', 'pineapple', 'pears',
  'milk', 'eggs', 'butter', 'yogurt', 'cheese-slices', 'mozzarella', 'cream', 'paneer', 'cream-cheese', 'parmesan', 'cottage-cheese', 'plant-milk', 'sour-cream', 'cheddar',
  'chicken', 'chicken-mince', 'fish-fillet', 'prawns', 'salmon', 'minced-beef', 'sausages', 'bacon', 'ham', 'turkey', 'tuna', 'lamb-chops',
  'bread', 'burger-buns', 'pizza-base', 'baguette', 'croissant', 'rolls', 'toast', 'wraps', 'pita', 'naan', 'pretzel', 'cake', 'chapati', 'corn-tortillas', 'waffles',
  'rice', 'wheat-flour', 'all-purpose-flour', 'yeast', 'sugar', 'salt', 'sunflower-oil', 'olive-oil', 'penne', 'pizza-sauce', 'burger-sauce', 'peppercorns', 'chilli-powder', 'sesame', 'coconut-milk', 'oats', 'lentils', 'chickpeas', 'honey', 'jam', 'peanut-butter', 'tomato-puree', 'noodles', 'cereal', 'hummus', 'lemon-juice', 'bread-crumbs', 'cornflour', 'pasta-sauce', 'muesli', 'nachos', 'ground-coffee', 'canned-beans', 'mexican-spread', 'salsa', 'refried-beans', 'black-beans', 'jalapenos', 'nachos-dip',
  'puff-pastry', 'ice-cream', 'frozen-peas', 'frozen-pizza', 'frozen-veg',
  'orange-juice', 'water', 'tea', 'coffee', 'soda', 'cola', 'sparkling-water', 'lemonade', 'tonic-water', 'generic-bottle',
  'beer', 'wine', 'whiskey', 'vodka', 'rum', 'red-wine', 'rose-wine', 'white-wine', 'sparkling-wine', 'gin',
  'kitchen-paper', 'plastic-bags', 'dish-soap', 'laundry-detergent', 'toilet-paper', 'sponges', 'foil', 'cling-film', 'candles', 'batteries', 'bin-liners', 'toothpaste',
  'baby-cereal', 'baby-muesli', 'formula', 'baby-food-jar', 'fruit-pouch', 'baby-snacks', 'rusks', 'diapers', 'wipes', 'baby-lotion', 'baby-shampoo', 'nappy-cream', 'baby-bottle', 'tissues', 'napkins', 'pacifier', 'baby-bib', 'sippy-cup', 'baby-spoon', 'teether', 'baby-toothbrush', 'cotton-buds', 'sanitiser', 'plasters',
  'pizza', 'burger', 'egg-puff', 'taco', 'burrito', 'ready-meal', 'generic-jar', 'generic-box', 'generic-bag', 'generic-basket'];

// Picture matching from a typed name (English and German words). Checked in order: specific phrases first.
// Each entry: [picture id, words]
var PIC_WORDS = [
  ['baby-cereal', 'baby_cereal baby_porridge babybrei porridge'], ['baby-muesli', 'baby_muesli baby_museli'], ['formula', 'formula babymilch milchpulver'], ['baby-food-jar', 'baby_food babynahrung'],
  ['fruit-pouch', 'pouch pouches quetschie fruchtmus'], ['baby-snacks', 'baby_snack baby_snacks baby_puffs babysnack'], ['rusks', 'rusk rusks zwieback baby_biscuits'], ['diapers', 'diaper diapers nappy nappies windel windeln pampers'],
  ['wipes', 'wipe wipes baby_wipes feuchttuch feuchttuecher'], ['baby-lotion', 'baby_lotion baby_cream babycreme'], ['baby-shampoo', 'baby_shampoo shampoo'], ['nappy-cream', 'nappy_cream diaper_cream wundcreme'],
  ['baby-bottle', 'baby_bottle babyflasche'], ['tissues', 'facial_tissue facial_tissues tissue_box taschentuch taschentuecher tempo'], ['napkins', 'napkin napkins serviette servietten'],
  ['pacifier', 'pacifier dummy schnuller nuckel'], ['baby-bib', 'bib bibs baby_bib laetzchen'], ['sippy-cup', 'sippy sippy_cup trinklernbecher schnabeltasse'], ['baby-spoon', 'baby_spoon baby_spoons babyloeffel'],
  ['teether', 'teether teething beissring zahnungshilfe'], ['baby-toothbrush', 'baby_toothbrush babyzahnbuerste'], ['cotton-buds', 'cotton_bud cotton_buds q_tips qtips wattestaebchen'],
  ['sanitiser', 'sanitiser sanitizer hand_sanitiser hand_sanitizer desinfektionsmittel handdesinfektion'], ['plasters', 'plaster plasters band_aid bandaid pflaster'],
  ['sweet-potato', 'sweet_potato suesskartoffel süßkartoffel'], ['green-chilli', 'green_chilli chili chilly'], ['chilli-powder', 'chilli_powder chili_powder pepper_powder masala gewürz'],
  ['coconut-milk', 'coconut_milk kokosmilch'], ['plant-milk', 'oat_milk soy_milk almond_milk plant_milk hafermilch sojamilch'], ['pizza-base', 'pizza_base pizza_dough pizzateig'],
  ['pizza-sauce', 'pizza_sauce'], ['burger-buns', 'burger_bun bun brioche'], ['burger-sauce', 'burger_sauce mayo mayonnaise'], ['frozen-peas', 'frozen_peas'], ['frozen-veg', 'frozen_veg tiefkühlgemüse'],
  ['frozen-pizza', 'frozen_pizza tiefkühlpizza'], ['puff-pastry', 'puff_pastry blätterteig'], ['peanut-butter', 'peanut_butter erdnussbutter'], ['cream-cheese', 'cream_cheese frischkäse'],
  ['cottage-cheese', 'cottage_cheese'], ['sour-cream', 'sour_cream schmand'], ['sparkling-water', 'sparkling_water mineral_water mineralwasser'], ['tonic-water', 'tonic'], ['orange-juice', 'juice saft'],
  ['red-wine', 'red_wine rotwein'], ['rose-wine', 'rose_wine rosé rosewein'], ['white-wine', 'white_wine weißwein weisswein'], ['sparkling-wine', 'prosecco champagne sekt sparkling_wine'], ['wine', 'wine wein'],
  ['ice-cream', 'ice_cream eis gelato'], ['lemon-juice', 'lemon_juice zitronensaft'], ['bread-crumbs', 'bread_crumbs breadcrumbs paniermehl'], ['ground-coffee', 'coffee_powder ground_coffee kaffeepulver'],
  ['tomato-puree', 'tomato_puree tomato_paste tomatenmark'], ['pasta-sauce', 'pasta_sauce passata'], ['tomatoes', 'tomato tomate'], ['onions', 'onion zwiebel'], ['potatoes', 'potato kartoffel'],
  ['spring-onions', 'spring_onion scallion frühlingszwiebel'], ['garlic', 'garlic knoblauch'], ['ginger', 'ginger ingwer'], ['coriander', 'coriander cilantro koriander parsley petersilie'],
  ['mint', 'mint minze basil basilikum herb'], ['cucumber', 'cucumber gurke'], ['broccoli', 'broccoli brokkoli'], ['cauliflower', 'cauliflower blumenkohl'], ['lettuce', 'lettuce salad salat'],
  ['spinach', 'spinach spinat'], ['capsicum', 'capsicum bell_pepper paprika'], ['mushrooms', 'mushroom pilz champignon'], ['carrots', 'carrot karotte möhre'], ['zucchini', 'zucchini courgette'],
  ['aubergine', 'aubergine eggplant brinjal'], ['cabbage', 'cabbage kohl'], ['beetroot', 'beetroot rote_bete'], ['corn', 'corn mais'], ['green-beans', 'green_beans bohnen'],
  ['peas-pod', 'peas erbsen'], ['bananas', 'banana banane'], ['avocado', 'avocado'], ['raspberries', 'raspberr himbeere berr'], ['blueberries', 'blueberr heidelbeere'], ['strawberries', 'strawberr erdbeere'],
  ['apples', 'apple apfel äpfel'], ['lemons', 'lemon lime zitrone limette'], ['oranges', 'orange'], ['grapes', 'grape traube'], ['mango', 'mango'], ['pineapple', 'pineapple ananas'], ['pears', 'pear birne'],
  ['milk', 'milk milch'], ['eggs', 'egg eier'], ['butter', 'butter'], ['yogurt', 'yogurt yoghurt joghurt curd quark'], ['cheese-slices', 'cheese_slice käse scheiben'], ['mozzarella', 'mozzarella'],
  ['parmesan', 'parmesan'], ['paneer', 'paneer'], ['cream', 'cream sahne'], ['cheddar', 'cheddar cheese käse'], ['chicken-mince', 'chicken_mince'], ['minced-beef', 'mince_beef hack'], ['chicken', 'chicken hähnchen huhn'],
  ['fish-fillet', 'fish fisch'], ['prawns', 'prawn shrimp garnele'], ['salmon', 'salmon lachs'], ['sausages', 'sausage wurst'], ['bacon', 'bacon speck'], ['ham', 'ham schinken'], ['turkey', 'turkey pute'], ['tuna', 'tuna thunfisch'],
  ['lamb-chops', 'lamb mutton lamm'], ['bread', 'bread brot'], ['baguette', 'baguette'], ['croissant', 'croissant'], ['rolls', 'roll brötchen'], ['toast', 'toast'], ['wraps', 'wrap tortilla'],
  ['chapati', 'chapati chapathi roti paratha'], ['naan', 'naan'], ['pita', 'pita'], ['pretzel', 'pretzel brezel'], ['cake', 'cake kuchen torte'], ['waffles', 'waffle waffel'],
  ['rice', 'rice reis'], ['wheat-flour', 'wheat_flour atta'], ['all-purpose-flour', 'flour mehl maida'], ['yeast', 'yeast hefe'], ['sugar', 'sugar zucker'], ['salt', 'salt salz'], ['olive-oil', 'olive_oil olivenöl'],
  ['sunflower-oil', 'oil öl'], ['penne', 'pasta penne spaghetti'], ['noodles', 'noodle nudel'], ['peppercorns', 'pepper pfeffer'], ['sesame', 'sesame sesam'], ['oats', 'oats haferflocken'], ['lentils', 'lentil dal linsen'],
  ['chickpeas', 'chickpea kichererbsen'], ['honey', 'honey honig'], ['jam', 'jam marmelade'], ['cereal', 'cereal cornflakes'], ['muesli', 'muesli müsli'], ['hummus', 'hummus humus'], ['cornflour', 'cornflour cornstarch'],
  ['nachos', 'nachos chips crisps'], ['canned-beans', 'canned_beans baked_beans'], ['mexican-spread', 'mexican_spread guacamole'], ['salsa', 'salsa'], ['refried-beans', 'refried_beans'], ['black-beans', 'black_beans'],
  ['jalapenos', 'jalapeno'], ['water', 'water wasser'], ['tea', 'tea tee'], ['coffee', 'coffee kaffee'], ['cola', 'cola coke'], ['lemonade', 'lemonade limo'], ['soda', 'soda fizzy carbonated beverage'],
  ['beer', 'beer bier'], ['whiskey', 'whiskey whisky'], ['vodka', 'vodka'], ['rum', 'rum'], ['gin', 'gin'],
  ['kitchen-paper', 'kitchen_tissue kitchen_roll küchenrolle'], ['toilet-paper', 'toilet_tissue toilet_paper klopapier'], ['plastic-bags', 'bag tüte beutel'], ['dish-soap', 'dish_soap spülmittel'],
  ['laundry-detergent', 'detergent waschmittel'], ['sponges', 'sponge schwamm'], ['foil', 'foil folie'], ['cling-film', 'cling_film frischhaltefolie'], ['candles', 'candle kerze'], ['batteries', 'battery batterie'],
  ['bin-liners', 'bin_liner trash_bag müllbeutel'], ['toothpaste', 'toothpaste zahnpasta'], ['ready-meal', 'ready_meal ready_to_eat fertiggericht'], ['pizza', 'pizza'], ['burger', 'burger'], ['egg-puff', 'egg_puff'],
  ['taco', 'taco'], ['burrito', 'burrito']
];
// v1.4: more neutral English and German words for pictures that already exist (checked after the list above).
PIC_WORDS.push.apply(PIC_WORDS, [
  ['milk', 'vollmilch frischmilch buttermilch hmilch'], ['eggs', 'ei eggs'], ['butter', 'margarine'], ['yogurt', 'skyr'],
  ['cheddar', 'kaese gouda emmentaler edam feta brie camembert'], ['cream', 'schlagsahne kochsahne'],
  ['oranges', 'mandarine mandarin clementine satsuma tangerine apfelsine'], ['capsicum', 'peperoni paprikaschote'],
  ['lettuce', 'eisbergsalat feldsalat rucola rocket arugula'], ['onions', 'shallot schalotte red_onion rote_zwiebel'], ['corn', 'sweetcorn maiskolben'],
  ['rice', 'basmati jasmine risotto'], ['penne', 'fusilli macaroni makkaroni tagliatelle lasagne farfalle rigatoni'],
  ['sunflower-oil', 'rapsoel sonnenblumenoel speiseoel'], ['jam', 'konfituere fruchtaufstrich'], ['cereal', 'cornflakes'], ['oats', 'oatmeal'],
  ['coffee', 'espresso kaffeebohnen'], ['tea', 'teebeutel kraeutertee green_tea black_tea'], ['chicken', 'haehnchenbrust chicken_breast poulet'],
  ['sausages', 'wuerstchen bratwurst'], ['minced-beef', 'beef rindfleisch rinderhack'],
  ['dish-soap', 'spuelmaschinentabs dishwasher_tablets geschirrspueler'], ['sponges', 'reiniger putzmittel cleaner'], ['bin-liners', 'muellsack muellsaecke']
]);
// v5.2: catalogue items that have no illustration of their own borrow the closest one until theirs is drawn
// (without this they showed their section's picture: tofu as a milk bottle, radish as tomatoes).
// Phrases go first so that a shorter word cannot win over them.
PIC_WORDS.unshift.apply(PIC_WORDS, [
  ['generic-box', 'gift_wrap gift_paper wrapping_paper geschenkpapier'], ['generic-bottle', 'soy_sauce sojasauce sweet_chilli_sauce'],
  ['generic-jar', 'curry_paste currypaste'], ['spinach', 'pak_choi'], ['coriander', 'curry_leaves chives schnittlauch dill'], ['coffee', 'hot_chocolate']
]);
PIC_WORDS.push.apply(PIC_WORDS, [
  ['spring-onions', 'leek lauch'], ['soup-vegetables', 'celery celeriac parsnip fennel sellerie pastinake fenchel'], ['beetroot', 'radish radieschen'],
  ['sweet-potato', 'pumpkin kürbis'], ['cabbage', 'brussels rosenkohl'], ['green-beans', 'asparagus spargel'], ['green-chilli', 'okra'],
  ['coconut-milk', 'coconut kokos'], ['generic-basket', 'kiwi melon peaches plums cherries apricots pomegranate papaya dates figs raisins'],
  ['butter', 'ghee'], ['yogurt', 'pudding dessert'], ['paneer', 'tofu'], ['lamb-chops', 'pork'], ['ham', 'salami'], ['fish-fillet', 'trout forelle'],
  ['tuna', 'sardines sardinen'], ['rolls', 'bagels'], ['cake', 'muffins'], ['croissant', 'pastry'], ['rice', 'couscous'], ['cornflour', 'semolina grieß'],
  ['pizza-sauce', 'ketchup'], ['burger-sauce', 'mustard senf'], ['generic-bottle', 'vinegar essig syrup deodorant mouthwash'],
  ['generic-jar', 'pesto pickles olives cinnamon cardamom tahini'], ['generic-box', 'stock_cubes brühe baking_powder backpulver momos dishwasher_tabs light_bulbs matches razors chocolate schokolade'],
  ['ground-coffee', 'cocoa kakao'], ['generic-bag', 'almonds cashews walnuts peanuts nuts nüsse fries pommes gummy'], ['ready-meal', 'soup suppe'],
  ['soda', 'energy_drink'], ['laundry-detergent', 'fabric_softener weichspüler'], ['baby-shampoo', 'shower_gel duschgel'], ['sanitiser', 'hand_soap handseife'], ['rusks', 'biscuits crackers kekse']
]);
// Words that name a whole section: used when a new section is typed, so it gets that section's picture.
var SEC_WORDS = [
  ['tomatoes', 'vegetable vegetables veggie veggies veg gemuese greens salad'], ['apples', 'fruit fruits obst berries'], ['milk', 'dairy molkerei eggs cheese'], ['chicken', 'meat fish seafood fleisch poultry'],
  ['bread', 'bakery baking baecker'], ['rice', 'pantry staples grains vorrat'], ['chilli-powder', 'spice spices gewuerze seasoning masala'], ['pasta-sauce', 'sauce sauces condiments dips'],
  ['nachos', 'snack snacks chips crisps knabberzeug nibbles'], ['cake', 'sweet sweets dessert desserts candy treats suesses'], ['cereal', 'breakfast fruehstueck'], ['ice-cream', 'frozen tiefkuehl'],
  ['orange-juice', 'drink drinks beverage beverages getraenke'], ['red-wine', 'liquor alcohol spirits'], ['diapers', 'baby babies infant toddler kids kid child children kind'],
  ['sponges', 'household cleaning cleaner laundry haushalt'], ['toothpaste', 'bathroom hygiene toiletries personal care health pharmacy drogerie'], ['kitchen-paper', 'paper'], ['generic-bottle', 'bottle bottles'],
  ['generic-basket', 'other misc sonstiges']
];
// Items and sections added to the built-in catalogue after v1: merged into saved data once (see mergeCatalogue in app.js).
var V11 = { secs: ['baby'], items: ['baby-cereal', 'baby-muesli', 'formula', 'baby-food-jar', 'fruit-pouch', 'baby-snacks', 'rusks', 'diapers', 'wipes', 'baby-lotion', 'baby-shampoo', 'nappy-cream', 'baby-bottle', 'tissues', 'napkins', 'pacifier', 'baby-bib', 'sippy-cup', 'baby-spoon', 'teether', 'baby-toothbrush', 'cotton-buds', 'sanitiser', 'plasters'] };

var MEALS = [
  { id: 'pizza', name: 'Pizza', pic: 'pizza', modeLabel: 'How to make the pizza base',
    rest: ['pizza-sauce', 'mozzarella', 'capsicum', 'onions', 'mushrooms'],
    modes: [{ id: 'scratch', label: 'Make the base', title: 'Base from scratch', ids: ['all-purpose-flour', 'yeast', 'olive-oil', 'salt', 'sugar'] },
            { id: 'ready', label: 'Buy pizza base', title: 'Ready base', ids: ['pizza-base'] }] },
  { id: 'burger', name: 'Burger', pic: 'burger', modeLabel: 'How to get the burger buns',
    rest: ['chicken-mince', 'cheese-slices', 'lettuce', 'tomatoes', 'onions', 'burger-sauce'],
    modes: [{ id: 'scratch', label: 'Bake the buns', title: 'Buns from scratch', ids: ['all-purpose-flour', 'yeast', 'milk', 'butter', 'sugar', 'sesame'] },
            { id: 'ready', label: 'Buy burger buns', title: 'Ready buns', ids: ['burger-buns'] }] },
  { id: 'eggpuff', name: 'Egg puff', pic: 'egg-puff', rest: ['puff-pastry', 'eggs', 'onions', 'tomatoes', 'chilli-powder', 'coriander'], modes: [] }
];

// ---- Units ----
var ALL_UNITS = ['pc', 'kg', 'g', 'L', 'pack'];
var UNIT_NAME = { pc: 'Pieces', kg: 'Kilograms', g: 'Grams', L: 'Litres', pack: 'Packs' };
var STEPS = { pc: [1, 2, 3, 4, 5], pack: [1, 2, 3, 4, 5], kg: [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5], L: [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5], g: [100, 200, 250, 300, 400, 500, 750, 1000] };
var FIRST = { pc: 1, pack: 1, kg: 1, L: 1, g: 500 };
// Checked in order; English and German words.
var UNIT_RULES = [
  [['coconut milk'], ['pc']], [['berr', 'beere'], ['pack', 'kg']], [['plant milk', 'milk', 'milch'], ['pc']],
  [['avocado', 'cucumber', 'gurke', 'broccoli', 'brokkoli', 'cauliflower', 'blumenkohl', 'cabbage', 'kohl', 'lettuce', 'salat', 'zucchini', 'capsicum', 'paprika', 'aubergine', 'corn', 'pineapple', 'mango'], ['pc', 'kg']],
  [['tomato', 'tomate', 'onion', 'zwiebel', 'potato', 'kartoffel', 'carrot', 'karotte', 'banana', 'banane', 'apple', 'apfel', 'lemon', 'zitrone', 'orange', 'pear', 'grape'], ['kg', 'pc']],
  [['garlic', 'ginger', 'chilli', 'coriander', 'mint', 'herb'], ['pc', 'g', 'pack']], [['mushroom', 'pilz'], ['g', 'pack']], [['mince', 'hack'], ['g', 'kg']],
  [['chicken', 'fish', 'prawn', 'salmon', 'tuna', 'meat', 'lamb', 'sausage', 'bacon', 'ham', 'turkey'], ['kg', 'g', 'pack']],
  [['wine', 'beer', 'whiskey', 'vodka', 'rum', 'gin', 'cola', 'soda', 'lemonade', 'tonic', 'water', 'juice', 'oil'], ['pc', 'L', 'pack']],
  [['rice', 'flour', 'sugar', 'oats', 'pasta', 'lentil', 'chickpea'], ['kg', 'pack']], [['salt', 'pepper', 'powder', 'yeast', 'sesame'], ['pack', 'g']],
  [['yogurt', 'cheese', 'mozzarella', 'butter', 'cream', 'paneer', 'parmesan'], ['pc', 'g']], [['egg'], ['pc', 'pack']]
];
var SEC_UNITS = { snacks: ['pack', 'pc'], care: ['pc', 'pack'], veg: ['pc', 'kg'], fruit: ['pc', 'kg'], dairy: ['pc'], meat: ['kg', 'pack'], bakery: ['pc', 'pack'], pantry: ['pack', 'kg'], frozen: ['pack'], drinks: ['pc', 'pack'], liquor: ['pc', 'pack'], baby: ['pack', 'pc'], household: ['pack', 'pc'] };
