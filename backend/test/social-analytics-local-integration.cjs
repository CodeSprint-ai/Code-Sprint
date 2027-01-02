// Disposable localhost database only. Never use application environment credentials.
const assert=require('node:assert/strict');
const {DataSource}=require('typeorm');
const {AddAnalyticsSocialSnapshots1794860002000}=require('../src/migrations/1794860002000-AddAnalyticsSocialSnapshots.ts');
const {SocialAnalyticsService}=require('../src/analytics/social-analytics.service.ts');
const {SOCIAL_CATALOG}=require('../src/analytics/social-catalog.ts');
(async()=>{
 const url=new URL(process.env.ANALYTICS_TEST_DATABASE_URL);
 assert.equal(url.hostname,'127.0.0.1');assert.equal(url.pathname,'/social_fixture');assert.ok(Number(url.port)>=55433);
 const db=new DataSource({type:'postgres',url:url.toString(),migrations:[AddAnalyticsSocialSnapshots1794860002000],synchronize:false});
 try{
  await db.initialize();
  assert.equal((await db.query("SELECT to_regclass('public.analytics_social_snapshots') AS found"))[0].found,null);
  await db.query("CREATE TABLE existing_data(id int primary key, message text); INSERT INTO existing_data VALUES(1,'synthetic existing fixture')");
  const migrations=await db.runMigrations();
  assert.equal(migrations.length,1);
  assert.equal((await db.runMigrations()).length,0);
  const runner=db.createQueryRunner();
  await new AddAnalyticsSocialSnapshots1794860002000().up(runner);
  await runner.release();
  const config={get:()=>undefined};
  const redis={status:'ready',set:async()=>{throw new Error('not connected')}};
  const social=new SocialAnalyticsService(db,config,redis);
  const empty=await social.getChannels();assert.equal(empty.channels.length,6);
  assert.ok(empty.channels.every(c=>c.snapshot===null&&c.connection==='not-connected'));
  const today=new Date().toISOString().slice(0,10);
  const manual={observedOn:today,periodKind:'unknown',periodStart:null,periodEnd:null,
    metrics:{views:98765},demographicsStatus:'withheld',demographics:[]};
  await social.saveManual('linkedin',manual);
  await social.saveManual('linkedin',{...manual,metrics:{views:98766,buttonClicks:0}});
  const saved=(await social.getChannels()).channels.find(c=>c.provider==='linkedin').snapshot;
  assert.deepEqual(saved.metrics,{views:98766,buttonClicks:0});assert.equal(saved.method,'manual');
  assert.equal(saved.demographicsStatus,'withheld');
  await assert.rejects(social.saveManual('linkedin',{...manual,observedOn:'2026-01-01'}),/newer observation/);
  await assert.rejects(social.saveManual('linkedin',{...manual,metrics:{secret:1}}),/Invalid/);
  await assert.rejects(social.refreshGithub(),/not connected/);
  assert.deepEqual((await social.getChannels()).channels.find(c=>c.provider==='linkedin').snapshot.metrics,saved.metrics);
  for(const provider of ['github','facebook','instagram','youtube','gsc']){
    const key=SOCIAL_CATALOG[provider].metrics[0].key;
    await social.saveManual(provider,{...manual,metrics:{[key]:98767}});
  }
  assert.equal((await db.query('SELECT count(*)::int as count FROM analytics_social_snapshots'))[0].count,6);
  await assert.rejects(db.query("INSERT INTO analytics_social_snapshots SELECT 'unapproved',observed_on,period_kind,period_start,period_end,metrics,demographics_status,demographics,method,updated_at FROM analytics_social_snapshots LIMIT 1"),/check constraint/);
  assert.equal((await db.query('SELECT message FROM existing_data WHERE id=1'))[0].message,'synthetic existing fixture');
  const fakeConfig={get:()=> 'synthetic-read-only-test-token'};
  const syncService=new SocialAnalyticsService(db,fakeConfig,{status:'ready',set:async()=> 'OK'});
  const previousFetch=global.fetch;
  try {
    global.fetch=async()=>({ok:false});
    await assert.rejects(syncService.refreshGithub(),/saved snapshot retained/);
    assert.deepEqual((await social.getChannels()).channels.find(c=>c.provider==='github').snapshot.metrics,{views:98767});
    global.fetch=async()=>({ok:true,json:async()=>({count:456789,uniques:4567})});
    await syncService.refreshGithub();
    const refreshed=(await social.getChannels()).channels.find(c=>c.provider==='github').snapshot;
    assert.equal(refreshed.method,'api');assert.equal(refreshed.metrics.views,456789);
    const limited=new SocialAnalyticsService(db,fakeConfig,{status:'ready',set:async()=> null});
    await assert.rejects(limited.refreshGithub(),/wait one minute/);
    assert.ok(!JSON.stringify(await syncService.getChannels()).includes('synthetic-read-only-test-token'));
  }finally{global.fetch=previousFetch;}
  console.log('PASS actual PostgreSQL additive TypeORM migration, idempotent application, previous data unchanged, six-row bound, manual replacement, stale/invalid rejection, GitHub sync/failure/rate limit with synthetic upstream fixtures.');
 }finally{if(db.isInitialized)await db.destroy();}
})().catch(e=>{console.error(e);process.exitCode=1});
