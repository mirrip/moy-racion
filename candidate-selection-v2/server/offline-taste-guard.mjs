// Candidate editorial guard, offline only. A deterministic check detects explicit prohibited patterns,
// not "good taste". Independent editorial and owner's acceptance of the sample still required.
// Version-specific historical catalog category Мясо и рыба, excluding non-animal seaweed.
// A future catalog must explicitly review new animal-food IDs; do not infer from names.
const ANIMAL_MEAT_FISH_IDS=new Set(["beef","beef_brisket","beef_chuck","beef_heart","beef_kidney","beef_liver","beef_mince","beef_stew_canned","beef_tenderloin","beef_tongue","beef_tripe","carp","catfish","chicken","chicken_drumstick","chicken_feet","chicken_gizzards","chicken_hearts","chicken_leg","chicken_mince","chicken_thigh","chicken_thigh_fillet","chicken_whole","chicken_wings","clams","cod","cod_liver","duck","duck_breast","hake","herring_salted","lamb","lamb_leg","lamb_mince","liver","mackerel","mackerel_canned","mince_mixed","mussels","pink_salmon","pink_salmon_can","pollock","pollock_liver_canned","pork_heart","pork_kidney","pork_liver","pork_loin","pork_mince","pork_ribs","pork_shoulder","pork_stew_canned","pork_tenderloin","pork_tongue","rabbit","salmon","salo","sardine_oil","saury_canned","scallop","shrimp","sprats_canned","squid","tilapia","trout","tuna","tuna_oil","turkey","turkey_mince","turkey_thigh","veal"]);
const FORBIDDEN_PRODUCT_IDS=new Set(['pollock','pollock_liver_canned']);
const LENTIL_IDS=new Set(['lentils','lentils_green']);
const COTTAGE_IDS=new Set(['cottage','cottage_0','cottage_2','cottage_9','cottage_grain']);
const text=s=>String(s??'').toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
const fruitSide=/^(?:и\s+)?(?:банан(?:ы)?|яблок[оа]|груш[аиу]|апельсин(?:ы)?|манго|клубник[аиу]|ягод[ыа])(?:\s|$)/u;
const savoryCore=/^(?:омлет|яичниц[аы]|яйца\s+с\s+(?:томат|помидор|фасол|авокад|шпинат|гриб)|горяч\S+\s+тост\S*\s+с\s+омлет|картофельн\S+\s+сковородк|драник|тост\S*\s+с\s+(?:авокадо|яйц|слабосол|гриб))/u;
export function checkTasteCandidate(recipe,{standard=true}={}){
 const reasons=[],reviewHolds=[];if(!recipe||typeof recipe.title!=='string'||!Array.isArray(recipe.ingredients))return {ok:false,reasons:['invalid_recipe'],reviewHolds:[],certified:false};
 if(!standard)return {ok:false,reasons:[],reviewHolds:['outside_standard_catalog'],certified:false};
 const title=text(recipe.title),tags=recipe.tasteReview?.components;
 // Owner excludes baked apple as a standard dish/snack, not apple in an unrelated baked dish.
 if(/^(?:печен\S*|запечен\S*)\s+яблок\S*(?:\s|$)|^яблок\S*\s+(?:печен\S*|запечен\S*)(?:\s|$)/u.test(title)||Array.isArray(tags)&&tags.some(c=>c.productId==='apple'&&c.cookingMethod==='baked'&&c.servedAs==='main'))reasons.push('forbidden_standard_baked_apple');
 if(/^тепл(?:ое|ые)\s+яблок\S*(?:\s|$)/u.test(title))reviewHolds.push('warm_apple_taste_review_required');
 // Fresh vegetables as snack remain eligible for manual review; no arbitrary fruit/veg snack restriction.
 if(recipe.ingredients.some(i=>FORBIDDEN_PRODUCT_IDS.has(text(i.productId)))||/(?:^|[^а-я])минта(?:й|я|ю|ем|е)(?:[^а-я]|$)|(?:^|[^a-z])pollock(?:[^a-z]|$)/u.test(title)) reasons.push('forbidden_standard_pollock');
 if(recipe.ingredients.some(i=>LENTIL_IDS.has(text(i.productId)))||/(?:^|[^а-я])чечевич\S*|(?:^|[^а-я])чечевиц\S*/u.test(title))reasons.push('forbidden_standard_lentils');
 const toastCore=/^(?:тост\S*|хлеб\S*|бутерброд\S*|горяч\S+\s+тост\S*)/u.test(title),hasCottage=recipe.ingredients.some(i=>COTTAGE_IDS.has(text(i.productId)));
 // Exact cottage IDs exclude cream_cheese (сливочный творожный сыр). Do not ban sweet curd dish.
 if(toastCore&&hasCottage){if(recipe.tasteReview?.coreType==='savory'||/огурц|томат|авокад|укроп|гриб|зелень|форел|рыб/u.test(title))reasons.push('savory_cottage_cheese_toast');else reviewHolds.push('cottage_toast_taste_review_required')}
 // Dressing is a local explicit measured recipe choice. Do not infer dressing from vegetable count.
 if(recipe.tasteReview?.mandatoryDressing===true)reviewHolds.push('optional_dressing_choice_required');
 // Plain oatmeal is an owner-approved name format, but the actual measured base still needs review.
 const plainPorridge=recipe.tasteReview?.plainPorridge===true||title==='овсяная каша';
 const explicitSweetCereal=recipe.tasteReview?.cerealKind==='sweet'||(/^(?:овсян(?:ка|ая каша)|рисовая\s+молочная каша|пшённая\s+молочная каша|пшенная\s+молочная каша)/u.test(title)&&/(?:банан|яблок|клубник|ягод|мёд|мед|изюм|кориц|сахар)/u.test(title));
 if((plainPorridge||explicitSweetCereal)&&recipe.ingredients.some(i=>ANIMAL_MEAT_FISH_IDS.has(text(i.productId)))) reasons.push('sweet_or_plain_cereal_contains_meat_fish');
 if(plainPorridge){
  if(title!=='овсяная каша'||!Array.isArray(recipe.steps)||recipe.steps.length!==1||recipe.steps[0]!=='Добавки по вкусу')reasons.push('plain_oatmeal_name_or_optional_wording');
  if(Array.isArray(recipe.tasteReview?.autoToppings)&&recipe.tasteReview.autoToppings.length||Array.isArray(tags)&&tags.some(c=>c.servedAs==='optional_topping'&&recipe.ingredients.some(i=>i.productId===c.productId)))reasons.push('plain_oatmeal_has_auto_toppings');
  const base=recipe.tasteReview?.baseIngredientIds;
  if(!Array.isArray(base)||!base.length||recipe.ingredients.some(i=>!base.includes(i.productId)))reviewHolds.push('plain_oatmeal_measured_base_review_required');
 }
 // Explicit title separators only for known savory core; do not treat fruit in sweet porridge/curd as a separate side.
 if(recipe.role==='breakfast'){
  const parts=title.split(/[,;—]/).map(s=>s.trim());
  if(savoryCore.test(parts[0])&&(parts.slice(1).some(p=>fruitSide.test(p))||/\sи\s+(?:банан|яблоко|груша|апельсин|манго|клубника|ягоды)$/u.test(title)||/^омлет\s+с\s+бананом(?:\s|$)/u.test(title)))reasons.push('savory_breakfast_fruit_side');
  if(recipe.tasteReview?.coreType==='savory'&&Array.isArray(tags)&&tags.some(c=>c.kind==='fruit'&&c.servedAs==='separate_side'))reasons.push('savory_breakfast_fruit_side');
 }
 // Do not infer starch redundancy from ingredient count (bread with soup, natural pairings may be appropriate).
 // Reject only explicit editorial evidence of numerical addition/forced side.
 if(Array.isArray(tags)&&tags.some(c=>c.artificialCalorieTopUp===true||c.forcedStarchPairing===true))reasons.push('artificial_topup_or_forced_starch');
 if(!recipe.tasteReview?.coherentNameReviewed||!recipe.tasteReview?.pairingReviewed)reviewHolds.push('manual_taste_and_pairing_review_required');
 if(!recipe.tasteReview?.ownerSampleApprovalRef||!recipe.tasteReview?.independentEditorialReviewRef)reviewHolds.push('owner_and_independent_sample_review_required');
 return {ok:reasons.length===0&&reviewHolds.length===0,reasons:[...new Set(reasons)],reviewHolds,certified:false};
}
