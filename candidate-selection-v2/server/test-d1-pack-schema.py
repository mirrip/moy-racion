import sqlite3,json,time,statistics
db=sqlite3.connect(':memory:')
from pathlib import Path
db.executescript(Path(__file__).with_name('d1-pack-schema.sql').read_text(encoding='utf-8'))
db.execute("INSERT INTO v2_release VALUES(?,?,?,?,?,?,0)",("test-only-release","synthetic-catalog","h","rh","mh","review-fixture"))
failures=0
def rejects(sql, args=()):
 global failures
 try:
  db.execute(sql,args)
 except sqlite3.IntegrityError:
  failures+=1
 else: raise AssertionError('not rejected '+sql)
rejects("INSERT INTO v2_active VALUES(1,'test-only-release')")
rejects("INSERT INTO v2_release VALUES('bad','v','h','rh','mh','review',1)")
db.execute("INSERT INTO v2_product_ref VALUES(?,?,?,?,?)",("test-only-release","p0","numeric-fixture",0,"allergy-fixture"))
db.execute("INSERT INTO v2_product_ref VALUES(?,?,?,?,?)",("test-only-release","egg","numeric-fixture",4,"allergy-fixture"))
roles=['breakfast','lunch','dinner','snack']
def add_recipe(id,role,ingredient='p0',mask=0,grams=100):
 db.execute("INSERT INTO v2_recipe_ref VALUES(?,?,?,?,?,?,?,?,?)",("test-only-release",id,role,"numeric-fixture","recipe-review-fixture",mask,"allergy-fixture",json.dumps([{'productId':ingredient,'grams':grams}]),None))
for role in roles:
 for day in range(1,8):
  add_recipe(role+str(day),role)
add_recipe("egg-recipe","breakfast","egg",4)
rejects("INSERT INTO v2_recipe_ref VALUES(?,?,?,?,?,?,?,?,?)",("test-only-release","bad","dinner","numeric-fixture","review",0,"source",json.dumps([{'productId':'p0'}]),None))
def slot_list(meals):
 return [{'day':day,'role':role,'recipeId':role+str(day)} for day in range(1,8) for role in roles[:meals]]
def values(tier,meals,allergy,style,rank,slots=None,pack_id=None,repeat=None):
 ident=pack_id or '-'.join(map(str,(tier,meals,allergy,style,rank)))
 return ('test-only-release',ident,tier,meals,allergy,style,rank,'fixture-review','fingerprint-'+ident,repeat or 'repeat-'+ident,json.dumps(slots if slots is not None else slot_list(meals),separators=(',',':')),json.dumps(['fixture-class']))
insert="INSERT INTO v2_week_pack VALUES(?,?,?,?,?,?,?,?,?,?,?,?)"
bad=slot_list(4);bad[0]['recipeId']='missing'
rejects(insert,values('economy',4,'none','classic',0,bad))
bad=slot_list(4);bad[0]['recipeId']='egg-recipe'
rejects(insert,values('economy',4,'egg','classic',0,bad))
bad=slot_list(4);bad[0]['role']='lunch'
rejects(insert,values('economy',4,'none','classic',0,bad))
bad=slot_list(4);bad[0].pop('day')
rejects(insert,values('economy',4,'none','classic',0,bad))
for tier in ('economy','basic','premium','vip'):
 for meals in (3,4):
  for allergy in ('none','milk','egg','nuts','fish'):
   for style in ('classic','healthy'):
    for rank in range(8):
     db.execute(insert,values(tier,meals,allergy,style,rank))
assert db.execute("SELECT COUNT(*) FROM v2_week_pack").fetchone()[0]==640
rejects(insert,values('economy',4,'none','classic',8))
rejects("DELETE FROM v2_product_ref WHERE product_id='p0'")
db.execute("UPDATE v2_release SET sealed=1 WHERE release_id='test-only-release'")
db.execute("INSERT INTO v2_active VALUES(1,'test-only-release')")
rejects("UPDATE v2_release SET sealed=0 WHERE release_id='test-only-release'")
rejects("DELETE FROM v2_week_pack WHERE pack_id='economy-4-none-classic-0'")
rejects("UPDATE v2_recipe_ref SET numeric_ref='changed' WHERE recipe_id='breakfast1'")
rejects("INSERT INTO v2_product_ref VALUES('test-only-release','late','ref',0,'src')")
q="""SELECT r.release_id,r.catalog_version,r.catalog_hash,r.recipe_manifest_hash,r.review_manifest_hash,p.pack_id,p.tier,p.meals,p.allergy,p.style,p.rank,p.week_review_id,p.fingerprint,p.repeat_class,p.slots_json,p.class_review_refs_json FROM v2_active a JOIN v2_release r ON r.release_id=a.release_id AND r.sealed=1 JOIN v2_week_pack p ON p.release_id=r.release_id WHERE a.slot=1 AND p.tier=? AND p.meals=? AND p.allergy=? AND p.style=? ORDER BY p.rank LIMIT 8"""
args=('premium',4,'fish','healthy')
plan=db.execute("EXPLAIN QUERY PLAN "+q,args).fetchall()
rows=db.execute(q,args).fetchall();assert len(rows)==8 and [r[10] for r in rows]==list(range(8))
assert all(r[6:10]==args for r in rows)
assert db.execute(q,('missing',4,'fish','healthy')).fetchall()==[]
for _ in range(100):db.execute(q,args).fetchall()
times=[]
for _ in range(1000):
 start=time.perf_counter_ns();db.execute(q,args).fetchall();times.append((time.perf_counter_ns()-start)/1e6)
page_count=db.execute("PRAGMA page_count").fetchone()[0];page_size=db.execute("PRAGMA page_size").fetchone()[0]
print(json.dumps(dict(sqlite=sqlite3.sqlite_version,fixturePacks=640,rejections=failures,queryPlan=plan,rowsReturned=len(rows),medianMs=statistics.median(times),p95Ms=sorted(times)[949],responseFixtureBytes=len(json.dumps(rows).encode()),mockDBBytes=page_count*page_size,readRowsEstimate=10,notCloudflare=True)))
