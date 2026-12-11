'use strict';
const assert=require('node:assert/strict');

// Contrôle de la vue réelle au 181 rue du Docteur Charcot. Les réponses et
// les images Google restent dans le navigateur éphémère de la recette.
module.exports=async function checkFacade(page){
 await page.setViewportSize({width:1420,height:840});
 await page.click('#reset');await page.click('[data-entry=manual]');
 await page.fill('#town','Les Sables-d’Olonne');
 await page.locator('#perimeter summary').click();
 await page.fill('#ref','85194000AK0763');
 const imageResponse=page.waitForResponse(r=>{
  const u=new URL(r.url());
  return (/^streetviewpixels.*\.googleapis\.com$/.test(u.hostname)||/\.ggpht\.com$/.test(u.hostname))
    &&r.status()===200&&(/image\//.test(r.headers()['content-type']||'')||u.pathname.includes('tile'));
 },{timeout:45000}).catch(()=>null);
 const search=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/recherche-fonciere'&&r.request().method()==='POST');
 const approches=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/foncier-vue-rue');
 await page.click('#submit');await page.waitForSelector('#facadeOpen:visible');
 const candidate=(await (await search).json()).candidats[0],roads=(await (await approches).json()).voies;
 console.log('FAÇADE cadrage',await page.textContent('#facadeAddress'),await page.textContent('#facadeSource'),candidate.cible_facade?.kind,roads.length+' points de voie');
 assert.match(await page.textContent('#identity'),/85194000AK0763/);
 const source=new URL(await page.getAttribute('#facadeFrame','src'));
 const href=await page.getAttribute('#facadeOpen','href'),destination=new URL(href);
 assert.equal(destination.hostname,'www.google.com');
 assert.equal(destination.searchParams.get('map_action'),'pano');
 assert.equal(destination.searchParams.get('viewpoint'),source.searchParams.get('location')||source.searchParams.get('cbll'));
 const angle=destination.searchParams.get('heading');
 assert.ok(angle!==null&&Number.isFinite(Number(angle)),'Le point de vue doit être orienté depuis la rue');
 assert.equal(source.searchParams.get('heading')||source.searchParams.get('cbp')?.split(',')[1],angle);
 const iframe=page.frameLocator('#facadeFrame');
 await iframe.locator('canvas').first().waitFor({state:'attached',timeout:33000});
 assert.ok(await imageResponse,'Le navigateur doit recevoir une image panoramique Google');
 const panoramaText=(await iframe.locator('body').innerText()).replace(/\s+/g,' ');
 console.log('FAÇADE panorama affiché',panoramaText.slice(0,200),'azimut',angle);
 const navigation=page.context().waitForEvent('request',{predicate:req=>req.isNavigationRequest()&&req.url()===href,timeout:14000});
 const [popup]=await Promise.all([page.waitForEvent('popup'),page.locator('#facadeOpen').click({position:{x:50,y:35}}),navigation]);
 assert.equal(await navigation.then(req=>new URL(req.url()).host),'www.google.com');
 await popup.close();
 assert.equal(await page.isVisible('#facadeOpen'),true);
 console.log('FAÇADE clic sur la photo, Google ouvert à part avec le même cadrage, recherche conservée');
 await page.setViewportSize({width:390,height:844});
 await page.waitForSelector('#facadeMobile #facadePanel');
 assert.equal(await page.isVisible('#facadeOpen'),true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
 await page.click('#reset');
 assert.equal(await page.isVisible('#facadePanel'),false);
 assert.equal(await page.getAttribute('#facadeOpen','href'),null);
 console.log('FAÇADE mobile et effacement OK');
};
