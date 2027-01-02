// Run with explicit isolated localhost PG/Redis fixture URLs only.
// This test drops no real tables, and never reads an application environment.
const assert = require('node:assert/strict');
const { Client } = require('pg');
const Redis = require('ioredis');
const { AnalyticsService, analyticsRange } = require('../src/analytics/analytics.service.ts');
(async () => {
  const dbUrl = new URL(process.env.ANALYTICS_TEST_DATABASE_URL);
  const redisPort = Number(process.env.ANALYTICS_TEST_REDIS_PORT);
  assert.equal(dbUrl.hostname, '127.0.0.1');
  assert.equal(dbUrl.pathname, '/analytics_fixture');
  assert.ok(Number(dbUrl.port) >= 55433 && redisPort >= 56380);
  const client = new Client({connectionString: dbUrl.toString()});
  const redis = new Redis({host:'127.0.0.1',port:redisPort,lazyConnect:true,maxRetriesPerRequest:0});
  try {
    await client.connect();
    await redis.connect();
    assert.equal(await redis.dbsize(),0,'must use brand-new isolated Redis fixture');
    await client.query(`
      CREATE TABLE users(uuid uuid PRIMARY KEY, created_at timestamp NOT NULL, is_verified boolean NOT NULL, country varchar(100), role text, status text);
      CREATE TABLE submissions(user_id uuid, status text, created_at timestamp NOT NULL);
      CREATE TABLE sprint_sessions(user_id uuid, status text, created_at timestamp NOT NULL, completed_at timestamp);
      CREATE TABLE ai_usage_ledger(user_uuid uuid, kind text, status text, created_at timestamptz NOT NULL);
      CREATE TABLE engagement_requests(kind text, created_at timestamptz NOT NULL);
    `);
    const {start, end, dates}=analyticsRange();
    const fresh=dates[29]+'T03:00:00Z';
    const old=new Date(new Date(start).getTime()-86400000).toISOString();
    const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
    for(let n=1;n<=10;n++) {
      const role=n===9?'ADMIN':'USER';
      const status=n===10?'deleted':n===2?'unverified':'active';
      const country=n<=6?'Pakistan':n===7?'Other private text not returned':'USA';
      await client.query('INSERT INTO users VALUES($1,$2,$3,$4,$5,$6)',[id(n),n<=2?fresh:old,n!==2,country,role,status]);
    }
    await client.query('INSERT INTO submissions VALUES($1,$2,$3),($1,$4,$3),($5,$2,$3),($6,$2,$3),($7,$2,$8),($9,$2,$3)',
      [id(1),'ACCEPTED',fresh,'WRONG_ANSWER',id(2),id(9),id(3),old,id(10)]);
    await client.query('INSERT INTO sprint_sessions VALUES($1,$2,$3,$3)',[id(3),'COMPLETED',fresh]);
    await client.query('INSERT INTO ai_usage_ledger VALUES($1,$2,$3,$4),($5,$6,$7,$4),($1,$6,$7,$4),($8,$2,$3,$4)',
      [id(4),'analysis','completed',fresh,id(5),'hint','reserved',id(9)]);
    await client.query('INSERT INTO engagement_requests VALUES($1,$2),($3,$2),($1,$4)',['waitlist',fresh,'contact',old]);
    const service = new AnalyticsService({ query: async (sql,params)=>(await client.query(sql,params)).rows },redis);
    const event={consent:'analytics-v1',event:'page',target:'home',source:'linkedin',device:'small-screen'};
    assert.equal(await service.record(event),true);
    assert.equal(await service.record({...event,event:'click',target:'hero-signup'}),true);
    const summary=await service.summary();
    assert.equal(summary.start,start);assert.equal(summary.endExclusive,end);
    assert.deepEqual(summary.metrics,{
      learners:8,verifiedLearners:7,newLearners:2,verifiedNewLearners:1,activeLearners:4,learnersSubmitting:2,
      newLearnersSubmitting:2,submissions:3,acceptedSubmissions:2,sprintsCreated:1,sprintsCompleted:1,aiHintRequests:0,
      aiAnalyses:1,waitlistEntries:1,contactRequests:1,
    });
    assert.deepEqual(summary.countries,[{label:'Pakistan',count:6}]);
    assert.deepEqual(summary.web.pages,[{label:'home',count:1}]);
    assert.deepEqual(summary.web.clicks,[{label:'hero-signup',count:1}]);
    assert.deepEqual(summary.daily.at(-1),{date:dates[29],signups:2,submissions:3});
    const dayKey='codesprint:analytics:v1:'+dates[29];
    const fields=await redis.hkeys(dayKey);
    assert.deepEqual(fields.sort(),['click:hero-signup','device:small-screen','page:home','source:linkedin','total']);
    const ttl=await redis.ttl(dayKey);
    assert.ok(ttl>89*86400 && ttl<=90*86400);
    const expiresAt=await redis.expiretime(dayKey);
    // Every stored count is a fixed label, not a user/session key. Shared cap
    // applies to a second simulated backend instance as well.
    for(let i=0;i<298;i++) assert.equal(await service.record(event),true);
    assert.equal(await service.record(event),false);
    const another=new AnalyticsService({},redis);
    assert.equal(await another.record(event),false);
    assert.equal(await redis.hget(dayKey,'total'),'300');
    assert.equal(await redis.expiretime(dayKey),expiresAt);
    const minuteKey=(await redis.keys('codesprint:analytics:v1:minute:*'))[0];
    assert.ok(await redis.ttl(minuteKey)<=120);
    await redis.del(minuteKey);
    await redis.hset(dayKey,'total','30000');
    const dailyCap=new AnalyticsService({},redis);
    assert.equal(await dailyCap.record(event),false);
    assert.equal(await redis.hget(dayKey,'total'),'30000');
    console.log('PASS actual PostgreSQL aggregate cohort, 30-day boundaries, role/status exclusion, country suppression, daily activation, real Redis atomic shared caps, fixed TTL and PII-free keys.');
  } finally {
    await client.end();
    redis.disconnect();
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
