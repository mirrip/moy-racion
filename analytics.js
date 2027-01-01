/* Long-term daily aggregates; no recipes, keys or network requests in this module. */
const RacionAnalytics = (() => {
  'use strict';
  const PAIRS = {met_cys: ['met', 'cys'], phe_tyr: ['phe', 'tyr']};
  const data = {...NUTRITION_DATA, nutrients: [...NUTRITION_DATA.nutrients,
    {id: 'met_cys', name: 'Метионин + цистеин', unit: 'g', group: 'amino'},
    {id: 'phe_tyr', name: 'Фенилаланин + тирозин', unit: 'g', group: 'amino'}]};
  const map = {vd: 'd'};
  const uncertainComposition={"almond_milk":["mufa","pufa","sfa","starch","sugars","trans"],"barley_groats":["cu","mufa","na","pufa","salt","se","sfa","trans","zn"],"beef_heart":["starch","sugars"],"beef_kidney":["starch","sugars"],"beef_stew_canned":["ala","arg","asp","cys","glu","gly","his","ile","leu","lys","met","na","phe","pro","salt","ser","thr","trp","tyr","val"],"bread_rye":["mufa","pufa","sfa","trans"],"buckwheat_green":["iod","starch","sugars"],"butter_70":["ala","arg","asp","cys","glu","gly","his","ile","leu","lys","met","phe","pro","ser","thr","trp","tyr","val"],"cheese_brie":["ala","arg","asp","b6","cys","fe","glu","gly","his","ile","leu","lys","met","mufa","phe","pro","pufa","ser","sfa","thr","trans","trp","tyr","val"],"cheese_russian":["ala","arg","asp","cys","glu","gly","his","ile","leu","lys","met","phe","pro","ser","thr","trp","tyr","val"],"cilantro":["ala","arg","asp","cys","glu","gly","his","ile","leu","lys","met","phe","pro","ser","thr","trp","tyr","val"],"cod_liver":["salt","starch","sugars"],"cottage":["na","salt","starch","sugars"],"cottage_0":["chol","fe","na","ret","salt","se","starch","sugars"],"cottage_9":["starch","sugars"],"ginger_ground":["n3","n6","pufa"],"herring_salted":["ala","arg","asp","cys","glu","gly","his","ile","leu","lys","met","phe","pro","ser","thr","trp","tyr","val"],"lamb_mince":["n3","n6","pufa"],"lavash_thin":["starch","sugars"],"mackerel_canned":["ala","arg","asp","cys","glu","gly","his","ile","leu","lys","met","phe","pro","ser","thr","trp","tyr","val"],"mascarpone":["na","salt","starch","sugars"],"mayonnaise":["starch","sugars"],"mince_mixed":["ala","arg","asp","cys","fe","glu","gly","his","ile","leu","lys","met","phe","pro","ser","thr","trp","tyr","val"],"mushrooms_canned":["starch","sugars"],"oat":["b6","mufa","pufa","sfa","trans"],"oat_milk":["sfa","starch","sugars"],"peas":["mufa","pufa","sfa","trans"],"peas_split":["n3","n6","pufa","sfa","starch","sugars"],"poppy_seeds":["ala","arg","asp","cys","glu","gly","his","ile","leu","lys","met","phe","pro","ser","thr","trp","tyr","val"],"pork_kidney":["starch","sugars"],"potato_starch":["ala","arg","asp","cu","cys","glu","gly","his","ile","leu","lys","met","na","phe","pro","salt","ser","thr","trp","tyr","val"],"raisins":["mufa","pufa","sfa","trans"],"rice_flour":["fe","mufa","pufa","sfa","trans"],"rice_round":["mufa","pufa","sfa","trans"],"rye_bran":["salt","starch","sugars"],"salo":["ca","fe","mufa","na","ph","pufa","salt","sfa","trans"],"sesame":["ala","arg","asp","b6","ca","cys","fe","glu","gly","his","ile","leu","lys","met","mufa","phe","pro","pufa","ser","sfa","thr","trans","trp","tyr","val"],"skyr":["ala","arg","asp","cys","glu","gly","his","ile","leu","lys","met","mn","phe","pro","ser","thr","trp","tyr","val"],"sourcream_10":["n3","n6","pufa","starch","sugars"],"soy_meat":["ala","arg","asp","cys","glu","gly","his","ile","leu","lys","met","mufa","phe","pro","pufa","ser","sfa","thr","trans","trp","tyr","val"],"soy_milk":["se","starch","sugars"],"sprats_canned":["ala","arg","asp","cys","glu","gly","his","ile","leu","lys","met","phe","pro","ser","thr","trp","tyr","val"],"sundried_tomato":["ala","arg","asp","cys","glu","gly","his","ile","leu","lys","met","phe","pro","ser","starch","sugars","thr","trp","tyr","val"],"sunflower_seeds":["ala","arg","asp","cys","glu","gly","his","ile","leu","lys","met","phe","pro","ser","thr","trp","tyr","val"],"veal":["ala","arg","asp","cys","glu","gly","his","ile","iod","leu","lys","met","phe","pro","ser","thr","trp","tyr","val"],"eggs":["b6","vd"],"green_onion":["b6"],"pollock":["b6","ph"],"pumpkin":["b6","na"],"rice_flakes":["b6","ca","na","salt"],"duck_breast":["ca","zn"],"cottage_2":["chol","na","ret","salt"],"cheese":["cl","fe","se"],"chicken":["cl"],"wheat_groats":["cu","fe","mn","na","ph","salt","sfa","zn"],"kefir":["fe","vc"],"milk_evaporated":["fe","vd"],"pickles":["fe"],"pomegranate":["fe"],"rice":["fe","salt"],"sugar":["fe"],"turkey_thigh":["fe","zn"],"udon":["fe"],"beans_white":["iod"],"carp":["iod"],"catfish":["iod"],"chickpeas":["iod"],"lamb_leg":["iod","trans"],"mackerel":["iod","trans"],"pink_salmon":["iod"],"pork_tenderloin":["iod"],"rabbit":["iod"],"salmon":["iod"],"squid":["iod"],"beet":["mn"],"cream_10":["mn"],"cream_20":["mn"],"honey":["na","ph"],"prostokvasha":["na","salt","vd"],"sourcream":["na","salt","vc"],"liver":["ret"],"pasta_durum":["salt"],"rice_basmati":["salt"],"cabbage":["se"],"wheat_flour":["se"],"pear":["sfa"],"beef_liver":["vc"],"ryazhenka":["vc"],"sweet_potato":["vc"],"beef_chuck":["vd"],"chicken_whole":["vd"],"sardine_oil":["vd"]};
  const conditionalComposition={"allspice":["ala","arg","asp","b5","b7","choline","cl","cr","cys","fl","glu","gly","his","ile","iod","leu","lys","met","mo","phe","pro","s","ser","starch","sugars","thr","trans","trp","tyr","val","ve","vk"],"almond_milk":["b1","b6","car","choline","cr","fl","met","n3","ret","se","trans","va","vc","vd","vk"],"almond_paste":["sugar_add","trans"],"applesauce":["arg","choline","cys","glu","gly","his","ile","leu","lys","met","phe","pro","s","ser","thr","trans","trp","tyr","val","vd"],"apricot":["n3","vd"],"arugula":["fl","starch"],"avocado_oil":["b7","choline","cl","cr","cys","fl","iod","mo","s","starch","sugars","va","vd","vk"],"baking_powder":["ala","arg","asp","b7","cr","cys","fl","glu","gly","his","ile","iod","leu","lys","met","mufa","n3","n6","phe","pro","pufa","s","ser","sfa","thr","trans","tyr","val"],"barley_groats":["choline","trans","va","vc","vd"],"basil":["b7","cl","cr","fl","mo","vd"],"bay_leaf":["ala","arg","asp","b5","b7","choline","cl","cr","cys","fl","glu","gly","his","ile","iod","leu","lys","met","mo","phe","pro","s","ser","starch","sugars","thr","trans","trp","tyr","val","ve","vk"],"beans":["n3","n6","sugar_add","trans"],"beans_tomato":["sugar_add"],"beans_white":["vd"],"beef":["sugars"],"beef_brisket":["sugars"],"beef_chuck":["fl","mo","starch","sugars"],"beef_heart":["choline","mo"],"beef_kidney":["choline"],"beef_stew_canned":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","pufa","s","se","ser","sugar_add","thr","trans","trp","tyr","val","vd","ve","vk","zn"],"beef_tenderloin":["sugars"],"beef_tongue":["choline","fl","iod","mo","trans"],"beef_tripe":["asp","cl","cys","fl","iod","sugars"],"beet":["mo"],"beet_boiled":["mo"],"berries":["ala","arg","asp","b1","b2","b3","b5","b6","b7","ca","car","choline","cl","cr","cu","cys","fe","fl","fol","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","mufa","n3","n6","na","ph","phe","pro","pufa","ret","s","salt","se","ser","sfa","starch","sugars","thr","trans","trp","tyr","va","val","vc","vd","ve","vk","zn"],"blueberry":["fl","n3","n6","vd"],"bread":["sugar_add"],"bread_rye":["sugar_add"],"bread_white":["ala","arg","asp","b7","cr","cys","glu","gly","his","ile","leu","lys","met","phe","pro","s","ser","sugar_add","thr","trp","tyr","val"],"breadcrumbs":["sugar_add","trans"],"brown_sugar":["ala","arg","asp","cl","cr","cys","fl","glu","gly","his","ile","leu","lys","met","mo","n3","n6","phe","pro","s","ser","thr","tyr","val","vd","vk"],"buckwheat":["b7","iod","trans","va"],"buckwheat_flakes":["ala","arg","asp","b5","b7","car","choline","cl","cr","cys","fl","glu","gly","his","ile","leu","lys","met","mn","mo","mufa","n3","phe","pro","ret","s","se","ser","sfa","sugars","thr","trans","trp","tyr","va","val","vc","vd","ve","vk"],"buckwheat_green":["choline","trans","vc","vd"],"bulgur":["fl"],"butter_70":["ala","arg","asp","b1","b12","b2","b3","b5","b6","b7","ca","car","chol","choline","cl","cr","cu","cys","fe","fl","fol","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","mufa","n3","n6","na","ph","phe","pro","pufa","ret","s","salt","se","ser","starch","sugar_add","thr","trans","trp","tyr","va","val","vc","vd","ve","vk","zn"],"camelina_oil":["ala","arg","asp","b1","b2","b3","b5","b6","b7","ca","car","choline","cl","cr","cu","cys","fe","fl","fol","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","mufa","n3","n6","na","ph","phe","pro","pufa","ret","s","salt","se","ser","sfa","starch","sugars","thr","trans","trp","tyr","va","val","vc","vd","vk","zn"],"capers":["cys","met","s","starch","sugar_add","trans","trp"],"carp":["b7","car","cr","fol","mo","sugars","trans","vd"],"cashews":["choline"],"catfish":["b7","car","cr","fol","mo","sugars","vd"],"cheese":["choline","fl","fol","mo","starch","vd","vk"],"cheese_brie":["ala","arg","asp","b5","b7","car","chol","choline","cl","cys","glu","gly","his","ile","iod","leu","lys","met","mufa","phe","pro","ret","s","se","ser","starch","sugar_add","sugars","thr","tyr","va","val","vc","vd","ve","vk"],"cheese_russian":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","pufa","s","se","ser","thr","trans","trp","tyr","val","vd","ve","vk","zn"],"cherry_sour":["ala","arg","asp","b7","cl","cr","cys","fl","glu","gly","his","ile","iod","leu","lys","met","mo","phe","pro","s","ser","starch","thr","trans","trp","tyr","val"],"cherry_sweet":["trans","vd"],"cherry_tomato":["choline","n3","n6","vd"],"chia":["choline","vd"],"chicken_feet":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","n3","n6","phe","pro","s","se","ser","starch","thr","trans","trp","tyr","va","val","vd","ve","vk","zn"],"chicken_gizzards":["choline","cl","fl","iod"],"chicken_hearts":["choline","cl","fl","iod","trans","vk"],"chicken_leg":["fl","mo","starch"],"chicken_mince":["cl","fl","starch"],"chicken_thigh_fillet":["starch"],"chicken_whole":["sugars"],"chicken_wings":["sugars"],"chickpea_flour":["choline","fl","mo","trans"],"chickpeas":["vd"],"chickpeas_canned":["choline","vd"],"chili_fresh":["b7","cl","cr","fl","mo","starch","trans"],"cilantro":["cl","fl"],"cinnamon":["cl","fl","starch"],"citric_acid":["salt","va","vd"],"clams":["b7","cl","cr","fl","mo"],"cloves":["cl","fl"],"coconut_flakes":["vd"],"coconut_milk":["n3"],"coconut_oil":["b7","cr","cys","fl","iod","mo","s"],"cod":["mo","sugars","trans"],"cod_liver":["choline","trans","vk"],"corn":["cr","trans"],"corn_grits":["cr","mo"],"corn_oil":["cl","cys","fl","s","sugars"],"cottage":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","pufa","s","se","ser","thr","trans","trp","tyr","val","vd","ve","vk","zn"],"cottage_0":["ala","arg","asp","b5","b7","choline","cl","cys","glu","gly","his","ile","leu","lys","met","mufa","phe","pro","s","ser","thr","tyr","val","vd","ve","vk"],"cottage_2":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","pufa","s","se","ser","thr","trans","trp","tyr","val","vd","ve","vk","zn"],"cottage_9":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","pufa","s","se","ser","thr","trans","trp","tyr","val","vd","ve","vk","zn"],"cottage_grain":["b7"],"couscous":["choline","fl","vk"],"cream_10":["b7","cl","cr","fl","iod","mo","trans","vk"],"cream_20":["b7","cl","cr","fl","iod","mo","trans","vk"],"cream_33":["ala","arg","asp","b1","b12","b2","b3","b5","b6","b7","ca","car","chol","choline","cl","cr","cu","cys","fe","fl","fol","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","mufa","n3","n6","na","ph","phe","pro","pufa","ret","s","salt","se","ser","sfa","starch","sugars","thr","trans","trp","tyr","va","val","vc","vd","ve","vk","zn"],"cream_cheese":["cl","fl"],"crispbread":["cr","fl","iod","mo","sugar_add","trans"],"daikon":["cl","fl","trans"],"dark_chocolate":["ala","arg","asp","b7","choline","cl","cr","cys","fl","glu","gly","his","ile","iod","leu","lys","met","mo","n3","n6","phe","pro","ret","s","ser","starch","sugar_add","thr","trp","tyr","va","val","vc","vd"],"dates":["fl"],"dill_dried":["ala","arg","asp","b5","b7","choline","cl","cr","cys","fl","glu","gly","his","ile","leu","lys","met","mo","phe","pro","s","se","ser","thr","trans","trp","tyr","val","ve","vk"],"dried_apples":["mufa","n3","n6","vd"],"dried_cranberry":["ala","arg","asp","b5","b7","cl","cr","cys","fl","glu","gly","his","ile","iod","leu","lys","met","mo","n3","n6","phe","pro","ret","s","ser","starch","sugar_add","sugars","thr","trp","tyr","va","val","vd"],"dried_figs":["fl","vd"],"dried_mango":["fl","his","ile","met","mo","phe","pro","ret","sugar_add","trp","tyr","vd"],"duck":["sugars"],"duck_breast":["b5","b7","car","choline","cl","cr","cu","fl","mn","mo","starch","sugars","trans","vd","ve","vk"],"edamame":["cl","cr","fl","iod","n3","n6","ret","vd"],"flour_wholewheat":["vd"],"gelatin":["cl","cr","fl","mo"],"ginger_ground":["fl","n3","vd"],"grapeseed_oil":["b7","choline","cl","cys","fl","mo","s"],"green_beans":["choline"],"green_onion":["cys"],"hake":["car","mo","sugars","trans","vc","vd"],"herbs":["ala","arg","asp","b1","b2","b3","b5","b6","b7","ca","car","choline","cl","cr","cu","cys","fe","fl","fol","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","mufa","n3","n6","na","ph","phe","pro","pufa","ret","s","salt","se","ser","sfa","starch","sugars","thr","trans","trp","tyr","va","val","vc","vd","ve","vk","zn"],"herbs_italian":["ala","arg","asp","b1","b2","b3","b5","b6","b7","ca","car","choline","cl","cr","cu","cys","fe","fl","fol","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","mufa","n3","n6","na","ph","phe","pro","pufa","ret","s","salt","se","ser","sfa","starch","sugars","thr","trans","trp","tyr","va","val","vc","vd","ve","vk","zn"],"herring_salted":["ala","asp","car","choline","glu","gly","his","pro","se","ser","sugar_add","sugars","trans"],"honey":["starch"],"horseradish":["ala","arg","asp","b7","cl","cr","cys","fl","glu","gly","his","ile","iod","leu","lys","met","mo","phe","pro","ser","sugar_add","thr","trans","trp","tyr","val"],"hummus":["sugar_add","trans"],"jam":["b7","cr","mo","s","starch","sugar_add"],"kefir":["ala","arg","asp","b7","cl","cr","cys","fl","glu","gly","his","ile","iod","leu","lys","met","mo","n3","n6","phe","pro","s","ser","thr","trp","tyr","val","vd"],"kefir_25":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","pufa","s","se","ser","thr","trans","trp","tyr","val","vd","ve","vk","zn"],"kefir_32":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","pufa","s","se","ser","thr","trans","trp","tyr","val","vd","ve","vk","zn"],"khmeli_suneli":["ala","arg","asp","b1","b2","b3","b5","b6","b7","ca","car","choline","cl","cr","cu","cys","fe","fl","fol","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","mufa","n3","n6","na","ph","phe","pro","pufa","ret","s","salt","se","ser","sfa","starch","sugars","thr","trans","trp","tyr","va","val","vc","vd","ve","vk","zn"],"lamb":["fl","sugars"],"lamb_leg":["choline","mo","starch","sugars","vd","vk"],"lamb_mince":["ala","arg","asp","cr","cys","glu","gly","his","ile","leu","lys","met","mo","n3","n6","phe","pro","ser","starch","sugars","thr","tyr","val","vd"],"lavash":["ala","arg","asp","b1","b2","b3","b7","ca","cl","cr","cys","fl","fol","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","mufa","n3","n6","ph","phe","pro","pufa","s","ser","starch","sugar_add","thr","trans","trp","tyr","va","val","vd","zn"],"lavash_thin":["ala","arg","asp","b1","b2","b3","b5","b6","b7","ca","car","choline","cl","cr","cu","cys","fe","fl","fol","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","mufa","n3","n6","na","ph","phe","pro","pufa","ret","s","salt","se","ser","sfa","starch","sugar_add","sugars","thr","trans","trp","tyr","va","val","vc","vd","ve","vk","zn"],"leek":["vd"],"lemon":["starch","trans"],"lentils":["choline","trans","vd"],"lentils_green":["fl","iod","trans"],"lime":["mo","trans"],"lingonberry":["ala","arg","asp","b1","b2","b3","b5","b6","b7","ca","car","choline","cl","cr","cu","cys","fe","fl","fol","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","mufa","n3","n6","na","ph","phe","pro","pufa","ret","s","salt","se","ser","sfa","starch","sugars","thr","trans","trp","tyr","va","val","vc","vd","ve","vk","zn"],"linseed_oil":["ala","arg","asp","b5","b7","cl","cr","cys","fl","glu","gly","his","ile","leu","lys","met","mo","phe","pro","s","ser","thr","trp","tyr","val"],"liver":["fl"],"mackerel":["sugars"],"mackerel_canned":["sugars","trans"],"mandarin":["b7","mo","trans"],"margarine":["ala","arg","asp","cr","cys","fl","glu","gly","his","ile","iod","leu","lys","met","mo","phe","pro","ret","s","ser","starch","sugar_add","sugars","thr","trp","tyr","va","val"],"mascarpone":["choline","sugar_add"],"mayonnaise":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","s","se","ser","starch","sugar_add","thr","trans","trp","tyr","val","vc","vd","ve","vk","zn"],"melon":["cl","fl","ret","trans","vd"],"milk":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","pufa","s","se","ser","thr","trans","trp","tyr","val","vd","ve","vk","zn"],"milk_05":["choline","fl","starch","trans","vd","vk"],"milk_15":["choline","vd"],"milk_32":["b7","choline","cl","cr","fl","fol","iod","n3","n6","trans","vd"],"milk_baked":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","pufa","s","se","ser","thr","trans","trp","tyr","val","vd","ve","vk","zn"],"milk_evaporated":["trans"],"millet":["choline","trans"],"mince_mixed":["choline","se","sugars","trans"],"mung":["fl","trans"],"mushrooms_canned":["sugar_add","trans"],"mussels":["car"],"mustard":["sugar_add"],"mustard_oil":["b7","choline","cl","cr","cys","fl","iod","mo","s","starch","sugars","trans","va","vd","vk"],"nectarine":["mo","trans","vd"],"noodles_egg":["choline","cr","mo","trans"],"nutmeg":["cl","fl","n3","trans"],"oat_milk":["choline","fl","his","ile","met","vd","vk"],"oliveoil":["cys"],"olives_black":["b7","cl","cr","cys","fl","mo","starch","trans","trp"],"olives_green":["b7","cr","cys","fl","mo","starch"],"orange":["starch"],"oyster_mush":["cl","fl","trans"],"paprika":["cl","fl"],"pasta":["choline","cr","mo","vd"],"pasta_durum":["choline","cr","mo","vd"],"peach":["vd"],"peaches_canned":["cr","iod","mo","starch","sugar_add"],"peanut_butter":["choline","cl","fl","ret","vc","vd"],"pear":["starch"],"peas":["vd"],"peas_canned":["trans"],"peas_split":["cr","iod","mo","n3","n6"],"pepper":["fl"],"persimmon":["cl","fl","starch","trans"],"pickles":["b7","cl","cr","mo","starch","sugar_add","trans"],"pine_nuts":["cr","iod","mo","vd"],"pineapple":["choline","trans","vd"],"pineapple_canned":["mo","starch","sugar_add"],"pink_salmon":["mo","sugars"],"pink_salmon_can":["choline","vk"],"pistachios":["choline"],"plum":["vd"],"pollock":["choline","sugars","va"],"pollock_liver_canned":["ala","arg","asp","b1","b12","b2","b3","b5","b6","b7","ca","car","chol","choline","cl","cr","cu","cys","fe","fl","fol","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","mufa","n3","n6","na","ph","phe","pro","pufa","ret","s","salt","se","ser","sfa","starch","sugar_add","sugars","thr","trans","trp","tyr","va","val","vc","vd","ve","vk","zn"],"pomegranate":["fl","mo"],"pomelo":["ala","choline","cys","gly","his","ile","leu","lys","met","mo","n3","phe","s","se","ser","starch","thr","trans","tyr","val","vd"],"poppy_seeds":["cl","fl"],"pork_heart":["choline","vk"],"pork_kidney":["choline","fl","trans","vk"],"pork_liver":["choline","trans"],"pork_loin":["cr","iod","mo","starch","sugars"],"pork_mince":["cl","fl","sugars","vk"],"pork_ribs":["cr","iod","mo","n3","n6","starch","sugars"],"pork_shoulder":["cr","fl","iod","mo","starch","sugars"],"pork_stew_canned":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","pufa","s","se","ser","sugar_add","thr","trans","trp","tyr","val","vd","ve","vk","zn"],"pork_tenderloin":["car","cr","mo","sugars","vk"],"pork_tongue":["choline","cl","cr","fl","iod","mo","sugars","trans"],"potato_starch":["b5","choline","va","vd","ve","vk"],"prostokvasha":["choline","cys","n3","se","trans"],"pumpkin":["fl","trans"],"pumpkin_oil":["b1","b2","b3","b5","b6","b7","car","choline","cl","cys","fl","fol","iod","ph","s","se","sugars","trans","va","vc","vd","ve"],"quinoa":["fl","trans","vd"],"rabbit":["car","choline","starch","sugars","vd","vk"],"raisins":["starch","vd"],"rapeseed_oil":["cys","sugars","vd"],"raspberry":["choline","cl","cr","fl","iod","met","ret","trans","vd"],"red_cabbage":["vd"],"rice":["vd"],"rice_basmati":["ala","arg","asp","b2","cr","cys","fl","glu","gly","his","ile","leu","lys","met","mo","n3","phe","pro","s","ser","thr","trans","trp","tyr","val","vd"],"rice_flakes":["car","choline","cl","fl","iod","mufa","n3","n6","pufa","ret","se","sfa","sugars","trans","va","vc","vd"],"rice_flour":["trans"],"rice_milk":["ala","asp","b7","cr","fl","gly","his","ile","leu","lys","met","phe","pro","s","ser","trp","tyr","va","val"],"rice_noodles":["trans"],"rice_parboiled":["car","choline","trans","vd"],"rice_round":["ala","arg","asp","choline","cys","fl","glu","gly","his","ile","leu","lys","met","phe","pro","s","ser","starch","sugars","thr","trp","tyr","val","vd","vk"],"ricotta":["fl"],"ryazhenka":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","pufa","s","se","ser","thr","trans","trp","tyr","val","vd","ve","vk","zn"],"rye_bran":["ala","arg","asp","b1","b2","b3","b5","b6","b7","ca","car","choline","cl","cr","cu","cys","fl","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","ph","phe","pro","ret","s","se","ser","thr","trp","tyr","va","val","vc","vd","ve","vk","zn"],"salo":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","s","se","ser","starch","thr","trans","trp","tyr","val","vc","vd","ve","vk","zn"],"salt":["s"],"sardine_oil":["sugars"],"sauerkraut":["sugar_add","trans"],"saury_canned":["ala","arg","asp","b1","b12","b2","b3","b5","b6","b7","ca","car","chol","choline","cl","cr","cu","cys","fe","fl","fol","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","mufa","n3","n6","na","ph","phe","pro","pufa","ret","s","salt","se","ser","sfa","starch","sugars","thr","trans","trp","tyr","va","val","vc","vd","ve","vk","zn"],"scallop":["cr","mo"],"seaweed":["ala","arg","asp","b1","b12","b2","b3","b5","b6","b7","ca","car","chol","choline","cl","cr","cu","cys","fe","fl","fol","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","mufa","n3","n6","na","ph","phe","pro","pufa","ret","s","salt","se","ser","sfa","starch","sugar_add","sugars","thr","trans","trp","tyr","va","val","vc","vd","ve","vk","zn"],"seeds":["cl","fl"],"semolina":["choline","trans"],"sesame":["fl"],"sesame_oil":["ala","arg","asp","b7","cl","cr","cys","fl","glu","gly","his","ile","iod","leu","lys","met","mn","mo","phe","pro","s","ser","sugars","thr","trans","trp","tyr","val"],"shrimp":["cr","mo"],"skyr":["choline","n3","se","starch","trans","vc","vd","vk"],"soba":["b7","choline","cl","cr","fl","iod","mo","se","starch","sugars","trans","va","vk"],"sourcream":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","pufa","s","se","ser","thr","trans","trp","tyr","val","vd","ve","vk","zn"],"sourcream_10":["choline","cys","n3","se","trans"],"sourcream_20":["cys","n3","se","trans"],"soy_meat":["b12","cl","fl","iod","ret","starch","sugar_add","trans","vd"],"soy_milk":["choline","vd"],"spelt":["choline","cr","mo","trans","va","vc","vd"],"sprats_canned":["ala","arg","asp","b12","b5","b6","b7","choline","cl","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","pufa","s","se","ser","thr","trans","trp","tyr","val","vd","ve","vk","zn"],"squid":["b7","cl","cr","fl","mo","n3","vd"],"sundried_tomato":["mo"],"sunflower_seeds":["vd"],"sunoil":["cys","mo","sugars","vd"],"sweet_potato":["cr","fl","mo"],"tahini":["choline","cl","fl","trans","vd","vk"],"tilapia":["b7","cl","fl","starch"],"tofu":["b12","car","choline","cr","starch","trans","va","vc","vd"],"tomato_paste":["sugar_add","trans"],"tomato_puree":["sugar_add","trans"],"trout":["ala","arg","asp","b1","b12","b2","b3","b5","b6","b7","ca","car","chol","choline","cl","cr","cu","cys","fe","fl","fol","glu","gly","his","ile","iod","k","leu","lys","met","mg","mn","mo","mufa","n3","n6","na","ph","phe","pro","pufa","ret","s","salt","se","ser","sfa","starch","sugars","thr","trans","trp","tyr","va","val","vc","vd","ve","vk","zn"],"tuna":["cr","mo","starch","sugar_add","sugars"],"turkey_mince":["b7","choline","cl","cr","fl","iod","mo","starch","sugars"],"turkey_thigh":["b7","cl","cr","fl","iod","mo","starch","sugars"],"udon":["ala","arg","asp","choline","cl","cys","fl","glu","gly","his","ile","leu","lys","met","mufa","n3","n6","phe","pro","pufa","ret","s","ser","sfa","starch","sugars","thr","trans","trp","tyr","va","val","vc","vd","vk"],"vanilla_sugar":["ala","arg","asp","b1","b2","b3","b5","b6","b7","car","choline","cr","cu","cys","fl","fol","glu","gly","his","ile","iod","leu","lys","met","mg","mo","mufa","n3","n6","phe","pro","pufa","s","se","ser","sfa","thr","trans","trp","tyr","va","val","vc","vd","ve","vk","zn"],"vanillin":["car","ret","salt","va","vc","vd","ve","vk"],"veal":["choline","mo","trans"],"vegmix":["b7","choline","cl","cr","fl","iod","mo","starch","sugars","trans","va","vk"],"vinegar_apple":["b7","choline","fl","iod","mufa","n3","n6","pufa","s","sfa","trans","va"],"vinegar_table":["fl","iod","sfa"],"wheat_flour":["trans"],"wheat_groats":["choline","cr","fl","iod","mo","mufa","se","trans","vd","vk"],"yeast":["cl","fl","trans"],"yogurt":["ala","arg","asp","choline","cys","fl","glu","gly","his","ile","leu","lys","met","mo","phe","pro","s","ser","thr","trp","tyr","val","vc","vk"],"yogurt_greek0":["ala","arg","asp","b7","cl","cr","cys","fl","glu","gly","his","ile","leu","lys","met","mo","phe","pro","s","ser","starch","thr","trp","tyr","val"],"yogurt_plain":["ala","arg","asp","b12","b5","b6","b7","cl","cr","cu","cys","fol","glu","gly","his","ile","leu","lys","met","mn","mo","mufa","n3","n6","phe","pro","pufa","s","ser","thr","trans","trp","tyr","val","vd","zn"]};
  const uncertain=(id,k)=>uncertainComposition[id]?.includes(k)||conditionalComposition[id]?.includes(k);
  const finite = x => typeof x === 'number' && Number.isFinite(x);
  function dish(d) {
    const values = {}, known = {}, omitted = {};
    const fromProducts=!!d.nutrientsFromProducts&&Array.isArray(d.ing)&&d.ing.length>0;
    for (const n of data.nutrients) {
      if (PAIRS[n.id]) continue;
      const masked=(d.ing||[]).some(i=>i.g>0&&uncertain(i.id,n.id));
      if (!fromProducts&&!masked&&d.nutritionMissing?.includes(n.id)) { values[n.id] = finite(d.nutr?.[n.id]) ? d.nutr[n.id] : 0; known[n.id] = false; omitted[n.id] = true; continue; }
      if (!fromProducts&&!masked&&finite(d.nutr?.[n.id])) { values[n.id] = d.nutr[n.id]; known[n.id] = !d.nutritionMissing?.includes(n.id); continue; }
      let total = 0, complete = !!d.ing?.length;
      for (const i of d.ing || []) {
        const k = map[n.id] || n.id;
        const dict=i.nutrients;
        const v=fromProducts?(dict&&Object.hasOwn(dict,n.id)?dict[n.id]:dict?.[k]):
          (finite(i[k])?i[k]:(dict?.[n.id]??data.products[i.id]?.[n.id]));
        if (!finite(v) || !finite(i.g) || uncertain(i.id,n.id)) complete = false;
        else total += v * i.g / 100;
      }
      values[n.id] = total; known[n.id] = complete; if(fromProducts&&!complete)omitted[n.id]=true;
    }
    for (const [id, keys] of Object.entries(PAIRS)) {
      values[id] = keys.reduce((s, k) => s + (values[k] || 0), 0);
      known[id] = keys.every(k => known[k]);
      omitted[id] = !known[id] && keys.every(k => known[k] || omitted[k]);
    }
    // Server-computed base values are newer/more specific than the bundled catalogue snapshot.
    for (const k of ['ret', 'sfa', 'sugar_add', 'na', 'iod']) if (!fromProducts&&!(d.ing||[]).some(i=>i.g>0&&uncertain(i.id,k))&&!d.nutritionMissing?.includes(k) && !finite(d.nutr?.[k]) && finite(d.base?.[k])) {
      values[k] = d.base[k]; known[k] = true;
    }
    return {values, known, omitted};
  }
  // V612: display-only reference sidecars, never serialised into daily history.
  // Existing strict dish/makeDay/aggregate/daily/calendar and assessment are unchanged.
  const referenceRows612=new WeakMap(),referenceAggregate612=new WeakMap();
  const macroDisplayKeys612=new Set(['kcal','p','f','c']);
  function mergeDisplay612(out,k,part,f=1){
    const r=out[k]||(out[k]=[0,false,false,false]);
    const amount=part?.[0]*f;
    if(finite(f)&&f>0&&part?.[1]&&finite(amount)&&amount>=0&&finite(r[0]+amount)){
      r[0]+=amount;r[1]=true;
    }else r[2]=true;
    r[2]=r[2]||!!part?.[2];r[3]=r[3]||!!part?.[3];
  }
  function referenceDish612(d,strict){
    const out={},allProducts=Array.isArray(d.ing)&&d.ing.length>0&&
      (d.nutrientsFromProducts||d.ing.every(i=>i.nutrients&&typeof i.nutrients==='object'));
    for(const n of data.nutrients){
      const k=n.id;if(PAIRS[k])continue;
      // fromApi flattens an absent legacy micro value into scalar 0. With
      // no current product dictionary, that scalar cannot establish a true zero.
      // Keep explicitly supplied complete dish totals and dictionary values.
      if(!allProducts&&d.src==='server'&&!macroDisplayKeys612.has(k)&&
         ['vc','va','ca','fe','mg','k','b12','vd','fol','n3','na'].includes(k)&&
         !finite(d.nutr?.[k])&&!d.nutritionMissing?.includes(k)&&
         !(k==='na'&&finite(d.base?.na)&&!(d.ing||[]).some(i=>i.g>0&&uncertain(i.id,k)))){
        out[k]=[0,false,false,true];
        for(const i of d.ing||[]){
          if(i.g===0)continue;
          const dict=i.nutrients,alias=map[k]||k,own=dict&&typeof dict==='object'&&
            (Object.hasOwn(dict,k)?k:Object.hasOwn(dict,alias)?alias:null);
          const v=own?dict[own]:i[alias];
          const unresolved=uncertain(i.id,k)||i.unverifiedNutrients?.includes(k);
          const usable=finite(i.g)&&i.g>0&&typeof i.id==='string'&&i.id.length>0&&
            finite(v)&&v>=0&&(v>0||!!own&&!unresolved)&&(!dict||!!own);
          mergeDisplay612(out,k,usable?[v*i.g/100,true,!!unresolved,true]:[0,false,true,true]);
        }
        continue;
      }
      if(!allProducts||macroDisplayKeys612.has(k)){
        const v=strict.values[k],known=!!strict.known[k];
        out[k]=[finite(v)&&v>=0?v:0,finite(v)&&v>=0&&(known||v>0),!known,false];continue;
      }
      out[k]=[0,false,false,true];
      for(const i of d.ing){
        if(i.g===0)continue;
        const dict=i.nutrients,alias=map[k]||k;
        // Explicit null, missing entries, masked/conditional zero stay unknown.
        // Never consult an older bundled snapshot to replace a current catalogue null.
        const v=dict&&Object.hasOwn(dict,k)?dict[k]:dict?.[alias];
        const unresolved=uncertain(i.id,k)||i.unverifiedNutrients?.includes(k);
        const usable=finite(i.g)&&i.g>0&&typeof i.id==='string'&&i.id.length>0&&finite(v)&&v>=0&&!(v===0&&unresolved);
        mergeDisplay612(out,k,usable?[v*i.g/100,true,false,true]:[0,false,true,true]);
      }
    }
    for(const [k,keys] of Object.entries(PAIRS)){
      out[k]=[0,false,false,false];for(const id of keys)mergeDisplay612(out,k,out[id]||[0,false,true,false]);
    }
    return out;
  }
  function makeDisplayDay612(day,date,people,hooks,meals){
    const captured=new Map(),cache=new WeakMap();
    const result=makeDay(day,date,people,{...hooks,factors:(d,i)=>{const f=hooks.factors(d,i),list=captured.get(i)||[];list.push(f?.[list.length]);captured.set(i,list);return f;}},meals);
    // Only the transient menu view calls this wrapper. No own property is added to a day or row.
    for(let j=0;j<people.length;j++){
      const p=people[j],row=result.people[p.id],ref={};
      day.slots.forEach((sl,i)=>{
        if(!sl||sl.unsafe||sl.status==='skipped')return;
        const reference=hooks.referenceDish689?.(sl.dish,i)||sl.dish;
        let cached=cache.get(reference);if(!cached){cached=referenceDish612(reference,dish(sl.dish));cache.set(reference,cached);}
        const raw=captured.get(i)?.[j],f=finite(raw)&&raw>0?raw:NaN;
        for(const [k,v] of Object.entries(cached))mergeDisplay612(ref,k,v,f);
      });
      for(const a of hooks.addons||[])if(a.pid===p.id){const d={ing:[{...a.ing,g:a.g}]};for(const [k,v] of Object.entries(referenceDish612(d,dish(d))))mergeDisplay612(ref,k,v);}
      referenceRows612.set(row,ref);
    }
    return result;
  }
  function overlayMissing612(previous,candidate,allowLegacyZeros=false,unknownRepairKeys=null){
    if(previous?.date!==candidate?.date||previous?.meals!==candidate?.meals)return null;
    const ids=Object.keys(previous.people||{});
    if(!ids.length||ids.length!==Object.keys(candidate.people||{}).length)return null;
    const people={};let filled=false;
    for(const id of ids){
      const p=previous.people[id],q=candidate.people?.[id],refs=referenceRows612.get(q);
      if(!p||!q||!refs||p.filled!==q.filled||!p.filled)return null;
      // Reject changed strict macro evidence; no substitute for settled history.
      for(const k of macroDisplayKeys612)if(!finite(p.values?.[k])||p.missing?.[k]||q.missing?.[k]||p.values[k]!==q.values?.[k])return null;
      const row={...p},ref={};
      for(const n of data.nutrients){
        const k=n.id;if(macroDisplayKeys612.has(k))continue;
        const old=rowDisplay612(p,k),next=refs[k];
        const strictNow=rowDisplay612({...q},k);
        const legacyZero=(allowLegacyZeros===true||allowLegacyZeros instanceof Set&&allowLegacyZeros.has(k))&&old[1]&&old[0]===0&&strictNow[0]===0&&next?.[3]&&next[0]>0;
        // A proven mixed-vector repair can extend the exact same historical lower bound,
        // but only with complete reference coverage; never replace a complete saved value.
        const repairedPartial=allowLegacyZeros instanceof Set&&allowLegacyZeros.has(k)&&old[1]&&old[2]&&old[0]>0&&strictNow[1]&&strictNow[2]&&strictNow[0]===old[0]&&next?.[1]&&next[3]&&!next[2]&&finite(next[0])&&next[0]>old[0];
        if((!old[1]||legacyZero||repairedPartial)&&next?.[1]&&finite(next[0])&&next[0]>=0){ref[k]=[next[0],true,!!next[2],true];filled=true;}
        else if(unknownRepairKeys instanceof Set&&unknownRepairKeys.has(k)&&old[1]&&old[0]===0&&rowDisplay612({...q},k)[0]===0&&next?.[3]&&(!next[1]||next[2]&&next[0]===0)){ref[k]=[0,false,true,true];filled=true;}
      }
      referenceRows612.set(row,ref);Object.defineProperty(people,id,{value:row,enumerable:true,writable:true,configurable:true});
    }
    return filled?{...previous,people}:null;
  }
  function rowDisplay612(p,k){
    const ref=referenceRows612.get(p)?.[k];if(ref)return ref;
    // Frozen history has no authenticated ingredient composition; use only its existing strict saved values.
    const pair=PAIRS[k],value=pair?pair.reduce((s,id)=>s+(p.values[id]||0),0):p.values[k];
    const partial=!!(p.missing?.[k]||(pair?pair.some(id=>p.missing?.[id]||!finite(p.values[id])):!finite(value)));
    return [finite(value)&&value>=0?value:0,finite(value)&&value>=0&&(!partial||value>0),partial,false];
  }
  function referenceSums612(days,from,until,pid,keys){
    const out={};
    for(const [date,day] of Object.entries(days).filter(([date])=>date>=from&&date<=until).sort(([a],[b])=>a.localeCompare(b)))
      for(const [id,p] of Object.entries(day.people||{})){
        if((pid!=='all'&&id!==pid)||p.filled===0)continue;
        for(const k of keys)mergeDisplay612(out,k,rowDisplay612(p,k));
      }
    return out;
  }
  function displayAggregate612(days,from,until,pid='all'){
    const result=aggregate(days,from,until,pid);
    referenceAggregate612.set(result,referenceSums612(days,from,until,pid,data.nutrients.map(n=>n.id)));
    return result;
  }
  function amount612(r,divisor=1){
    if(!r?.[1]||(r[2]&&r[0]===0)||!finite(divisor)||divisor<=0)return {value:null,partial:true,estimated:!!r?.[3]};
    return {value:r[0]/divisor,partial:!!r[2],estimated:!!r[3]};
  }
  function displayAmount612(aggregate,k,divisor=1){
    const r=referenceAggregate612.get(aggregate)?.[k];
    if(r)return amount612(r,divisor);
    const v=aggregate?.values?.[k],partial=!!aggregate?.missing?.[k];
    return amount612([finite(v)&&v>=0?v:0,!!aggregate?.days&&finite(v)&&v>=0&&(!partial||v>0),partial,false],divisor);
  }
  function displayForDate612(days,date,pid,k){return amount612(referenceSums612(days,date,date,pid,[k])[k]);}
  function formatDisplay612(a,unit){
    if(!a||!finite(a.value)||a.value<0)return {text:'—',note:'Нет данных'};
    const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:a.value>0&&a.value<1?3:1});
    const number=a.value>0&&a.value<.001?'<0,001':fmt.format(a.value);
    return {text:((a.estimated||a.partial)&&!number.startsWith('<')?'≈ ':'')+number+' '+unit,
      note:a.partial?'По известной части состава':a.estimated?'Справочная оценка':''};
  }
  function targets(p, energy, micro, profile = 'NASEM') {
    const t = Object.fromEntries(data.nutrients.map(n => [n.id, n.target]));
    const m = p.sex === 'm', old = p.age > 50, ru = profile === 'RU';
    Object.assign(t, {ve: 15, vk: ru || m ? 120 : 90, b1: ru ? 1.5 : m ? 1.2 : 1.1,
      b2: ru ? 1.8 : m ? 1.3 : 1.1, b3: ru ? 20 : m ? 16 : 14, b5: 5,
      b6: ru ? 2 : old ? (m ? 1.7 : 1.5) : 1.3, b7: ru ? 50 : 30, choline: m ? 550 : 425,
      ph: 700, zn: ru ? 12 : m ? 11 : 8, cu: ru ? 1 : .9, mn: ru ? 2 : m ? 2.3 : 1.8,
      se: ru && m ? 70 : 55, iod: 150, fl: (m ? 4 : 3) * 1000,
      cr: old ? (m ? 30 : 20) : m ? 35 : 25, mo: ru ? 70 : 45,
      cl: (p.age > 70 ? 1.8 : old ? 2 : 2.3) * 1000});
    Object.assign(t, {kcal: energy.E, p: energy.P, f: energy.F, c: energy.C, fib: energy.fib,
      ...micro, vd: micro.d, sugar_add: energy.sugar, sfa: energy.sat, na: Math.max(1000, .5 * energy.E)});
    delete t.d;
    // FULL_REPORT: NASEM mg/kg; two requirements refer to sums, not to each constituent.
    const w = energy.W || p.weight;
    for (const n of data.nutrients.filter(n => n.group === 'amino')) t[n.id] = null;
    for (const [k, mg] of Object.entries({his: 14, ile: 19, leu: 42, lys: 38, thr: 20, trp: 5, val: 24, met_cys: 19, phe_tyr: 33})) t[k] = mg * w / 1000;
    // Retinol and carotene are constituents of total A, not separate intake goals.
    t.ret = null; t.car = null;
    return t;
  }
  // Food-only analytics. NASEM/report upper limits for supplements are not applied to food.
  const FOOD_UL = {ret: 3000, vd: 100, vc: 2000, b6: 100, choline: 3500,
    zn: 40, cu: 10, mn: 11, se: 400, iod: 1100, mo: 2000, fl: 10000, cl: 3600};
  const ONLY_UPPER = new Set(['ret', 'na', 'sfa', 'sugar_add', 'trans', 'chol', 'salt']);
  const NOTES = {
    va: 'Нижний ориентир — для всего витамина A. Верхний предел относится только к ретинолу; он показан отдельной строкой.',
    ret: 'Предел относится к ретинолу, а не к бета-каротину. Отдельного минимума ретинола нет.',
    car: 'Отдельная обязательная норма и верхний предел бета-каротина из пищи не установлены.',
    mg: 'Предел 350 мг относится к добавкам и лекарствам, а не к магнию из обычной пищи.',
    fol: 'Предел 1 000 мкг относится к синтетической фолиевой кислоте. Для пищевых фолатов этот предел не применяется.',
    b3: 'Предел 35 мг относится к добавленному синтетическому ниацину, а не к естественному ниацину продуктов.',
    ve: 'Предел для дополнительного альфа-токоферола не применяется к естественному витамину E в еде.',
    b6: 'Верхний предел 100 мг — система NASEM из отчёта проекта. У EFSA другой предел: 12 мг/сутки; здесь системы не смешиваются.',
    na: 'Здесь натрий только из продуктов. Верхняя граница — внутренний предел проекта с учётом фоновой досолки; минимальная общая потребность к этой части не применяется.',
    salt: 'Соль из состава продуктов. Досаливание и добавки не учтены; для всей соли в отчёте задан предел 5 г в сутки.',
    water: 'Учтена вода в продуктах, без выпитых напитков. Сравнивать её с общей потребностью в воде некорректно.',
    met: 'Нормируется общая сумма метионина и цистеина, а не каждое вещество по отдельности. См. объединённую строку.',
    cys: 'Нормируется общая сумма метионина и цистеина. См. объединённую строку.',
    phe: 'Нормируется общая сумма фенилаланина и тирозина. См. объединённую строку.',
    tyr: 'Нормируется общая сумма фенилаланина и тирозина. См. объединённую строку.'
  };
  function limits(p, energy, micro, profile = 'NASEM') {
    const t = targets(p, energy, micro, profile), ranges = {};
    for (const n of data.nutrients) ranges[n.id] = {min: ONLY_UPPER.has(n.id) ? null : t[n.id] || null,
      max: FOOD_UL[n.id] || null, note: NOTES[n.id] || '', source: 'Отчёты проекта · NASEM'};
    const set = (id, min, max, note) => Object.assign(ranges[id], {min, max}, note ? {note} : {});
    const E = energy.E, w = energy.W || p.weight;
    set('kcal', .97 * E, 1.03 * E, 'Рабочий коридор средней энергии ±3% из отчёта; это не токсикологический предел.');
    set('p', Math.max(.8 * w, p.age>=18?.10 * E / 4:0), Math.min(2 * w, .35 * E / 4), 'Коридор белка из отчёта: минимум 0,8 г/кг; максимум 2 г/кг и 35% энергии.');
    set('f', .20 * E / 9, .35 * E / 9, 'Коридор жиров: 20–35% энергии.');
    set('c', 130, .65 * E / 4, 'Минимум 130 г; верхняя граница — 65% энергии.');
    set('fib', energy.fib, 1.5 * energy.fib, 'Верхняя граница — мягкий ориентир переносимости 1,5 нормы из правил проекта, не UL.');
    set('ca', t.ca, p.age > 50 ? 2000 : 2500);
    set('ph', t.ph, p.age > 70 ? 3000 : 4000);
    set('fe', t.fe, Math.max(45, 15 * E / 1000), 'Верхняя граница по правилам проекта растёт с энергией человека.');
    set('na', null, Math.max(1000, .5 * E));
    set('sfa', null, .1 * E / 9); set('sugar_add', null, .1 * E / 4);
    set('trans', null, .01 * E / 9); set('salt', null, 5);
    set('chol', null, profile === 'RU' ? 300 : null, profile === 'RU' ? 'Предел 300 мг — профиль МР РФ из отчёта.' : 'В выбранной системе NASEM отдельный числовой предел не установлен.');
    set('pufa', .06 * E / 9, .10 * E / 9, 'Рабочий коридор полиненасыщенных жиров из отчёта: 6–10% энергии.');
    set('water', null, null);
    // 18 is supported by the app, but NASEM's 19+ UL table does not apply yet.
    if (p.age === 18) {
      for (const [id, max] of Object.entries({ret: 2800, vc: 1800, b6: 80, choline: 3000, zn: 34, cu: 8, mn: 9, iod: 900, mo: 1700, ca: 3000})) {
        ranges[id].max = max;
        ranges[id].note = (ranges[id].note || '').replace('100 мг', '80 мг') + ' Верхняя граница для 18 лет — по возрастной таблице NASEM/NIH.';
      }
    }
    return ranges;
  }
  function legacyLimits(t) {
    const result = {};
    for (const n of data.nutrients) result[n.id] = {min: ONLY_UPPER.has(n.id) ? null : t[n.id] || null,
      max: FOOD_UL[n.id] || null, note: NOTES[n.id] || '', source: 'Сохранённый ориентир прежней версии'};
    // Person's age/weight were not stored in 0.10.0: no guessed age-dependent UL.
    for (const k of ['na', 'sfa', 'sugar_add']) result[k].max = t[k] || null;
    result.fe.max = finite(t.kcal) ? Math.max(45, 15 * t.kcal / 1000) : null;
    for (const k of ['ca', 'ph']) result[k].note = 'Для старого снимка возраст не сохранён; верхняя граница неизвестна.';
    for (const k of ['met', 'cys', 'phe', 'tyr']) result[k].min = null;
    return result;
  }
  function assess(value, range, unknown = false) {
    const min = finite(range?.min) && range.min > 0 ? range.min : null;
    const max = finite(range?.max) && range.max > 0 ? range.max : null;
    if (unknown) return {state: 'unknown', label: 'Неполные данные', position: null, min, max};
    if (min == null && max == null) return {state: 'unrated', label: 'Без отдельной нормы', position: null, min, max};
    let state = min != null && value < min - 1e-8 ? 'low' : max != null && value > max + 1e-8 ? 'high' : 'normal';
    let pos;
    if (state === 'low') pos = 100 / 3 * Math.max(0, value / min);
    else if (state === 'high') pos = 200 / 3 + 100 / 3 * Math.min(1, (value - max) / max);
    else if (max != null) pos = 100 / 3 + 100 / 3 * (value - (min || 0)) / (max - (min || 0) || 1);
    else { const x = (value - min) / min; pos = 100 / 3 + 100 / 3 * x / (1 + x); }
    return {state, label: {low: 'Недостаток', normal: 'Норма', high: 'Избыток'}[state], position: Math.min(98, Math.max(2, pos)), min, max};
  }
  function makeDay(day, date, people, hooks, meals) {
    const result = {date, meals, people: {}};
    for (let j = 0; j < people.length; j++) {
      const p = people[j], row = {name: p.name, values: {}, missing: {}, targets: hooks.targets(p),
        limits: hooks.limits ? hooks.limits(p) : null, filled: 0};
      day.slots.forEach((sl, i) => {
        if (!sl || sl.unsafe || sl.status === 'skipped') return;
        const fs = hooks.factors(sl.dish, i), f = fs?.[j], n = dish(sl.dish); row.filled++;
        if(!finite(f)||f<=0){for(const k of Object.keys(n.values))row.missing[k]=true;return;}
        for (const k of Object.keys(n.values)) {
          row.values[k] = (row.values[k] || 0) + n.values[k] * f;
          if (!n.known[k]) row.missing[k] = true;
        }
      });
      for (const a of hooks.addons || []) if (a.pid === p.id) {
        const n = dish({ing: [{...a.ing, g: a.g}]});
        for (const k of Object.keys(n.values)) {
          row.values[k] = (row.values[k] || 0) + n.values[k];
          if (!n.known[k]) row.missing[k] = true;
        }
      }
      result.people[p.id] = row;
    }
    return result;
  }
  function aggregate(days, from, until, pid = 'all') {
    const rows = Object.entries(days).filter(([date]) => date >= from && date <= until).sort(([a], [b]) => a.localeCompare(b));
    const values = {}, targets = {}, missing = {}, referenceDays = {}, people = {}, dates = new Set(), ranges = {}, excursions = {};
    for (const [date, day] of rows) for (const [id, p] of Object.entries(day.people || {})) {
      if ((pid !== 'all' && id !== pid) || p.filled === 0) continue;
      dates.add(date); people[id] = p.name;
      const own = p.limits || legacyLimits(p.targets || {});
      for (const n of data.nutrients) {
        const k = n.id;
        const value = PAIRS[k] ? PAIRS[k].reduce((s, id) => s + (p.values[id] || 0), 0) : p.values[k] || 0;
        const incomplete = p.missing?.[k] || (p.filled !== 0 && (PAIRS[k]
          ? PAIRS[k].some(id => p.missing?.[id] || !finite(p.values[id])) : !finite(p.values[k])));
        values[k] = (values[k] || 0) + value;
        if (finite(p.targets[k]) && p.targets[k] > 0) { targets[k] = (targets[k] || 0) + p.targets[k]; referenceDays[k] = (referenceDays[k] || 0) + 1; }
        if (incomplete) missing[k] = true;
        const r = own[k] || {}, sum = ranges[k] || (ranges[k] = {min: 0, max: 0, minKnown: true, maxKnown: true, note: r.note || '', source: r.source || ''});
        if (finite(r.min) && r.min > 0) sum.min += r.min; else sum.minKnown = false;
        if (finite(r.max) && r.max > 0) sum.max += r.max; else sum.maxKnown = false;
        const individual = assess(value, r, incomplete);
        const alarm = excursions[k] || (excursions[k] = {highDays: 0, people: {}, dates: {}});
        if (individual.state === 'high') { alarm.highDays++; alarm.people[id] = p.name; alarm.dates[date] = true; }
      }
    }
    for (const r of Object.values(ranges)) { if (!r.minKnown) r.min = null; if (!r.maxKnown) r.max = null; }
    return {values, targets, missing, referenceDays, people, ranges, excursions, days: dates.size, first: rows[0]?.[0] || null};
  }
  function hasNorm(range) {
    return (finite(range?.min) && range.min > 0) || (finite(range?.max) && range.max > 0);
  }
  function ordered(nutrients, ranges) {
    return nutrients.map((n, i) => ({n, i})).sort((a, b) =>
      Number(!hasNorm(ranges[a.n.id])) - Number(!hasNorm(ranges[b.n.id])) || a.i - b.i).map(x => x.n);
  }
  function history(days, until, pid = 'all') {
    const dates = Object.entries(days).filter(([date, day]) => date <= until &&
      (pid === 'all' ? Object.values(day.people || {}).some(p => p.filled !== 0) : day.people?.[pid] && day.people[pid].filled !== 0)).map(([date]) => date).sort();
    return {days: dates.length, first: dates[0] || null, last: dates[dates.length - 1] || null};
  }
  function daily(days, date, pid, nutrient) {
    const total = aggregate(days, date, date, pid);
    if (!total.days) return {date, state: 'empty', label: 'Нет данных', cases: [], value: null, range: {}};
    const entries = Object.entries(days[date]?.people || {}).filter(([id, p]) => p.filled !== 0 && (pid === 'all' || pid === id));
    const cases = entries.map(([id, p]) => {
      const own = entries.length === 1 ? total : aggregate(days, date, date, id);
      const r = assess(own.values[nutrient] || 0, own.ranges[nutrient], own.missing[nutrient]);
      return {id, name: p.name, value: own.values[nutrient] || 0, range: own.ranges[nutrient] || {},
        state: r.state, label: r.label, filled: p.filled, meals: days[date].meals};
    });
    const rating = assess(total.values[nutrient] || 0, total.ranges[nutrient], total.missing[nutrient]);
    // A family day cannot be green just because another person's intake compensates for an excess/shortfall.
    let state = rating.state;
    if (cases.some(x => x.state === 'high')) state = 'high';
    else if (cases.some(x => x.state === 'unknown')) state = 'unknown';
    else if (cases.some(x => x.state === 'low')) state = 'low';
    else if (cases.some(x => x.state === 'unrated')) state = 'unrated';
    const label = {high: 'Избыток', low: 'Недостаток', normal: 'Норма', unknown: 'Неполные данные', unrated: 'Без отдельной нормы'}[state];
    return {date, state, label, cases, value: total.values[nutrient] || 0,
      range: total.ranges[nutrient] || {}, missing: !!total.missing[nutrient]};
  }
  function calendar(days, month, until, pid, nutrient) {
    const [year, m] = month.split('-').map(Number);
    const count = new Date(Date.UTC(year, m, 0)).getUTCDate();
    const offset = (new Date(Date.UTC(year, m - 1, 1)).getUTCDay() + 6) % 7;
    const dates = Array.from({length: count}, (_, i) => {
      const date = month + '-' + String(i + 1).padStart(2, '0');
      return date > until ? {date, future: true, state: 'empty', label: 'Будущий день', cases: []} : daily(days, date, pid, nutrient);
    });
    return {offset, dates};
  }
  return {data, dish, targets, limits, legacyLimits, assess, makeDay, aggregate, hasNorm, ordered, history, daily, calendar, makeDisplayDay612, overlayMissing612, displayAggregate612, displayAmount612, displayForDate612, formatDisplay612};
})();
