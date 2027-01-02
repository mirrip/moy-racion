-- CANDIDATE ONLY. No deployment/migration of any existing database.
PRAGMA foreign_keys=ON;
CREATE TABLE v2_release (
 release_id TEXT PRIMARY KEY, catalog_version TEXT NOT NULL, catalog_hash TEXT NOT NULL,
 recipe_manifest_hash TEXT NOT NULL, review_manifest_hash TEXT NOT NULL,
 review_id TEXT NOT NULL CHECK(length(review_id)>0), sealed INTEGER NOT NULL DEFAULT 0 CHECK(sealed IN (0,1))
);
CREATE TABLE v2_active (
 slot INTEGER PRIMARY KEY CHECK(slot=1), release_id TEXT NOT NULL REFERENCES v2_release(release_id)
);
CREATE TABLE v2_product_ref (
 release_id TEXT NOT NULL REFERENCES v2_release(release_id), product_id TEXT NOT NULL,
 numeric_ref TEXT NOT NULL, allergen_mask INTEGER NOT NULL CHECK(allergen_mask>=0),
 allergen_evidence_ref TEXT NOT NULL CHECK(length(allergen_evidence_ref)>0),
 PRIMARY KEY(release_id,product_id)
) WITHOUT ROWID;
CREATE TABLE v2_recipe_ref (
 release_id TEXT NOT NULL REFERENCES v2_release(release_id), recipe_id TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('breakfast','lunch','dinner','snack')),
 numeric_ref TEXT NOT NULL, review_id TEXT NOT NULL CHECK(length(review_id)>0),
 allergen_mask INTEGER NOT NULL CHECK(allergen_mask>=0), allergen_evidence_ref TEXT NOT NULL CHECK(length(allergen_evidence_ref)>0),
 ingredients_json TEXT NOT NULL CHECK(json_valid(ingredients_json) AND json_type(ingredients_json)='array' AND json_array_length(ingredients_json)>0),
 variant_manifest_ref TEXT, PRIMARY KEY(release_id,recipe_id)
) WITHOUT ROWID;
CREATE TABLE v2_week_pack (
 release_id TEXT NOT NULL REFERENCES v2_release(release_id), pack_id TEXT NOT NULL,
 tier TEXT NOT NULL CHECK(tier IN ('economy','basic','premium','vip')),
 meals INTEGER NOT NULL CHECK(meals IN (3,4)), allergy TEXT NOT NULL CHECK(allergy IN ('none','milk','egg','nuts','fish')),
 style TEXT NOT NULL CHECK(style IN ('classic','healthy')), rank INTEGER NOT NULL CHECK(rank BETWEEN 0 AND 7),
 week_review_id TEXT NOT NULL CHECK(length(week_review_id)>0), fingerprint TEXT NOT NULL CHECK(length(fingerprint)>0), repeat_class TEXT NOT NULL CHECK(length(repeat_class)>0),
 slots_json TEXT NOT NULL CHECK(json_valid(slots_json) AND json_type(slots_json)='array' AND json_array_length(slots_json)=7*meals),
 class_review_refs_json TEXT NOT NULL CHECK(json_valid(class_review_refs_json) AND json_type(class_review_refs_json)='array' AND json_array_length(class_review_refs_json)>0),
 PRIMARY KEY(release_id,pack_id),
 UNIQUE(release_id,tier,meals,allergy,style,fingerprint), UNIQUE(release_id,tier,meals,allergy,style,repeat_class),
 UNIQUE(release_id,tier,meals,allergy,style,rank)
) WITHOUT ROWID;
-- Cover exact lane predicate and rank; UNIQUE rank constraint already has this prefix, so no redundant index.
-- Content immutability after controlled seal. Do not mutate active records to fix a release; create a new release.
CREATE TRIGGER v2_release_no_direct_seal BEFORE INSERT ON v2_release WHEN NEW.sealed<>0 BEGIN SELECT RAISE(ABORT,'release must stage first'); END;
CREATE TRIGGER v2_release_only_seal BEFORE UPDATE ON v2_release WHEN OLD.sealed<>0 OR NEW.sealed<>1 OR NEW.release_id<>OLD.release_id OR NEW.catalog_version<>OLD.catalog_version OR NEW.catalog_hash<>OLD.catalog_hash OR NEW.recipe_manifest_hash<>OLD.recipe_manifest_hash OR NEW.review_manifest_hash<>OLD.review_manifest_hash OR NEW.review_id<>OLD.review_id OR NOT EXISTS(SELECT 1 FROM v2_week_pack p WHERE p.release_id=OLD.release_id) BEGIN SELECT RAISE(ABORT,'immutable or empty release'); END;
CREATE TRIGGER v2_release_no_delete BEFORE DELETE ON v2_release WHEN OLD.sealed=1 BEGIN SELECT RAISE(ABORT,'immutable release'); END;
CREATE TRIGGER v2_active_verified_insert BEFORE INSERT ON v2_active WHEN COALESCE((SELECT sealed FROM v2_release WHERE release_id=NEW.release_id),0)<>1 BEGIN SELECT RAISE(ABORT,'unsealed release'); END;
CREATE TRIGGER v2_active_verified_update BEFORE UPDATE ON v2_active WHEN COALESCE((SELECT sealed FROM v2_release WHERE release_id=NEW.release_id),0)<>1 BEGIN SELECT RAISE(ABORT,'unsealed release'); END;
CREATE TRIGGER v2_product_ref_insert_unsealed BEFORE INSERT ON v2_product_ref WHEN COALESCE((SELECT sealed FROM v2_release WHERE release_id=NEW.release_id),1)=1 BEGIN SELECT RAISE(ABORT,'immutable release content'); END;
CREATE TRIGGER v2_product_ref_update_unsealed BEFORE UPDATE ON v2_product_ref WHEN COALESCE((SELECT sealed FROM v2_release WHERE release_id=OLD.release_id),1)=1 OR COALESCE((SELECT sealed FROM v2_release WHERE release_id=NEW.release_id),1)=1 BEGIN SELECT RAISE(ABORT,'immutable release content'); END;
CREATE TRIGGER v2_product_ref_delete_unsealed BEFORE DELETE ON v2_product_ref WHEN COALESCE((SELECT sealed FROM v2_release WHERE release_id=OLD.release_id),1)=1 BEGIN SELECT RAISE(ABORT,'immutable release content'); END;
CREATE TRIGGER v2_recipe_ref_insert_unsealed BEFORE INSERT ON v2_recipe_ref WHEN COALESCE((SELECT sealed FROM v2_release WHERE release_id=NEW.release_id),1)=1 BEGIN SELECT RAISE(ABORT,'immutable release content'); END;
CREATE TRIGGER v2_recipe_ref_update_unsealed BEFORE UPDATE ON v2_recipe_ref WHEN COALESCE((SELECT sealed FROM v2_release WHERE release_id=OLD.release_id),1)=1 OR COALESCE((SELECT sealed FROM v2_release WHERE release_id=NEW.release_id),1)=1 BEGIN SELECT RAISE(ABORT,'immutable release content'); END;
CREATE TRIGGER v2_recipe_ref_delete_unsealed BEFORE DELETE ON v2_recipe_ref WHEN COALESCE((SELECT sealed FROM v2_release WHERE release_id=OLD.release_id),1)=1 BEGIN SELECT RAISE(ABORT,'immutable release content'); END;
CREATE TRIGGER v2_week_pack_insert_unsealed BEFORE INSERT ON v2_week_pack WHEN COALESCE((SELECT sealed FROM v2_release WHERE release_id=NEW.release_id),1)=1 BEGIN SELECT RAISE(ABORT,'immutable release content'); END;
CREATE TRIGGER v2_week_pack_update_unsealed BEFORE UPDATE ON v2_week_pack WHEN COALESCE((SELECT sealed FROM v2_release WHERE release_id=OLD.release_id),1)=1 OR COALESCE((SELECT sealed FROM v2_release WHERE release_id=NEW.release_id),1)=1 BEGIN SELECT RAISE(ABORT,'immutable release content'); END;
CREATE TRIGGER v2_week_pack_delete_unsealed BEFORE DELETE ON v2_week_pack WHEN COALESCE((SELECT sealed FROM v2_release WHERE release_id=OLD.release_id),1)=1 BEGIN SELECT RAISE(ABORT,'immutable release content'); END;
-- Validate references during staging. All higher-level review/ingredient exactness and semantic proofs are offline admission gates.
CREATE TRIGGER v2_recipe_refs_insert BEFORE INSERT ON v2_recipe_ref BEGIN
 SELECT CASE WHEN EXISTS(
 SELECT 1 FROM json_each(NEW.ingredients_json) j
 LEFT JOIN v2_product_ref p ON p.release_id=NEW.release_id AND p.product_id=json_extract(j.value,'$.productId')
 WHERE p.product_id IS NULL OR COALESCE(json_type(j.value,'$.grams'),'missing') NOT IN ('integer','real') OR json_extract(j.value,'$.grams')<=0
 OR (p.allergen_mask & NEW.allergen_mask)<>p.allergen_mask
 ) OR (SELECT COUNT(DISTINCT json_extract(value,'$.productId')) FROM json_each(NEW.ingredients_json))<>json_array_length(NEW.ingredients_json)
 THEN RAISE(ABORT,'invalid product references') END;
END;
CREATE TRIGGER v2_pack_refs_insert BEFORE INSERT ON v2_week_pack BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.class_review_refs_json) WHERE type<>'text' OR length(value)=0) OR EXISTS(
 SELECT 1 FROM json_each(NEW.slots_json) j
 LEFT JOIN v2_recipe_ref r ON r.release_id=NEW.release_id AND r.recipe_id=json_extract(j.value,'$.recipeId')
 WHERE r.recipe_id IS NULL OR COALESCE(json_type(j.value,'$.day'),'missing')<>'integer' OR json_extract(j.value,'$.day') NOT BETWEEN 1 AND 7
 OR json_extract(j.value,'$.role')<>r.role OR (NEW.meals=3 AND r.role='snack')
 OR (r.allergen_mask & CASE NEW.allergy WHEN 'milk' THEN 3 WHEN 'egg' THEN 4 WHEN 'nuts' THEN 24 WHEN 'fish' THEN 96 ELSE 0 END)<>0
 ) OR (SELECT COUNT(DISTINCT json_extract(value,'$.day')||':'||json_extract(value,'$.role')) FROM json_each(NEW.slots_json))<>7*NEW.meals
 THEN RAISE(ABORT,'invalid recipe references or allergy/role scope') END;
END;
-- Staging rows are append-only too: fix mistakes by deleting/reinserting draft rows before any seal, except dependent references.
CREATE TRIGGER v2_product_no_update BEFORE UPDATE ON v2_product_ref BEGIN SELECT RAISE(ABORT,'append only'); END;
CREATE TRIGGER v2_recipe_no_update BEFORE UPDATE ON v2_recipe_ref BEGIN SELECT RAISE(ABORT,'append only'); END;
CREATE TRIGGER v2_pack_no_update BEFORE UPDATE ON v2_week_pack BEGIN SELECT RAISE(ABORT,'append only'); END;
CREATE TRIGGER v2_product_no_referenced_delete BEFORE DELETE ON v2_product_ref WHEN EXISTS(SELECT 1 FROM v2_recipe_ref r,json_each(r.ingredients_json) j WHERE r.release_id=OLD.release_id AND json_extract(j.value,'$.productId')=OLD.product_id) BEGIN SELECT RAISE(ABORT,'referenced product'); END;
CREATE TRIGGER v2_recipe_no_referenced_delete BEFORE DELETE ON v2_recipe_ref WHEN EXISTS(SELECT 1 FROM v2_week_pack p,json_each(p.slots_json) j WHERE p.release_id=OLD.release_id AND json_extract(j.value,'$.recipeId')=OLD.recipe_id) BEGIN SELECT RAISE(ABORT,'referenced recipe'); END;
-- Read contract: exact scope and immutable snapshot; one statement, no history/stock/user row.
-- SELECT r.release_id,r.catalog_version,r.catalog_hash,r.recipe_manifest_hash,r.review_manifest_hash,
--        p.pack_id,p.tier,p.meals,p.allergy,p.style,p.rank,p.week_review_id,p.fingerprint,p.repeat_class,p.slots_json,p.class_review_refs_json
-- FROM v2_active a JOIN v2_release r ON r.release_id=a.release_id AND r.sealed=1
-- JOIN v2_week_pack p ON p.release_id=r.release_id
-- WHERE a.slot=1 AND p.tier=? AND p.meals=? AND p.allergy=? AND p.style=? ORDER BY p.rank LIMIT 8;
