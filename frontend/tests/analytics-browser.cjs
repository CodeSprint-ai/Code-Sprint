// Browser smoke against isolated local Next.js only. Supply installed Playwright Core module path.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Node-only CJS fixture runner
const assert = require('node:assert/strict');
// eslint-disable-next-line @typescript-eslint/no-require-imports -- optional installed local browser dependency
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
(async () => {
  const base = new URL(process.env.ANALYTICS_TEST_BASE_URL || 'http://localhost:3019');
  assert.ok(['localhost','127.0.0.1'].includes(base.hostname));
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  try {
    const context = await browser.newContext();
    const events = [];
    await context.route('**/*', async route => {
      const req=route.request();
      const url=new URL(req.url());
      if (url.pathname==='/analytics/event') {
        if(req.method()==='POST') {
          const data=req.postDataJSON();
          assert.ok(!req.headers().authorization && !req.headers().cookie && !req.headers().referer);
          events.push(data);
        }
        await route.fulfill({status:200,headers:{'access-control-allow-origin':base.origin,'access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'content-type'},contentType:'application/json',body:'{"recorded":true}'});
      } else if (url.origin===base.origin) await route.continue();
      else await route.abort(); // no production or third-party access
    });
    const page=await context.newPage();
    await page.goto(base.href,{waitUntil:'networkidle'});
    await page.getByRole('button',{name:'Keep analytics off',exact:true}).click();
    await page.reload({waitUntil:'networkidle'});
    assert.equal(events.length,0);
    assert.equal(await page.getByRole('button',{name:'Keep analytics off',exact:true}).count(),0);
    await page.goto(new URL('/cookies',base).href,{waitUntil:'networkidle'});
    await page.getByRole('button',{name:'Allow analytics',exact:true}).click();
    await page.goto(base.href,{waitUntil:'networkidle'});
    assert.equal(events.length,1);
    assert.equal(events[0].target,'home');
    await page.getByRole('link',{name:'Start practicing',exact:true}).click();
    await page.waitForURL('**/auth/signup');
    await page.waitForLoadState('networkidle');
    for (let i=0;i<50&&!events.some(e=>e.event==='page'&&e.target==='signup');i++) await new Promise(resolve=>setTimeout(resolve,100));
    assert.ok(events.some(e=>e.event==='click'&&e.target==='hero-signup'),JSON.stringify(events));
    assert.ok(events.some(e=>e.event==='page'&&e.target==='signup'),JSON.stringify(events));
    const count=events.length;
    await page.goto(new URL('/cookies',base).href,{waitUntil:'networkidle'});
    await page.getByRole('button',{name:'Keep analytics off',exact:true}).click();
    await page.goto(base.href,{waitUntil:'networkidle'});
    assert.equal(events.length,count);
    await page.goto(new URL('/admin/analytics',base).href,{waitUntil:'networkidle'});
    assert.equal(new URL(page.url()).pathname,'/auth/login');
    const sitemap=await (await context.request.get(new URL('/sitemap.xml',base).href)).text();
    assert.ok(!sitemap.includes('/admin/analytics'));
    const response=await context.request.get(new URL('/admin/analytics',base).href,{maxRedirects:0});
    assert.equal(response.headers()['x-robots-tag'],'noindex, nofollow');
    console.log('PASS browser refusal/default-off, opt-in page + real button click, revocation, credential/referrer omission, logged-out admin redirect and sitemap.');
  } finally {
    await browser.close();
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
