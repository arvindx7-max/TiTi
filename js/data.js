/* TiTi built-in catalogue: neutral starter data. Anything personal lives only in the browser on the user's device. */
'use strict';

var SECTIONS = [
  ['veg', 'Vegetables', 'tomatoes'], ['fruit', 'Fruits', 'apples'], ['dairy', 'Dairy & eggs', 'milk'],
  ['meat', 'Meat & fish', 'chicken'], ['bakery', 'Bakery', 'bread'], ['pantry', 'Pantry & spices', 'rice'],
  ['frozen', 'Frozen', 'ice-cream'], ['drinks', 'Drinks', 'orange-juice'], ['liquor', 'Liquor', 'red-wine'], ['baby', 'Baby', 'diapers'],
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
  ['ready-meal', 'Ready meal', 'other', 'ready to eat', 'fertiggericht']
];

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
var SEC_UNITS = { veg: ['pc', 'kg'], fruit: ['pc', 'kg'], dairy: ['pc'], meat: ['kg', 'pack'], bakery: ['pc', 'pack'], pantry: ['pack', 'kg'], frozen: ['pack'], drinks: ['pc', 'pack'], liquor: ['pc', 'pack'], baby: ['pack', 'pc'], household: ['pack', 'pc'] };
