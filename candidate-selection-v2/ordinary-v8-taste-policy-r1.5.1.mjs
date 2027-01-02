// Candidate V8 ordinary authoring taste policy; no stock/history/identity mutations.
// Exact source identity reviews remain separate. Lexical defense complements taxonomy, not food safety approval.
const norm=x=>String(x??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е');
const word=(x,wordPattern,alphabet='a-z')=>new RegExp('(?:^|[^'+alphabet+'])(?:'+wordPattern+')(?:$|[^'+alphabet+'])','u').test(norm(x));
const buck=x=>word(x,'buckwheat')||word(x,'греч(?:к|нев)[а-я]*','а-я');
const sem=x=>word(x,'semolina')||word(x,'манк[а-я]*|манн[а-я]*','а-я');
const preparedWheat=x=>word(x,'pasta|macaroni|spaghetti|noodles|bread|toast')||word(x,'паст[а-я]*|макарон[а-я]*|спагетти|лапш[а-я]*|хлеб[а-я]*|тост[а-я]*','а-я');
const preparedClasses=xs=>xs.some(x=>/^(?:pasta|macaroni|bread|toast|noodles)(?:_|$)/.test(x));
const addedSemolina=x=>{let n=norm(x);n=n.replace(/(?:no|without)\s+added\s+semolina/gu,'').replace(/без\s+добавлен[а-я]*\s+(?:манк[а-я]*|манн[а-я]*\s+круп[а-я]*)/gu,'');return /(?:add(?:ed|ing)?|with\s+added|plus|mix\s+in)\s+(?:[\w\d.,% -]{0,35}\s+)?semolina\b/iu.test(n)||/(?:добав[а-я]*|всып[а-я]*|примеш[а-я]*)[\s\d.,%а-я-]{0,30}(?:манк[а-я]*|манн[а-я]*\s+круп[а-я]*)/u.test(n)||/с\s+добавлен[а-я]*\s+(?:манк[а-я]*|манн[а-я]*\s+круп[а-я]*)/u.test(n)};
const explicitSemText=x=>{
 const n=norm(x);
 if(!sem(n))return false;
 if(addedSemolina(n))return true;
 // Narrow manufacturing descriptions only; standalone grain additions still reject.
 const stripped=n.replace(/(?:pasta|macaroni|spaghetti|noodles|bread|toast)\s+(?:made\s+(?:from|with)|of)\s+(?:durum\s+(?:wheat\s+)?)?semolina/gu,'')
  .replace(/(?:паст[а-я]*|макарон[а-я]*|спагетти|лапш[а-я]*|хлеб[а-я]*|тост[а-я]*)\s+из\s+(?:тверд[а-я]*\s+пшениц[а-я]*\s+)?(?:манк[а-я]*|манн[а-я]*\s+круп[а-я]*)/gu,'');
 return sem(stripped);
};
const explicitPork=x=>word(x,'pork|porcine|swine|pig|pancetta|prosciutto|lard')||word(x,'свин(?:ин[а-я]*|ск[а-я]*|ь[а-я]*|ой|ая|ое|ые|ого|ому|ым|ую)|сал(?:о|а|ом|у|е)|шпик[а-я]*|панчетт[а-я]*|прошутто','а-я');
const porkAmbiguous=x=>word(x,'bacon|hams?|salami|sausages?|cured(?:[ _-]+)meats?|processed(?:[ _-]+)meats?|deli(?:[ _-]+)meats?|smoked(?:[ _-]+)meats?')||word(x,'бекон[а-я]*|ветчин[а-я]*|окорок[а-я]*|салями|колбас[а-я]*|сосиск[а-я]*|сардельк[а-я]*|сервелат[а-я]*','а-я');
const explicitOtherMeat=x=>word(x,'turkey|chicken|beef|duck|lamb')||word(x,'индейк[а-я]*|индюш[а-я]*|куриц[а-я]*|курин[а-я]*|говяж[а-я]*|говядин[а-я]*|утин[а-я]*|баранин[а-я]*','а-я');
const mixed=x=>word(x,'mixed(?:[ _-]+)meat|mince(?:[ _-]+)mix')||word(x,'смешан[а-я]*\\s+фарш[а-я]*|фарш[а-я]*\\s+смешан[а-я]*','а-я');
const classPrefix=(classes,prefixes)=>classes.some(k=>prefixes.some(p=>k===p||k.startsWith(p+'_')));
const porkWords=x=>{
 const n=norm(x);if(explicitPork(n))return true;
 const stripped=n.replace(/(?:turkey|chicken|beef|duck|lamb)\s+(?:bacon|hams?|salami|sausages?)\b/gu,'').replace(/(?:bacon|hams?|salami|sausages?)\s+(?:made\s+(?:from|with)|from)\s+(?:turkey|chicken|beef|duck|lamb)\b/gu,'').replace(/(?:бекон[а-я]*|ветчин[а-я]*|окорок[а-я]*|салями|колбас[а-я]*|сосиск[а-я]*|сардельк[а-я]*|сервелат[а-я]*)\s+из\s+(?:индейк[а-я]*|куриц[а-я]*|говядин[а-я]*|утк[а-я]*|баранин[а-я]*)/gu,'').replace(/(?:индюш[а-я]*|курин[а-я]*|говяж[а-я]*|утин[а-я]*)\s+(?:бекон[а-я]*|ветчин[а-я]*|окорок[а-я]*|салями|колбас[а-я]*|сосиск[а-я]*|сардельк[а-я]*|сервелат[а-я]*)/gu,'');
 return porkAmbiguous(stripped);
};
export function ordinaryTasteTextReason(text,style){
 if(typeof text!=='string')return 'ordinary_text_invalid';
 if(buck(text))return 'buckwheat';
 if(explicitSemText(text))return 'semolina';
 if(style==='healthy'&&porkWords(text))return 'pork';
 return null;
}
export function ordinaryTasteIngredientReason(product,style){
 if(!product||typeof product!=='object'||!['classic','healthy'].includes(style))return 'ordinary_identity_or_scope_invalid';
 const cls=Array.isArray(product.tasteTaxonomy?.classes)?product.tasteTaxonomy.classes.map(norm):[],names=[product.displayName,product.name,...(Array.isArray(product.aliases)?product.aliases.map(a=>a.name):[])].filter(x=>typeof x==='string'),forms=[product.id,product.foodForm,product.foodFormCode].filter(x=>typeof x==='string'),parts=[...names,...forms];
 if(classPrefix(cls,['buckwheat'])||parts.some(buck))return 'buckwheat';
 const semId=/^v8_semolina(?:_|$)/.test(norm(product.id)),semClass=classPrefix(cls,['semolina']),prepared=preparedClasses(cls)&&[...names,product.foodForm].some(preparedWheat);
 if(semId||semClass||parts.some(addedSemolina)||names.some(x=>sem(x)&&!(prepared&&preparedWheat(x)))||!prepared&&forms.some(sem))return 'semolina';
 if(style==='healthy'){
  if(classPrefix(cls,['pork','porcine','swine','pig','lard','pancetta','prosciutto'])||parts.some(explicitPork))return 'pork';
  const ambiguousClass=classPrefix(cls,['bacon','ham','salami','sausage','processed_meat','cured_meat','deli_meat','smoked_meat']),ambiguousName=parts.some(porkAmbiguous),knownSpecies=classPrefix(cls,['turkey','chicken','beef','duck','lamb']);
  // Incidental words such as chicken flavour do not prove species. Require independently reviewed explicit non-pork species taxonomy and a directly corresponding cured/processed food-form/name.
  const explicitProcessedSpecies=[...names,product.foodForm].some(x=>porkAmbiguous(x)&&!porkWords(x));
  if((ambiguousClass||ambiguousName)&&!(knownSpecies&&explicitProcessedSpecies))return 'pork_or_unresolved_processed_meat';
  // Generic mixed meat without a reviewed explicit non-pork identity is not a Healthy authoring candidate.
  if(classPrefix(cls,['mixed_meat','mince_mix'])||parts.some(mixed)){const knownOtherSpecies=['turkey','chicken','beef','duck','lamb'].filter(k=>classPrefix(cls,[k]));if(knownOtherSpecies.length<2)return 'mixed_meat_composition_unresolved';}
 }
 return null;
}
export function assertOrdinaryCookingTexts({style,title='',steps=[],mandatoryDisplayTexts=[]}={}){
 if(!['classic','healthy'].includes(style)||typeof title!=='string'||!Array.isArray(steps)||!Array.isArray(mandatoryDisplayTexts)||[...steps,...mandatoryDisplayTexts].some(x=>typeof x!=='string'))throw Object.assign(new Error('pairing_cooking_text_shape'),{code:'pairing_cooking_text_shape'});
 const reason=[title,...steps,...mandatoryDisplayTexts].map(x=>ordinaryTasteTextReason(x,style)).find(Boolean);
 if(reason)throw Object.assign(new Error('pairing_taste_excluded'),{code:'pairing_taste_excluded',tasteReason:reason});
 return true;
}
