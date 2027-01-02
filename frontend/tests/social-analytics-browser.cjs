// Synthetic localhost browser integration. All remote traffic is intercepted.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Node-only CJS fixture runner
const assert=require('node:assert/strict');
// eslint-disable-next-line @typescript-eslint/no-require-imports -- optional installed local browser dependency
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
(async()=>{
 const base=new URL(process.env.ANALYTICS_TEST_BASE_URL||'http://localhost:3028');
 assert.ok(['localhost','127.0.0.1'].includes(base.hostname));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const titles={linkedin:'LinkedIn',github:'GitHub',facebook:'Facebook',instagram:'Instagram',youtube:'YouTube',gsc:'Google Search Console'};
  const mkChannel=provider=>({
    provider,label:titles[provider],metrics:[{key:'views',label:'Views',unit:'count',window:'period'},{key:'followers',label:'Followers',unit:'count',window:'observed'}],url:'https://example.invalid/'+provider,requirement:'Synthetic authorized access required.',connection:'not-connected',canSync:false,
    snapshot:provider==='linkedin'?{observedOn:'2026-04-01',periodKind:'exact',periodStart:'2026-03-01',periodEnd:'2026-03-31',metrics:{views:54321},demographicsStatus:'withheld',demographics:[],method:'manual',updatedAt:'2026-04-01T12:34:00.000Z'}:null,
  });
  let channels=Object.keys(titles).map(mkChannel);
  const requests=[];
  async function makeContext(role){
   const context=await browser.newContext();
   await context.addCookies([{name:'is_authenticated',value:'true',url:base.origin}]);
   await context.addInitScript(role=>{
     window.localStorage.setItem('auth-storage',JSON.stringify({state:{user:{userUuid:'synthetic',name:'Fixture',email:'fixture@example.invalid',role},token:'synthetic-local-token'},version:0}));
     window.localStorage.setItem('codesprint-analytics-consent-v1','denied');
   },role);
   await context.route('**/*',async route=>{
    const req=route.request();const url=new URL(req.url());
    if(url.origin===base.origin)return route.continue();
    if(!['localhost','127.0.0.1'].includes(url.hostname))return route.abort();
    const headers={'access-control-allow-origin':base.origin,'access-control-allow-credentials':'true','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,content-type,accept'};
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
    if(url.pathname==='/analytics/social'&&req.method()==='GET') {
      requests.push('read-social');
      return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify({channels,demographicsCategories:{country:['Canada','Other']}})});
    }
    if(url.pathname==='/analytics/social/facebook'&&req.method()==='POST'){
      const payload=req.postDataJSON();
      assert.equal(req.headers().authorization,'Bearer synthetic-local-token');
      assert.deepEqual(payload.metrics,{views:765432});
      assert.equal(payload.demographicsStatus,'withheld');
      assert.equal(payload.periodKind,'last_30_days');
      channels=channels.map(ch=>ch.provider==='facebook'?{...ch,snapshot:{...payload,method:'manual',updatedAt:'2026-04-01T12:35:00Z'}}:ch);
      requests.push('write-facebook');
      return route.fulfill({status:200,headers,contentType:'application/json',body:'{"saved":true}'});
    }
    if(url.pathname==='/analytics/summary'){
      const metrics=Object.fromEntries(['learners','verifiedLearners','newLearners','verifiedNewLearners','activeLearners','learnersSubmitting','newLearnersSubmitting','submissions','acceptedSubmissions','sprintsCreated','sprintsCompleted','aiHintRequests','aiAnalyses','waitlistEntries','contactRequests'].map(k=>[k,12345]));
      return route.fulfill({status:200,headers,contentType:'application/json',body:JSON.stringify({start:'2026-03-03',endExclusive:'2026-04-02',metrics,daily:[],countries:[],web:null})});
    }
    return route.abort();
   });
   return context;
  }
  const user=await makeContext('USER');const userPage=await user.newPage();
  await userPage.goto(new URL('/admin/analytics',base).href,{waitUntil:'networkidle'});
  await userPage.getByText('Product analytics is available to administrators only.').waitFor();
  assert.equal(requests.length,0);await user.close();
  const admin=await makeContext('ADMIN');const page=await admin.newPage();
  await page.goto(new URL('/admin/analytics',base).href,{waitUntil:'networkidle'});
  await page.getByRole('heading',{name:'Channel reach & engagement'}).waitFor();
  for(const title of Object.values(titles))await page.getByRole('heading',{name:title,exact:true}).waitFor();
  assert.ok((await page.getByRole('heading',{name:'LinkedIn',exact:true}).locator('xpath=ancestor::article').innerText()).replace(/[,\s]/g,'').includes('54321'));
  const facebook=page.getByRole('heading',{name:'Facebook',exact:true}).locator('xpath=ancestor::article');
  assert.ok((await facebook.innerText()).includes('No snapshot'));
  await facebook.getByRole('button',{name:'Enter snapshot'}).click();
  const editor=page.getByRole('region',{name:'Facebook snapshot form'});
  await editor.getByLabel('Observed date (UTC)').fill('2026-04-01');
  await editor.getByLabel('Reporting period').selectOption('last_30_days');
  await editor.getByLabel('Views',{exact:true}).fill('765432');
  await editor.getByLabel('Source report status').selectOption('withheld');
  await editor.getByRole('button',{name:'Save private snapshot'}).click();
  await page.getByText('Private channel snapshot saved.').waitFor();
  for(let i=0;i<20&&!((await facebook.innerText()).replace(/[,\s]/g,'').includes('765432'));i++)await new Promise(r=>setTimeout(r,100));
  assert.ok((await facebook.innerText()).replace(/[,\s]/g,'').includes('765432'));
  assert.ok((await facebook.innerText()).includes('Trailing 30 days'));
  assert.ok((await facebook.innerText()).includes('Source withheld demographics'));
  assert.equal(requests.filter(x=>x==='write-facebook').length,1);
  assert.equal(await page.getByRole('button',{name:'Refresh GitHub'}).count(),0);
  console.log('PASS localhost actual unified admin UI: ordinary USER blocked, six channel cards visible, missing vs stored figures, reporting range, private manual save, withheld status, GitHub unconfigured refresh absent.');
  await admin.close();
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
