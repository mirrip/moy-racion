// Run on a locally authorized copy of actual reviewed artifacts; no network/write/deployment.
import fs from 'node:fs';
import {adaptReviewedCatalog,createPackIndex,coverageReport} from './pack-selector.mjs';
const arg=process.argv.slice(2);
if(arg.length!==1){console.error('Usage: node audit-library.mjs reviewed-library.json');process.exit(2);}
try{
 const input=JSON.parse(fs.readFileSync(arg[0],'utf8'));
 const reviewed=adaptReviewedCatalog(input);
 const index=createPackIndex(reviewed,{styleMode:'combined'});
 const coverage=coverageReport(index);
 console.log(JSON.stringify({scope:'structural/index/allergen/source-metadata checks, not individualized nutrition certification',catalogVersion:reviewed.catalogVersion,...coverage},null,2));
}catch(e){console.error('HOLD: '+e.message);process.exit(1);}
