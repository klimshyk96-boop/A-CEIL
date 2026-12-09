/* Real Chromium interaction QA, synthetic data only; no account or cloud writes.
 * Runs only from the dedicated targeted QA workflow, not on every commit.
 */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const {open,reveal}=require('./browser-review.cjs');
const screenshots=path.join(__dirname,'..','qa-artifacts');
fs.mkdirSync(screenshots,{recursive:true});
const baseId='11111111-1111-4111-8111-111111111111';
const ids=Array.from({length:5},(_,i)=>'22222222-2222-4222-8222-'+String(i+1).padStart(12,'0'));
const rows=()=>[
  {id:baseId,_dbId:baseId,name:'Соборна, тест',state:'{}',report_token:'a'.repeat(64)},
  ...ids.map((id,i)=>({
    id,_dbId:id,_comparisonSourceId:baseId,name:'Соборна — Копія '+(i+1),
    state:JSON.stringify({comparisonSourceId:baseId}),
    report_token:i===0?'b'.repeat(64):i===2?'d'.repeat(64):null,
    ...(i===2?{report_expires_at:'2020-01-01T00:00:00Z'}:{})
  }))
];
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.ACEIL_CHROMIUM_PATH||undefined});
  try{
    for(const width of [320,390,1440]){
      const {page,errors,missing}=await open(browser,width);
      await reveal(page);

      if(width===390){
        // 18 corners, including actual 39, 38, 40, 3.5 and 10 cm sides.
        // Exercise the same dock and sequential keyboard entry as on iPhone.
        const expected=await page.evaluate(()=>{
          resetAllSilent();viewScale=1;viewOffsetX=0;viewOffsetY=0;
          const p=[[0,0],[500,0],[500,100],[461,100],[461,138],[500,138],[500,180],[460,180],[460,183.5],[500,183.5],[500,250],[490,250],[490,289],[500,289],[500,350],[480,350],[480,390],[0,390]];
          pts=p.map(([x,y])=>({x:x+100,y:y+100}));lengths=Array(p.length).fill(0);realPts=[];closed=true;circleMode=false;wallTypes=p.map(()=> 'straight');diagonals=[];diagonalOverrides={};draw();
          openSideInputModal(0);
          return p.map((v,i)=>Math.hypot(p[(i+1)%p.length][0]-v[0],p[(i+1)%p.length][1]-v[1]));
        });
        const dock=page.locator('#aceilDimsV18');
        await dock.waitFor({state:'visible'});
        const field=i=>dock.locator('input[data-di="'+i+'"]');
        for(let i=0;i<expected.length;i++){
          await field(i).fill('');
          await field(i).pressSequentially(String(expected[i]).replace('.',','));
          assert.equal(await field(i).inputValue(),String(expected[i]).replace('.',','));
        }
        assert(expected.includes(39)&&expected.includes(3.5));
        // Previously, open() reinitialized every field from unsaved lengths.
        await page.evaluate(()=>openSideInputModal(2));
        assert.equal(await field(2).inputValue(),'39','repeat opening must not erase a valid draft');
        assert.equal(await field(7).inputValue(),'3,5','repeat opening must preserve short decimal walls');
        await field(2).focus();
        await dock.locator('.aceil-dims-mode').click();
        assert.equal(await dock.locator('input[data-di]').inputValue(),'39');
        await dock.locator('input[data-di]').fill('39');
        await dock.locator('[data-nav="1"]').click();
        await dock.locator('[data-nav="-1"]').click();
        assert.equal(await dock.locator('input[data-di]').inputValue(),'39');
        await dock.locator('.aceil-dims-mode').click();
        assert.equal(await field(2).inputValue(),'39');
        await field(2).fill('.');
        await dock.locator('.aceil-dims-apply').click();
        assert.equal(await dock.isVisible(),true,'invalid text cannot silently become zero');
        assert.equal(await field(2).inputValue(),'.');
        await field(2).fill('39');
        await dock.locator('.aceil-dims-apply').click();
        await dock.waitFor({state:'hidden'});
        assert.deepEqual(await page.evaluate(()=>lengths.slice()),expected,'all 18 entered lengths survive rebuild');
        await page.evaluate(()=>openSideInputModal(2));
        assert.equal(await field(2).inputValue(),'39');
        assert.equal(await field(7).inputValue(),'3.5');
        await dock.locator('.aceil-dims-x').click();
        await page.evaluate(()=>resetAllSilent());
        console.log('SHORT_WALL_INPUT_QA 18 sides, 39 cm, 3.5 cm, reopen, navigation, validation, rebuild PASS');
      }

      if(width===390){
        // Use a fresh browser context, not the draft left by the 18-wall test.
        // Its pending film recalculation can reintroduce measured area into this fixture.
        const productPage=await open(browser,width);const page=productPage.page;
        try{
        await reveal(page);
        await page.waitForTimeout(2200);
        const data=await page.evaluate(()=>{
          resetAllSilent();
          document.getElementById('area').textContent='0.00';
          document.getElementById('per').textContent='0.00';
          document.getElementById('inCorners').textContent='0';
          document.getElementById('outCorners').textContent='0';
          window.__A·CEILNomenCatalogV339={items:[],groups:[]};
          elemGroups=[{id:'lights',name:'Освітлення'}];
          elemItems=[{id:'ch',groupId:'lights',name:'Люстра',qty:6,price:350,unit:'шт',source:'chandelier',manualQtyOverride:true,inputMode:'plus',icon:'💡'},{id:'break',groupId:'lights',name:'Обрив вмонтованого шинопровода',qty:0,price:500,unit:'шт',icon:'📦'}];
          window.__A·CEILNomenCatalogV339={items:structuredClone(elemItems),groups:structuredClone(elemGroups)};
          document.getElementById('elementsModal').classList.add('open');renderElemList();
          return Number(document.getElementById('elemTotalValue').textContent.replace(/[^0-9.]/g,''));
        });
        assert.equal(data,2100);
        assert.equal(await page.locator('.aceil-product-add').count(),1);
        assert.equal(await page.locator('#emrow_ch .aceil-product-add').count(),1,'small plus belongs inside existing installation row');
        assert.equal(await page.locator('.aceil-product-add').innerText(),'+');
        assert.equal(await page.locator('#emrow_break .aceil-product-add').count(),0);
        const bounds=await page.evaluate(()=>{
          const row=document.getElementById('emrow_ch'),button=row.querySelector('.aceil-product-add'),name=row.querySelector('.em-name'),qty=row.querySelector('.em-qty-input');
          const a=button.getBoundingClientRect(),b=name.getBoundingClientRect(),c=qty.getBoundingClientRect();
          return {width:a.width,inside:a.left>=b.left-1&&a.right<=b.right+1,clear:a.right<=c.left+1};
        });
        assert(bounds.width<=28&&bounds.inside&&bounds.clear,JSON.stringify(bounds));

        await page.locator('.aceil-product-add').click();
        const modal=page.locator('#aceilProductModal');
        await modal.locator('input').nth(0).fill('Люстра Test A');
        await modal.locator('input').nth(1).fill('2');
        await modal.locator('input').nth(2).fill('1250,50');
        await modal.getByRole('button',{name:'Зберегти',exact:true}).click();
        await modal.waitFor({state:'detached'});
        const result=await page.evaluate(()=>{
          const p=elemItems.find(i=>i.roomScopedKind==='lighting-product');
          const groups=_modernGetNomenclatureGroupsFromState({elemItems,elemGroups});
          const repo=window['A·CEIL'].RoomNomenclature;
          const loaded=repo.prepareLoad({rooms:[{state:JSON.stringify({elemItems,elemGroups})}]},0);
          const fresh=repo.newRoomState();
          return {product:p,install:elemItems.find(i=>i.id==='ch'),report:groups.flatMap(g=>g.items).map(i=>i.name),total:_modernGroupsTotal(groups),fresh:fresh.elemItems.some(i=>i.roomScopedKind==='lighting-product'),restored:loaded.items.find(i=>i.id===p.id),catalog:_nomenV339CatalogItems(elemItems).some(i=>i.roomScopedKind==='lighting-product')};
        });
        assert.equal(result.product.qty,2);assert.equal(result.product.price,1250.5);assert.equal(result.install.qty,6);assert.equal(result.install.price,350);
        assert.equal(result.total,4601,JSON.stringify(result));assert(result.report.includes('Товар: Люстра Test A'));
        assert.equal(result.fresh,false);assert.equal(result.catalog,false);assert.equal(result.restored.price,1250.5);
        // Reuse the normal icon library on the merchandise line, not its installation.
        await page.locator('.aceil-room-product .em-icon').click();
        const iconModal=page.locator('#emojiModal');
        await iconModal.locator('[data-nom-icon-set=selected]').click();
        await iconModal.locator("button[onclick=\"selectNomenclatureSvgIcon('selected-chandelier')\"]").click();
        assert.equal(await page.locator('.aceil-room-product .em-icon svg').count(),1);
        const iconState=await page.evaluate(()=>{
          const item=elemItems.find(i=>i.roomScopedKind==='lighting-product');
          const saved=JSON.parse(localStorage.getItem('ceiling_v18')).elemItems.find(i=>i.id===item.id);
          return {icon:item.icon,selected:item.iconUserSelected,saved:saved.icon,qty:item.qty,price:item.price,parent:elemItems.find(i=>i.id==='ch').icon};
        });
        assert.equal(iconState.icon,'svg:selected-chandelier');assert.equal(iconState.selected,true);
        assert.equal(iconState.saved,iconState.icon);assert.equal(iconState.qty,2);assert.equal(iconState.price,1250.5);assert.equal(iconState.parent,'💡');
        await page.locator('.aceil-room-product button').last().click();
        await modal.locator('input').nth(2).fill('1500');
        await modal.getByRole('button',{name:'Зберегти',exact:true}).click();
        assert.equal(await page.evaluate(()=>_modernGroupsTotal(_modernGetNomenclatureGroupsFromState({elemItems,elemGroups}))),5100);
        assert.equal(await page.locator('.aceil-room-product .em-icon svg').count(),1);
        const restoredIcon=await page.evaluate(()=>{
          const item=elemItems.find(i=>i.roomScopedKind==='lighting-product');
          const repo=window['A·CEIL'].RoomNomenclature;
          return repo.prepareLoad({rooms:[{state:JSON.stringify({elemItems,elemGroups})}]},0).items.find(i=>i.id===item.id).icon;
        });
        assert.equal(restoredIcon,'svg:selected-chandelier','editing the price and reloading the room must preserve the selected icon');
        await page.locator('.aceil-room-product button').last().click();
        page.once('dialog',d=>d.accept());
        await modal.getByRole('button',{name:'Видалити',exact:true}).click();
        assert.equal(await page.locator('.aceil-room-product').count(),0);
        assert.equal(await page.evaluate(()=>_modernGroupsTotal(_modernGetNomenclatureGroupsFromState({elemItems,elemGroups}))),2100);
        await page.evaluate(()=>{document.getElementById('elementsModal').classList.remove('open');resetAllSilent()});
        assert.deepEqual(productPage.errors,[]);
        console.log('ROOM_PRODUCT_QA add edit delete independent price report group and new room isolation PASS');
        }finally{await page.close()}
      }

      if(width===390){
        const safetyPage=await open(browser,width);const p=safetyPage.page;
        try{
          await reveal(p);await p.waitForTimeout(2200);
          const result=await p.evaluate(async()=>{
            const root=window['A·CEIL'],repo=root.ProjectRepository,old={pts:[{x:100,y:100},{x:400,y:100},{x:400,y:400},{x:100,y:400}],lengths:[300,300,300,300],realPts:[{x:0,y:0},{x:300,y:0},{x:300,y:300},{x:0,y:300}],closed:true};
            const id='11111111-1111-4111-8111-111111111111';
            repo.replaceAll([{id,_dbId:id,name:'Saved A',state:JSON.stringify(old)}]);
            _currentProjectId=id;_activeObjectId=null;_activeRoomIdx=null;window._activeRoomId=null;
            pts=structuredClone(old.pts);lengths=old.lengths.slice();realPts=structuredClone(old.realPts);closed=true;
            saveState();window.A_CEIL_CloudFirst.schedule('pre_clear',500);
            resetAll();
            pts=[{x:10,y:10},{x:20,y:10},{x:20,y:20}];lengths=[10,10,10];realPts=[];closed=true;saveState();
            await new Promise(r=>setTimeout(r,1200));
            const p=repo.list().find(x=>x.id===id);
            return {id:_currentProjectId,object:_activeObjectId,room:window._activeRoomId,original:JSON.parse(p.state).lengths,points:pts.length,legacy:window['A·CEILCloudFirstV330'].status().activeId};
          });
          assert.deepEqual(result.original,[300,300,300,300]);assert.equal(result.id,null);assert.equal(result.object,null);assert.equal(result.room,null);assert.equal(result.points,3);assert.equal(result.legacy,null);
          assert.deepEqual(safetyPage.errors,[]);
          console.log('CLEAR_NEW_DRAWING_QA existing project remains untouched after clear and new drawing PASS');
        }finally{await p.close()}
      }
      // Actual input handler used by both mobile touch and desktop click.
      const sketch=await page.evaluate(()=>{
        resetAllSilent();ACEILContour.setSnap(true);viewScale=1;viewOffsetX=0;viewOffsetY=0;
        const w=ACEILCanvas.width(cv),h=ACEILCanvas.height(cv),r=cv.getBoundingClientRect();
        const taps=[[.24,.78],[.24,.18],[.71,.16],[.69,.48],[.53,.49],[.55,.81]];
        function tap(p){handleInputEvent(r.left+p[0]*r.width,r.top+p[1]*r.height)}
        taps.forEach(tap);const before=pts.map(p=>({...p}));tap(taps[0]);
        const after=pts.map(p=>({...p})),finished=closed;
        const orthogonal=after.every((p,i)=>{const n=after[(i+1)%after.length];return (p.x===n.x)!==(p.y===n.y)});
        const empty=realPts.length===0;
        resetAllSilent();
        const bayTaps=[[.15,.78],[.15,.32],[.32,.32],[.42,.17],[.58,.17],[.68,.32],[.85,.32],[.85,.78]];
        bayTaps.forEach(tap);tap(bayTaps[0]);
        const bayOk=closed&&pts.length===8&&pts[3].x!==pts[2].x&&pts[3].y!==pts[2].y&&pts[5].x!==pts[4].x&&pts[5].y!==pts[4].y;
        resetAllSilent();ACEILContour.setSnap(false);tap([.25,.25]);tap([.6,.5]);
        const free=pts.length===2&&pts[0].x!==pts[1].x&&pts[0].y!==pts[1].y;
        resetAllSilent();ACEILContour.setSnap(true);
        return {count:before.length,finished,orthogonal,empty,free,bayOk};
      });
      assert.deepEqual(sketch,{count:6,finished:true,orthogonal:true,empty:true,free:true,bayOk:true},'unmeasured sketch snaps at every tap and closes at 90°, free mode remains');
      // The confidence panel and actual canvas must keep suggesting independent
      // measurements after a successful first diagonal, then stop at full rank.
      const coverageQA=await page.evaluate(()=>{
        resetAllSilent();
        pts=[{x:100,y:300},{x:100,y:100},{x:200,y:100},{x:250,y:50},{x:350,y:50},{x:400,y:100},{x:500,y:100},{x:500,y:300}];
        realPts=pts.map(p=>({...p}));
        lengths=pts.map((p,i)=>Math.hypot(pts[(i+1)%pts.length].x-p.x,pts[(i+1)%pts.length].y-p.y));
        closed=true;circleMode=false;wallTypes=pts.map(()=>'straight');diagonals=[];diagonalOverrides={};
        const results=[];
        for(let i=0;i<=5;i++){
          const r=window.A·CEILMeasureConfidence.analyze();
          updateChecks();
          const d=window._autoControlDiagonals[0];
          const rec=r.verdict.recommend;
          results.push({missing:r.coverage&&r.coverage.missing,count:window._autoControlDiagonals.length,
            same:!rec&&!d||!!(d&&rec&&d.a===Math.min(rec.a,rec.b)&&d.b===Math.max(rec.a,rec.b)),
            duplicate:!!(d&&diagonals.some(p=>p[0]===d.a&&p[1]===d.b)),pulse:!!window._recommendedDiagHighlight});
          if(!d)break;
          diagonals.push([d.a,d.b]);
          diagonalOverrides[d.measurementKey||d.label]=Math.hypot(realPts[d.b].x-realPts[d.a].x,realPts[d.b].y-realPts[d.a].y);
        }
        resetAllSilent();
        return results;
      });
      assert.equal(coverageQA.length,6);
      coverageQA.forEach((r,i)=>assert.deepEqual(r,{missing:5-i,count:i<5?1:0,same:true,duplicate:false,pulse:false},'constraint-driven canvas sequence '+i));
      const safeContour=await page.evaluate(()=>{
        const square=[{x:0,y:0},{x:100,y:0},{x:100,y:100},{x:0,y:100}];
        const check=window.A_CEIL_HonestGeometry.safeExplicitContour;
        return {valid:check(square,square),mirror:check(square,square.slice().reverse()),
          crossed:check(square,[square[0],square[2],square[1],square[3]]),
          collapsed:check(square,[square[0],square[1],square[1],square[3]])};
      });
      assert.deepEqual(safeContour,{valid:true,mirror:false,crossed:false,collapsed:false});
      const diagonalRebuild=await page.evaluate(()=>{
        resetAllSilent();
        pts=[{x:100,y:100},{x:300,y:100},{x:300,y:300},{x:100,y:300}];
        lengths=[100,100,100,100];closed=true;circleMode=false;wallTypes=pts.map(()=>'straight');
        notes=[];lightMarks=[];wallMarks=[];linearElements=[];window.ceilingCornices=[];
        elemItems=[];elemGroups=[];
        rebuild();
        const original=JSON.stringify(realPts);
        editDiagonal('AC',141,0,2);
        document.getElementById('diagEditInput').value='120';
        applyDiagEdit();
        const applied=Math.hypot(realPts[2].x-realPts[0].x,realPts[2].y-realPts[0].y);
        const sides=realPts.map((p,i)=>Math.hypot(realPts[(i+1)%4].x-p.x,realPts[(i+1)%4].y-p.y));
        const updated=JSON.stringify(realPts)!==original;
        const stable=JSON.stringify(realPts);
        editDiagonal('AC',120,0,2);
        document.getElementById('diagEditInput').value='500';
        applyDiagEdit();
        const rejected=window.A_CEIL_HonestGeometry.lastResult.invalid&&JSON.stringify(realPts)===stable;
        toggleDiagPair(0,2,false);
        const removed=diagonals.length===0&&!diagonalOverrides.AC;
        const restored=Math.hypot(realPts[2].x-realPts[0].x,realPts[2].y-realPts[0].y);
        // Existing coordinate-dependent objects must not be moved by the
        // new automatic diagonal path.
        const annotated=JSON.stringify(realPts);
        notes=[{text:'test',x:200,y:200}];
        editDiagonal('AC',141,0,2);
        document.getElementById('diagEditInput').value='120';
        applyDiagEdit();
        const layoutPreserved=JSON.stringify(realPts)===annotated&&notes[0].x===200;
        // Wall marks follow measured side anchors, not free coordinates.
        notes=[];toggleDiagPair(0,2,false);
        wallMarks=[{id:'anchor-test',sideIndex:1,type:'Тіньовий профіль',anchor:'start',offsetCm:20,lenCm:60,profileColor:'black'}];
        const markBefore=JSON.stringify(wallMarks);
        editDiagonal('AC',141,0,2);
        document.getElementById('diagEditInput').value='120';
        applyDiagEdit();
        const anchorPreserved=JSON.stringify(wallMarks)===markBefore&&Math.abs(Math.hypot(realPts[2].x-realPts[0].x,realPts[2].y-realPts[0].y)-120)<.05;
        // The legacy preview returns early if the catalogue is empty.
        // Seed a real synthetic item so both paths evaluate the same room.
        elemItems=[{id:'qa-preview',name:'QA',unit:'м',qty:0,price:0}];
        const api=window['A·CEIL'].calculationInputs, snapshot=api.captureCurrent();
        const sourceResults=['full_perimeter','total_area'].map(source=>{
          const old=window.previewLegacyNomenclatureSource(source,elemItems[0]);
          const next=api.previewStraightSource(snapshot,source);
          return {source,old:old??null,next:next??null};
        });
        const sourceParity=sourceResults.every(({old,next})=>!!old&&!!next&&old.qty===next.qty&&old.unit===next.unit);
        const reference={items:[{id:'a',qty:2,price:100,manualQtyOverride:true},{id:'b',qty:1,price:200,filmSelected:true}],groups:[{id:'g',name:'QA'}]};
        const candidate=structuredClone(reference);
        const same=api.compareEstimates(reference,candidate).equal;
        candidate.items[0].qty=1;candidate.items[1].price=300;
        candidate.items[1].filmSelected=false;
        const diff=api.compareEstimates(reference,candidate);
        const rowParity=same&&!diff.equal&&diff.referenceTotal===diff.candidateTotal&&diff.differences.length===3;
        let duplicateRejected=false;
        try{api.compareEstimates(reference,{items:[candidate.items[0],candidate.items[0]],groups:[]})}catch(e){duplicateRejected=true}
        const contextReadOnly=Object.isFrozen(snapshot)&&Object.isFrozen(snapshot.layout.wallMarks[0])&&snapshot.layout.wallMarks[0]!==wallMarks[0]&&JSON.stringify(snapshot)===JSON.stringify(api.captureCurrent());
        wallMarks[0].offsetCm=21;
        const contextDetached=snapshot.layout.wallMarks[0].offsetCm===20;
        const stableWithMark=JSON.stringify(realPts);
        wallMarks[0].offsetCm=90; // invalid side anchor must remain protected.
        editDiagonal('AC',120,0,2);
        document.getElementById('diagEditInput').value='130';
        applyDiagEdit();
        const malformedProtected=JSON.stringify(realPts)===stableWithMark;
        resetAllSilent();
        return {applied,sides,updated,rejected,removed,restored,layoutPreserved,anchorPreserved,contextReadOnly,contextDetached,malformedProtected,sourceParity,sourceResults,rowParity,duplicateRejected};
      });
      assert(Math.abs(diagonalRebuild.applied-120)<.05,'entered diagonal rebuilds the plain measured contour');
      assert(diagonalRebuild.sides.every(v=>Math.abs(v-100)<.05),'entered wall lengths remain unchanged');
      assert(diagonalRebuild.updated&&diagonalRebuild.rejected&&diagonalRebuild.removed&&diagonalRebuild.layoutPreserved);
      assert(diagonalRebuild.anchorPreserved&&diagonalRebuild.malformedProtected,'valid wall anchors survive; malformed anchors block rebuilding');
      assert(diagonalRebuild.contextReadOnly&&diagonalRebuild.contextDetached,'calculation inputs are frozen, detached and stable');
      assert(diagonalRebuild.sourceParity,'first pure source previews match actual legacy source handler: '+JSON.stringify(diagonalRebuild.sourceResults));
      assert(diagonalRebuild.rowParity&&diagonalRebuild.duplicateRejected,'estimate parity detects offsetting changes and ambiguous IDs');
      assert(Math.abs(diagonalRebuild.restored-Math.sqrt(20000))<.05,'removing a diagonal restores the original orthogonal intent');
      await page.evaluate((projects)=>{
        window['A·CEIL'].ProjectRepository.replaceAll(projects);
        const search=document.getElementById('projSearch');
        if(search)search.value='';
        const modal=document.getElementById('projectsModal');
        modal.classList.add('open');
        modal.style.display='flex';
        window.renderProjects();
      },rows());
      const selector='#projectsList .rp-project-card';
      await page.waitForSelector(selector);
      // A single visible object card represents the original and the
      // independent alternative in cloud storage.
      const first=page.locator('#projectsList .rp-project-card').first();
      let data=await page.evaluate(()=>{
        const cards=[...document.querySelectorAll('#projectsList .rp-project-card')];
        const badge=cards[0]?.querySelector('.aceil-variants-badge');
        const modal=document.querySelector('#projectsModal .modal')||document.getElementById('projectsModal');
        return {count:cards.length,badge:badge?.textContent||'',hasOldPanel:!!document.querySelector('.aceil-quote-reports'),
          bodyOverflow:document.documentElement.scrollWidth>innerWidth+2,
          cardBox:cards[0]?.getBoundingClientRect().toJSON(),
          modalBox:modal.getBoundingClientRect().toJSON()};
      });
      assert.equal(data.count,1,'one physical object = one card, never two separate quote cards');
      assert.match(data.badge,/2 варіанти/);
      assert.equal(data.hasOldPanel,false,'no confusing two-report panel under the card');
      assert.equal(data.bodyOverflow,false,'no horizontal page overflow');
      assert(data.cardBox.left>=-2&&data.cardBox.right<=width+2,'project card fits viewport');
      assert(data.modalBox.left>=-2&&data.modalBox.right<=width+2,'project modal fits viewport');
      await page.screenshot({path:path.join(screenshots,'reports-'+width+'.png'),fullPage:false});

      // The card (not merely the little badge) must open exactly two clear
      // options with independent report state and correct URLs.
      await first.click({position:{x:15,y:25}});
      await page.waitForSelector('.aceil-variant-picker');
      data=await page.evaluate(()=>{
        const picker=document.querySelector('.aceil-variant-picker');
        const backdrop=document.querySelector('.aceil-variant-picker-backdrop');
        const rows=[...picker.querySelectorAll('.aceil-variant-choice')];
        return {
          count:rows.length,
          names:rows.map(row=>row.querySelector('.aceil-variant-choice-open')?.textContent),
          reportStatus:rows.map(row=>row.querySelector('.aceil-variant-report-status')?.textContent),
          links:rows.map(row=>row.querySelector('a[href]')?.href||''),
          history:picker.querySelector('.aceil-variant-history')?.textContent||'',
          panel:picker.getBoundingClientRect().toJSON(),
          backdrop:backdrop.getBoundingClientRect().toJSON()
        };
      });
      assert.equal(data.count,2,'one selector, exactly H and the current no-insert alternative');
      assert.match(data.names[0],/Основний — H/);
      assert.match(data.names[1],/Безвставочний/);
      assert.equal(data.links[0],'https://a-ceil.pp.ua/r/'+'a'.repeat(20));
      assert.equal(data.links[1],'https://a-ceil.pp.ua/r/'+'b'.repeat(20));
      assert.match(data.reportStatus[0],/опубліковано/);
      assert.match(data.history,/Попередні версії \(4\)/);
      assert(data.panel.left>=-2&&data.panel.right<=width+2,'variant chooser fits mobile viewport');
      await page.screenshot({path:path.join(screenshots,'variant-picker-'+width+'.png'),fullPage:false});

      // Choose alternative drawing. It must open that saved project ID,
      // not the original and not a newly created copy.
      await page.evaluate(()=>{window.__qaSelectedVariant=null;window.loadProject=function(id){window.__qaSelectedVariant=id}});
      await page.locator('.aceil-variant-choice-open').nth(1).click();
      assert.equal(await page.evaluate(()=>window.__qaSelectedVariant),ids[0]);
      assert.equal(await page.locator('.aceil-variant-picker').count(),0,'selector closes on selection');
      assert.equal(await page.locator('#projectsList .rp-project-card').count(),1);

      // Older drawings remain available separately, never as 3rd/4th
      // quote choice or duplicate cards on the active tab.
      await page.locator('#projectsList .aceil-variants-badge').first().click();
      await page.locator('.aceil-variant-history').click();
      data=await page.evaluate(()=>{
        const cards=[...document.querySelectorAll('#projectsList .rp-project-card')];
        const tabs=document.getElementById('aceilProjectArchiveTabs');
        return {count:cards.length,
          activeTab:tabs?.querySelector('[data-project-view="history"]')?.classList.contains('active'),
          badges:document.querySelectorAll('#projectsList .aceil-variants-badge').length};
      });
      assert.equal(data.count,4,'four historical distinct cloud drawings are kept in Reserves');
      assert.equal(data.activeTab,true);
      assert.equal(data.badges,0);
      await page.locator('#aceilProjectArchiveTabs [data-project-view="active"]').click();
      assert.equal(await page.locator('#projectsList .rp-project-card').count(),1);
      // Filter hides the source; the navigation helper must restore it
      // without rewriting the cloud project collection.
      const jump=await page.evaluate(id=>{
        const search=document.getElementById('projSearch');
        search.value='Копія 5';window.renderProjects();
        const hidden=!document.querySelector('.aceil-variants-badge');
        const found=window.A_CEIL_ProjectArchive.jumpToProject(id);
        return {hidden,found,search:search.value,restored:!!document.querySelector('.aceil-variants-badge'),projects:window.getProjects().length};
      },baseId);
      assert.deepEqual(jump,{hidden:true,found:true,search:'',restored:true,projects:6});
      if(width===390){
        // Real browser and real bundled jsPDF: verify download from the image,
        // without any account, cloud write or external conversion service.
        const downloadWait=page.waitForEvent('download',{timeout:20000});
        await page.evaluate(async()=>{
          const canvas=document.createElement('canvas');
          canvas.width=800;canvas.height=1900;
          const ctx=canvas.getContext('2d');
          ctx.fillStyle='#fff';ctx.fillRect(0,0,800,1900);
          ctx.fillStyle='#0f172a';ctx.font='bold 32px Arial';
          ctx.fillText('A-CEIL PDF REPORT',50,110);
          await window.A_CEIL_ReportPdf.download(canvas.toDataURL('image/png'),'A-CEIL-qa-report.png');
        });
        const file=await downloadWait;
        assert.equal(file.suggestedFilename(),'A-CEIL-qa-report.pdf');
        const bytes=fs.readFileSync(await file.path());
        assert.equal(bytes.subarray(0,5).toString(),'%PDF-','download must be a valid PDF, not PNG with a new extension');
        assert(bytes.length>1000);
      }
      assert.equal(errors.length,0,'unexpected page errors: '+errors.join(' | '));
      console.log('PASS',JSON.stringify({width,visibleObjectCards:1,variantChoices:2,historyCount:4,restoreSearch:true,overflow:false,missingAssets:missing.length}));
      await page.close();
    }
    // Desktop redesign baseline: measure the actual rendered layout before
    // changing any production CSS. Mock auth/cloud; no real projects are read.
    for(const [width,height] of [[390,844],[1024,768],[1280,720],[1366,768],[1440,900],[1920,1080],[3440,1440]]){
      const {page,errors,missing}=await open(browser,width,1,undefined,p=>p.setViewportSize({width,height}));
      await reveal(page);
      await page.waitForTimeout(350);
      const collect=()=>page.evaluate(()=>{
        const selectors={header:'#rpCockpit',metrics:'.rpc-metrics',actions:'.rpc-tools',
          workspace:'#main-area',tools:'#A·CEILToolPanel',host:'.canvas-container',canvas:'#cv',
          sidebar:'.panel-column',estimate:'#aceilDesktopSidebar',rooms:'#roomTabsRow',
          roomMenu:'#A·CEILRoomMenu',zoom:'#aceilDesktopCanvasZoom',film:'#aceilColorPickerBtn'};
        function measure(el){
          if(!el)return null;
          const r=el.getBoundingClientRect(),s=getComputedStyle(el);
          return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),
            display:s.display,visibility:s.visibility,position:s.position,overflow:s.overflow,
            scrollW:el.scrollWidth,scrollH:el.scrollHeight,clientW:el.clientWidth,clientH:el.clientHeight,
            font:s.fontSize,grid:s.gridTemplateColumns};
        }
        const nodes=Object.fromEntries(Object.entries(selectors).map(([k,v])=>[k,measure(document.querySelector(v))]));
        const buttons=Array.from(document.querySelectorAll('#A·CEILToolPanel .tile-btn,.rpc-tools button,#aceilDesktopCanvasZoom button'))
          .filter(e=>e.getBoundingClientRect().width&&getComputedStyle(e).visibility!=='hidden')
          .map(e=>({name:(e.innerText||e.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ').slice(0,75),...measure(e)}));
        const canvas=document.getElementById('cv'),r=canvas.getBoundingClientRect(),hits=[];
        for(const fy of [.1,.5,.9])for(const fx of [.1,.5,.9]){
          const x=r.left+fx*r.width,y=r.top+fy*r.height,el=document.elementFromPoint(x,y);
          hits.push({fx,fy,hit:el===canvas,element:el?(el.id||el.className?.baseVal||String(el.className)||el.tagName):null});
        }
        return {width:innerWidth,height:innerHeight,bodyClass:document.body.className,
          overflow:document.documentElement.scrollWidth>innerWidth+2,nodes,buttons,hits,
          canvasLogical:[ACEILCanvas.width(canvas),ACEILCanvas.height(canvas)],view:{scale:viewScale,x:viewOffsetX,y:viewOffsetY}};
      });
      const empty=await collect();
      await page.screenshot({path:path.join(screenshots,'workspace-empty-'+width+'x'+height+'.png')});
      // Fill only synthetic geometry via existing editor globals. Preserve the
      // exact production renderer, layout, and the existing measurement engine.
      await page.evaluate(()=>{
        pts=[{x:100,y:100},{x:550,y:100},{x:650,y:300},{x:650,y:600},{x:100,y:600}];
        lengths=[450,Math.hypot(100,200),300,550,500];
        realPts=[];closed=true;circleMode=false;
        rebuild();if(typeof updateCornerCount==='function')updateCornerCount();draw();
      });
      await page.waitForTimeout(250);
      const populated=await collect();
      await page.screenshot({path:path.join(screenshots,'workspace-room-'+width+'x'+height+'.png')});
      console.log('DESKTOP_WORKSPACE_AUDIT '+JSON.stringify({width,height,empty,populated,errors,missing}));
      if(width>=1024){
        const n=populated.nodes,c=n.canvas,h=n.host;
        const chrome=await page.evaluate(()=>{
          const save=document.querySelector('#rpCockpit .rpc-tools .rpc-save'),projects=document.querySelector('#rpCockpit .rpc-tools button[onclick="openProjectsModal()"]'),lang=document.getElementById('rmAppLangBtn');
          const rect=e=>e&&e.getBoundingClientRect().toJSON();
          const font=e=>parseFloat(getComputedStyle(e).fontSize);
          return {save:rect(save),projects:rect(projects),lang:rect(lang),metric:rect(document.querySelector('.rpc-metrics')),header:rect(document.querySelector('.rpc-card')),toolFont:font(document.querySelector('#A·CEILToolPanel .tile-btn-label')),metricFont:font(document.querySelector('#rpcArea')),hintHidden:document.getElementById('aceilPcEmptyHint').hidden};
        });
        assert(chrome.save&&chrome.projects,'normalized live header buttons exist');
        assert(chrome.save.width<=201&&chrome.projects.width<=201,'no stretched header action buttons');
        assert(chrome.save.right<=chrome.projects.left+1,'header actions separated');
        assert(chrome.projects.right<=chrome.header.right+1,'header actions fit');
        assert(chrome.metric.right<=chrome.save.left+1,'metrics do not overlap actions');
        assert(chrome.toolFont>=14&&chrome.metricFont>=14,'readable desktop labels');
        if(width>=2000)assert(chrome.toolFont>=18&&chrome.metricFont>=18,'readable ultrawide labels');
        assert.equal(chrome.hintHidden,true,'drawing hint disappears once a room is present');
        console.log('DESKTOP_CHROME_QA '+JSON.stringify({width,chrome}));
        await page.evaluate(()=>{_showAddRoomBtn();});
        const lanes=await page.evaluate(()=>{
          const ids=['addRoomBtn','aceilDesktopCanvasZoom','aceilPcPanelControls','cv'];
          const r=id=>document.getElementById(id).getBoundingClientRect();
          const hit=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
          return {roomCameraOverlap:hit(r(ids[0]),r(ids[1])),roomCanvasOverlap:hit(r(ids[0]),r(ids[3])),cameraPanelOverlap:hit(r(ids[1]),r(ids[2])),roomClickable:document.elementFromPoint(r(ids[0]).left+10,r(ids[0]).top+10)?.closest('#addRoomBtn')!==null};
        });
        assert.deepEqual(lanes,{roomCameraOverlap:false,roomCanvasOverlap:false,cameraPanelOverlap:false,roomClickable:true});
        console.log('DESKTOP_COMMAND_LANES_QA '+JSON.stringify({width,lanes}));
        const approved=await page.evaluate(()=>{
          const header=document.querySelector('#rpCockpit .rpc-card'),rail=document.getElementById('A·CEILToolPanel');
          return {header:getComputedStyle(header).backgroundColor,rail:getComputedStyle(rail).backgroundColor,viewControls:document.querySelectorAll('#aceilPcViewControls input').length,lightTool:!!document.getElementById('aceilPcLightTool')};
        });
        assert.equal(approved.header,'rgb(255, 255, 255)');
        assert.equal(approved.rail,'rgb(255, 255, 255)');
        assert.equal(approved.viewControls,4);
        assert.equal(approved.lightTool,true);
        const geometryBeforeView=await page.evaluate(()=>JSON.stringify({pts,lengths,realPts}));
        for(const key of ['grid','dimensions','angles']){
          const control=page.locator('#aceilPcViewControls [data-view="'+key+'"]');
          await control.uncheck();
          assert.equal(await page.evaluate(k=>aceilPcViewEnabled(k),key),false);
          assert.equal(await page.evaluate(k=>{const old=_reportMode;try{_reportMode=true;return aceilPcViewEnabled(k)}finally{_reportMode=old}},key),true,'view options never affect reports');
          await control.check();
        }
        assert.equal(await page.evaluate(()=>JSON.stringify({pts,lengths,realPts})),geometryBeforeView);
        const readability=await page.evaluate(()=>{
          const clear=document.querySelector('#A·CEILToolPanel>.tile-red'),label=clear.querySelector('.tile-btn-label'),film=document.getElementById('aceilColorPickerBtn');
          return {clearBg:getComputedStyle(clear).backgroundColor,clearText:getComputedStyle(label).color,filmWidth:film.getBoundingClientRect().width,filmHeight:film.getBoundingClientRect().height,snap:document.querySelector('#aceilPcViewControls [data-view="snap"]').checked};
        });
        assert.equal(readability.clearBg,'rgb(255, 247, 247)');
        assert.equal(readability.clearText,'rgb(185, 28, 28)');
        assert(readability.filmWidth>=172&&readability.filmHeight>=48,'readable film control');
        assert.equal(readability.snap,true);
        assert.equal(await page.locator('#adsbCatalogSummary button').count(),2,'full catalog and cloud reload links present');
        assert.equal(await page.locator('#aceilPcLightTool').isVisible(),true,'approved lighting card visible');
        const icons=await page.locator('#A·CEILToolPanel .pc-outline-icon').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().width));
        assert.equal(icons.length,7);
        assert(icons.every(w=>w>=27),'large desktop outline icons');
        assert.equal(await page.locator('#adsbRoomPanel .adsb-room-grid .pc-outline-icon').count(),4);
        assert.equal(await page.locator('#rpcCornersBreakdown').evaluate(e=>getComputedStyle(e).display!=='none'),true,'internal/external corners displayed');
        console.log('DESKTOP_APPROVED_STYLE_QA '+JSON.stringify({width,approved,readability}));
        assert.equal(populated.overflow,false,'desktop page fits viewport '+width);
        assert(n.tools.x+n.tools.w<=h.x+2,'tool rail separate from canvas');
        assert(h.x+h.w<=n.sidebar.x+2,'inspector separate from canvas');
        assert(n.sidebar.w<=501,'adaptive inspector, no oversized desktop panel');
        assert(c.x>=h.x-1&&c.y>=h.y-1&&c.x+c.w<=h.x+h.w+1&&c.y+c.h<=h.y+h.h+1,'fitted canvas inside board');
        assert(c.w>=h.w-5&&c.h>=h.h-102,'full rectangular drawing surface '+width);
        assert(Math.abs(c.w/c.h-populated.canvasLogical[0]/populated.canvasLogical[1])<.005,'uniform XY scale, no stretching');
        assert(populated.hits.filter(x=>x.hit).length>=7,'wide drawing surface accepts actual canvas input');
        assert.equal(await page.evaluate(()=>!!window.ACEILExternalWallDimensions),true);
        if(width>=1920)assert(c.w>c.h*1.25,'ultrawide workspace no longer a square');
        assert(n.workspace.y+n.workspace.h<=height+1,'workspace fits viewport height');
        for(const btn of populated.buttons)assert(btn.y>=0&&btn.y+btn.h<=height+1,'visible control '+btn.name+' at '+width);
        const camera=await page.evaluate(()=>{
          const r=cv.getBoundingClientRect(),x=r.left+r.width*.55,y=r.top+r.height*.45;
          const before=JSON.stringify({pts,lengths,realPts});
          const target=getCanvasPoint(x,y);
          cv.dispatchEvent(new WheelEvent('wheel',{clientX:x,clientY:y,deltaY:-100,bubbles:true,cancelable:true}));
          const zoomed=viewScale,actual=getCanvasPoint(x,y),anchorError=Math.hypot(actual.x-target.x,actual.y-target.y);
          const offset={x:viewOffsetX,y:viewOffsetY};
          cv.dispatchEvent(new MouseEvent('mousedown',{clientX:x,clientY:y,button:1,buttons:4,bubbles:true,cancelable:true}));
          window.dispatchEvent(new MouseEvent('mousemove',{clientX:x+40,clientY:y+25,buttons:4,bubbles:true,cancelable:true}));
          window.dispatchEvent(new MouseEvent('mouseup',{button:1,buttons:0,bubbles:true,cancelable:true}));
          const pan={x:viewOffsetX-offset.x,y:viewOffsetY-offset.y};
          document.querySelector('#aceilDesktopCanvasZoom [data-fit]').click();
          return {zoomed,anchorError,pan,reset:[viewScale,viewOffsetX,viewOffsetY],unchanged:before===JSON.stringify({pts,lengths,realPts})};
        });
        assert(camera.zoomed>0&&camera.anchorError<2,'wheel zoom anchored to cursor '+JSON.stringify(camera));
        assert(camera.pan.x>0&&camera.pan.y>0,'middle button pan '+JSON.stringify(camera));
        assert.deepEqual(camera.reset,[1,0,0]);
        assert.equal(camera.unchanged,true,'camera must not change room geometry');
        console.log('DESKTOP_CAMERA_QA '+JSON.stringify({width,height,camera}));
        if(width===3440){
          const original=await page.evaluate(()=>({pts:JSON.stringify(pts),lengths:JSON.stringify(lengths),w:ACEILCanvas.width(cv),h:ACEILCanvas.height(cv)}));
          const point=await page.evaluate(()=>{
            const r=cv.getBoundingClientRect(),x=r.left+r.width*.85,y=r.top+r.height*.50;
            return {x,y,logical:getCanvasPoint(x,y)};
          });
          assert(point.logical.x>750,'right side extends beyond the legacy square');
          assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)===cv,point),true,'right side is live canvas');
          assert.equal(await page.evaluate(()=>JSON.stringify(pts)),original.pts);
          assert.equal(await page.evaluate(()=>JSON.stringify(lengths)),original.lengths);
        }
        // Use actual controls and the shared measurement commit, not a mocked solver.
        if(width===1024||width===1440||width===3440){
          await page.locator('#A·CEILToolPanel button[onclick="openSideInputModal()"]').click();
          const input=page.locator('#adsbDimsFields input').first();
          await input.waitFor({state:'visible'});
          assert.equal(await page.locator('#adsbDimsFields input').count(),5);
          const original=await page.evaluate(()=>lengths.slice());
          await input.fill('451.5');
          await input.press('Enter');
          assert.equal(await page.evaluate(()=>document.activeElement.dataset.side),'1');
          assert.deepEqual(await page.evaluate(()=>lengths.slice()),original,'draft has no measurement side effects');
          await page.locator('#adsbDimsCancel').click();
          assert.equal(await input.inputValue(),String(original[0]));
          await input.fill('invalid');
          await page.locator('#adsbDimsApply').click();
          assert.deepEqual(await page.evaluate(()=>lengths.slice()),original,'invalid draft rejected');
          await input.fill('451,5');
          await page.locator('#adsbDimsApply').click();
          assert.equal(await page.evaluate(()=>lengths[0]),451.5,'real dimension commit');
          assert.equal(await page.locator('#adsbDimsApply').isDisabled(),true);
          await input.fill('999');
          await page.evaluate(()=>{pts=pts.map(p=>({...p}));lengths=lengths.slice();lengths[0]=450;draw()});
          await page.waitForTimeout(150);
          assert.equal(await input.inputValue(),'450','stale draft cleared on room change');
          assert.equal(await page.locator('#adsbDimsApply').isDisabled(),true);
          await page.evaluate(()=>document.activeElement.blur());
          await page.keyboard.press('e');
          assert.equal(await page.locator('#adsbEstimatePanel').isVisible(),true);
          await page.keyboard.press('d');
          assert.equal(await page.locator('#adsbRoomPanel').isVisible(),true);
          await page.evaluate(()=>document.activeElement.blur());
          await page.evaluate(()=>{
            const r=cv.getBoundingClientRect(),a=pts[0],b=pts[1];
            cv.dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true,cancelable:true,
              clientX:r.left+((a.x+b.x)/2*viewScale+viewOffsetX)*r.width/ACEILCanvas.width(cv),
              clientY:r.top+((a.y+b.y)/2*viewScale+viewOffsetY)*r.height/ACEILCanvas.height(cv)}));
          });
          assert.equal(await page.locator('#rmWallTapMenuV84').isVisible(),true,'right click wall opens existing menu');
          await page.evaluate(()=>window.rmWallTapCloseV84());
          await page.screenshot({path:path.join(screenshots,'desktop-inspector-'+width+'x'+height+'.png')});
          console.log('DESKTOP_INSPECTOR_QA '+JSON.stringify({width,inlineEdit:true,cancel:true,invalidRejected:true,staleDraftRejected:true,shortcuts:true,contextMenu:true}));
          await page.evaluate(()=>resetZoom());
          await page.waitForTimeout(80);
          const initialGeometry=await page.evaluate(()=>JSON.stringify({pts,lengths,realPts,lightMarks}));
          const position=await page.evaluate(()=>{
            const r=cv.getBoundingClientRect(),a=pts[0],b=pts[1];
            return {x:r.left+((a.x+b.x)/2*viewScale+viewOffsetX)*r.width/ACEILCanvas.width(cv),
              y:r.top+((a.y+b.y)/2*viewScale+viewOffsetY)*r.height/ACEILCanvas.height(cv)};
          });
          await page.mouse.move(position.x,position.y);
          await page.waitForFunction(()=>!!document.querySelector('#aceilPcSelectionOverlay line'));
          await page.mouse.click(position.x,position.y);
          await page.locator('#rmWallTapMenuV84').waitFor({state:'visible'});
          assert.match(await page.locator('#rmWallTapTitleV84').textContent(),/Стіна AB/);
          await page.evaluate(()=>window.rmWallTapCloseV84());
          await page.waitForFunction(()=>document.querySelector('#adsbSelectionInfo').textContent.includes('Стіна'));
          assert.equal(await page.evaluate(()=>JSON.stringify({pts,lengths,realPts,lightMarks})),initialGeometry,'selection never mutates measurements');
          await page.locator('#adsbSelectionEdit').click();
          assert.equal(await page.evaluate(()=>document.activeElement.dataset.side),'0');
          await page.locator('#adsbSelectionClear').click();
          await page.waitForFunction(()=>document.querySelector('#adsbSelectionClear').hidden);
          const originalInspector=await page.locator('.panel-column').evaluate(e=>e.clientWidth);
          await page.locator('#aceilPcInspectorGrip').focus();
          await page.keyboard.press('ArrowLeft');
          await page.waitForFunction(w=>document.querySelector('.panel-column').clientWidth>w,originalInspector);
          await page.keyboard.press('ArrowRight');
          const originalWidth=await page.locator('.canvas-container').evaluate(e=>e.clientWidth);
          await page.locator('#aceilPcPanelControls [data-panel="tools"]').click();
          assert.equal(await page.locator('#A·CEILToolPanel').isVisible(),false);
          await page.locator('#aceilPcPanelControls [data-panel="side"]').click();
          assert.equal(await page.locator('.panel-column').isVisible(),false);
          await page.waitForFunction(w=>document.querySelector('.canvas-container').clientWidth>w,originalWidth);
          await page.locator('#aceilPcPanelControls [data-panel="tools"]').click();
          await page.locator('#aceilPcPanelControls [data-panel="side"]').click();
          assert.equal(await page.locator('#A·CEILToolPanel').isVisible(),true);
          assert.equal(await page.locator('.panel-column').isVisible(),true);
          // Test navigator delegation to the existing room tab controls using
          // a synthetic pair of tabs. Real room persistence remains covered by
          // the existing multiroom critical suite.
          await page.evaluate(()=>{
            const tabs=document.createElement('div');tabs.id='roomTabsRow';
            ['Кухня','Вітальня'].forEach((name,i)=>{
              const btn=document.createElement('button');btn.textContent=name;
              btn.onclick=()=>{window.__qaRoomSwitch=i};tabs.appendChild(btn);
            });
            cv.parentElement.appendChild(tabs);
          });
          await page.waitForFunction(()=>document.querySelectorAll('#adsbRoomNavigation option').length===2);
          await page.locator('#adsbRoomNavigation select').selectOption('1');
          assert.equal(await page.evaluate(()=>window.__qaRoomSwitch),1);
          await page.evaluate(()=>{document.getElementById('roomTabsRow').remove();draw()});
          await page.screenshot({path:path.join(screenshots,'desktop-cad-'+width+'x'+height+'.png')});
          console.log('DESKTOP_CAD_QA '+JSON.stringify({width,hover:true,selection:true,geometryUnchanged:true,panels:true,roomDelegation:true}));
          // Complex contours: every dimension must remain accessible and
          // the footer must be in normal flow, not over the last input.
          await page.evaluate(()=>{
            pts=Array.from({length:30},(_,i)=>({x:375+250*Math.cos(i*Math.PI/15),y:375+250*Math.sin(i*Math.PI/15)}));
            lengths=Array(30).fill(0);realPts=[];closed=true;circleMode=false;draw();
          });
          await page.waitForFunction(()=>document.querySelectorAll('#adsbDimsFields input').length===30);
          await page.locator('#adsbDimsFields input').last().scrollIntoViewIfNeeded();
          const footer=await page.evaluate(()=>{
            const field=document.querySelector('#adsbDimsFields input:last-of-type');
            const last=[...document.querySelectorAll('#adsbDimsFields input')].pop();
            const r=last.getBoundingClientRect(),actions=document.querySelector('#adsbDimensions .adsb-dim-actions').getBoundingClientRect();
            return {separated:r.bottom<=actions.top+1,position:getComputedStyle(document.querySelector('#adsbDimensions .adsb-dim-actions')).position};
          });
          assert.equal(footer.separated,true,'last dimension not covered by footer');
          assert.equal(footer.position,'static');
          if(width===3440){const cols=await page.locator('#adsbDimsFields').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length);assert.equal(cols,2,'wide inspector has two dimension columns');}
          console.log('DESKTOP_LONG_DIMENSIONS_QA '+JSON.stringify({width,footer}));
        }
      }else{
        assert.equal(populated.nodes.zoom,null,'desktop camera not installed on mobile');
        assert.equal(await page.locator('#adsbDimensions').count(),0,'no desktop inspector form on mobile');
        assert.equal(await page.locator('#aceilPcSelectionOverlay').count(),0,'no desktop selection layer on mobile');
        assert.equal(await page.locator('#aceilPcViewControls').count(),0,'approved desktop view controls absent on mobile');
        assert.equal(populated.nodes.sidebar.w,0,'desktop inspector remains hidden on mobile');
        const wide=await page.evaluate(()=>{
          pts=[{x:100,y:100},{x:1800,y:100},{x:1800,y:550},{x:100,y:550}];
          lengths=[1700,450,1700,450];closed=true;circleMode=false;viewScale=1;viewOffsetX=0;viewOffsetY=0;
          draw();return JSON.stringify({pts,lengths});
        });
        await page.waitForTimeout(150);
        assert.equal(await page.evaluate(()=>JSON.stringify({pts,lengths})),wide);
        assert.equal(await page.evaluate(()=>pts.every(p=>p.x*viewScale+viewOffsetX>=0&&p.x*viewScale+viewOffsetX<=ACEILCanvas.width(cv)&&p.y*viewScale+viewOffsetY>=0&&p.y*viewScale+viewOffsetY<=ACEILCanvas.height(cv))),true,'wide saved contour fits mobile without rewriting points');
      }
      assert.equal(errors.length,0,'workspace errors: '+errors.join(' | '));
      await page.close();
    }
    // End-to-end catalogue recovery: a fresh authenticated mock returns the
    // same group sizes as the reported owner catalogue, while the room/cache
    // has only profiles, insert and selected film. Exercise the actual modal.
    for(const width of [390,1440,3440]){
      const {page,errors}=await open(browser,width,1,undefined,undefined,{viewport:{width,height:width===390?844:width===3440?1440:900},hasTouch:width===390,isMobile:width===390});
      await reveal(page);
      const data=await page.evaluate(async()=>{
        const groups=['Профілі','Вставка','Кути','Карнизи','Освітлення','LED освітлення','Елементи складності'].map((name,i)=>({id:'qa-g'+i,name,collapsed:true}));
        const sizes=[9,3,10,11,10,4,11],ordinary=groups.flatMap((g,i)=>Array.from({length:sizes[i]},(_,j)=>({id:g.id+'-'+j,groupId:g.id,name:g.name+' '+(j+1),unit:'шт',price:100+j,qty:0})));
        const cloudGroups=groups.concat(['M303','S303','L303'].map(code=>({id:'qa-film-'+code,name:'Плівка Premium · '+code,filmCode:code,filmSeriesId:'premium'})));
        const film=cloudGroups.slice(7).flatMap(g=>[3.6,5.1,5.8].map(w=>({id:g.id+'-'+w,groupId:g.id,name:g.filmCode+' '+w+'м',filmWidth:w,filmWidthDefinition:true,colorCode:g.filmCode,seriesId:'premium',unit:'м²',qty:0,price:400})));
        const row={user_id:'qa-owner',items:ordinary.concat(film),groups:cloudGroups,wall_presets:[],light_types:[]};
        elemItems=structuredClone(ordinary.filter(it=>it.groupId==='qa-g0'||it.groupId==='qa-g1'));elemItems[0].qty=20;elemItems[0].manualQtyOverride=true;
        elemGroups=structuredClone(groups.slice(0,2));window.__A·CEILNomenCatalogV339={items:structuredClone(elemItems),groups:structuredClone(elemGroups)};
        A_CEILColorPicker.select('L303','premium');
        const before=elemItems.find(it=>it.id==='qa-g0-0').qty;
        const user={id:'qa-owner',email:'qa-owner@example.test'};
        let reads=0;
        // Keep the real access subscription path active with an isolated
        // synthetic channel. The previous mock lacked this SDK method.
        const channel={on(){return channel},subscribe(){return channel}};
        const fake={channel:()=>channel,removeChannel:async()=>{},auth:{getSession:async()=>({data:{session:null},error:null})},rpc:async(name)=>({data:name==='aceil_demo_session'?{mode:'full'}:{is_active:true,app_role:'owner',nomenclature_access:true,projects_access:true},error:null}),from(table){const q={select(){return q},eq(){return q},maybeSingle:async()=>{if(table==='nomenclature'){reads++;return {data:structuredClone(row),error:null}}if(table==='profiles')return {data:{id:user.id,app_role:'owner',is_active:true,approval_status:'approved'},error:null};return {data:null,error:null}},upsert:async()=>({error:null}),then(resolve){return Promise.resolve({data:[],error:null}).then(resolve)}};return q}};
        _sb=fake;_sbUser=user;window._sb=fake;window._sbUser=user;
        if(!await A_CEIL_checkActive(user))throw Error('synthetic approved account could not validate');
        localStorage.setItem('A_CEIL_nomenclature_offline_v1',JSON.stringify({userId:user.id,items:structuredClone(elemItems),groups:structuredClone(elemGroups),lightTypes:[]}));
        window.__A_CEIL_OFFLINE_ACTIVE=true;document.getElementById('cloudStatus').textContent='⚠ офлайн · локальні дані';
        await openElementsModal();
        const labels=[...document.querySelectorAll('#elemList .nom-group-label')].map(e=>e.textContent.trim());
        const status=document.getElementById('aceilNomCloudStatusText')?.textContent;
        return {labels,status,reads,ordinaryCount:elemItems.filter(it=>ordinary.some(o=>o.id===it.id)).length,before,after:elemItems.find(it=>it.id==='qa-g0-0').qty};
      });
      for(const name of ['Профілі','Вставка','Кути','Карнизи','Освітлення','LED освітлення','Елементи складності'])assert(data.labels.includes(name),'missing visible group '+name+' at '+width);
      assert.equal(data.ordinaryCount,58);
      assert.match(data.status,/Хмара: 67 поз\. \/ 10 груп/);
      assert.equal(await page.locator('#aceilNomCloudStatus:visible').count(),0,'technical cloud diagnostics must not occupy the catalogue');
      assert.equal(await page.locator('#elementsModal button').filter({hasText:'Оновити з хмари'}).count(),0);
      assert(data.reads>=1,'modal performed actual catalogue request');
      assert.equal(data.after,data.before,'room quantity preserved');
      assert.equal(errors.length,0,'catalog modal errors: '+errors.join(' | '));
      // Simulate the reported symptom: data and calculation are correct,
      // but the old DOM only contains film/profile/insert.
      const sync=await page.evaluate(()=>{
        const list=document.getElementById('elemList');
        const light=elemItems.find(i=>i.id==='qa-g4-0'),vent=elemItems.find(i=>i.id==='qa-g6-0');
        light.name='Світильник QA';vent.name='Витяжка QA';light.qty=2;vent.qty=1;light.manualQtyOverride=vent.manualQtyOverride=true;
        elemGroups.forEach(g=>{g.collapsed=false});
        [...list.querySelectorAll('.grp-card')].slice(3).forEach(e=>e.remove());
        updateElemBadge();recalcElemTotal();
        const expected=elemItems.filter(i=>i.qty>0).reduce((t,i)=>t+i.qty*i.price,0);
        return {groups:[...list.querySelectorAll('.nom-group-label')].map(e=>e.textContent),light:document.getElementById('emrow_'+light.id)?.querySelector('.em-qty-input')?.value,vent:document.getElementById('emrow_'+vent.id)?.querySelector('.em-qty-input')?.value,badge:document.getElementById('elemBadge').textContent,active:elemItems.filter(i=>i.qty>0).length,expected,total:document.getElementById('elemTotalValue').textContent,columns:getComputedStyle(list).columnCount};
      });
      assert.equal(sync.light,'2');assert.equal(sync.vent,'1');assert.equal(Number(sync.badge),sync.active);
      assert.equal(Number(sync.total.replace(/[^0-9.]/g,'')),sync.expected);
      assert.equal(sync.columns,'auto','no CSS multicolumn fragmentation');
      // A concurrent cloud refresh must not collapse the user's open groups,
      // replace the list with a smaller viewport, or reset their gesture.
      const refreshed=await page.evaluate(async()=>{
        const openedBefore=elemGroups.filter(g=>!g.collapsed&&g.id.startsWith('qa-g')).length;
        const ok=await ACEILRefreshCatalogNow();
        const openedAfter=elemGroups.filter(g=>!g.collapsed&&g.id.startsWith('qa-g')).length;
        return {ok,openedBefore,openedAfter};
      });
      assert.equal(refreshed.ok,true);
      assert.equal(refreshed.openedBefore,7);
      assert.equal(refreshed.openedAfter,7,'background refresh preserves expanded categories');
      const stability=await page.evaluate(()=>{
        const list=document.getElementById('elemList');
        ACEILRenderLiveNomenclature();
        const first=list.firstElementChild,last=list.querySelector('.grp-card:last-child');
        ACEILRenderLiveNomenclature();ACEILRenderLiveNomenclature();
        const stable=first===list.firstElementChild&&last===list.querySelector('.grp-card:last-child');
        list.scrollTop=list.scrollHeight;
        const rect=list.getBoundingClientRect(),row=last.getBoundingClientRect();
        return {stable,scroll:list.scrollTop,scrollHeight:list.scrollHeight,clientHeight:list.clientHeight,bottomReachable:row.bottom<=rect.bottom+1&&row.bottom>=rect.top};
      });
      assert.equal(stability.stable,true,'identical live renders retain DOM nodes');
      assert.equal(stability.bottomReachable,true,'last group is reachable by scrolling');
      console.log('CATALOG_LIST_STABILITY '+JSON.stringify({width,...stability}));
      // Test real pointer wheel / touch scrolling, not just assigning scrollTop.
      const scrollBox=await page.evaluate(()=>{
        const list=document.getElementById('elemList');list.scrollTop=0;
        const r=list.getBoundingClientRect(),cards=[...list.querySelectorAll(':scope > .grp-card')];
        const x=Math.floor(r.left+r.width*.5),y=Math.floor(r.top+r.height*.7),hit=document.elementFromPoint(x,y);
        return {x,y,height:r.height,scrollHeight:list.scrollHeight,clientHeight:list.clientHeight,horizontal:list.scrollWidth-list.clientWidth,ordered:cards.every((c,i)=>!i||c.getBoundingClientRect().top>=cards[i-1].getBoundingClientRect().bottom-1),hit:hit?.id||hit?.className||hit?.tagName,hitInList:!!hit&&list.contains(hit)};
      });
      assert(scrollBox.scrollHeight>scrollBox.clientHeight+200,'fully expanded list has genuine vertical overflow: '+JSON.stringify(scrollBox));
      assert(scrollBox.horizontal<=2,'no hidden horizontal columns');
      assert(scrollBox.ordered,'groups remain in vertical document order');
      assert(scrollBox.hitInList,'scroll area must receive the pointer: '+JSON.stringify(scrollBox));
      console.log('CATALOG_SCROLL_HIT '+JSON.stringify({width,...scrollBox}));
      if(width===390){
        const session=await page.context().newCDPSession(page);
        const {x,y}=scrollBox,travel=Math.min(360,Math.floor(scrollBox.height*.6));
        await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
        for(let i=1;i<=12;i++){
          await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-Math.round(travel*i/12)}]});
          await page.waitForTimeout(22);
        }
        await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await session.detach();
      }else{
        await page.mouse.move(scrollBox.x,scrollBox.y);await page.mouse.wheel(0,650);
      }
      await page.waitForFunction(()=>document.getElementById('elemList').scrollTop>80,null,{timeout:4000});
      const gestureScroll=await page.locator('#elemList').evaluate(el=>el.scrollTop);
      await page.waitForTimeout(250);
      assert(await page.locator('#elemList').evaluate(el=>el.scrollTop>80),'gesture position persists after background refresh');
      console.log('CATALOG_NATIVE_SCROLL_QA '+JSON.stringify({width,gestureScroll,...scrollBox}));
      // All categories are directly available by scrolling, without a filter.
      assert.equal(await page.locator('#aceilNomGroupSelect').count(),0);
      assert.equal(await page.locator('#elemList > .grp-card:visible').count(),8);
      const group=page.locator('#elemList > .grp-card').filter({has:page.locator('.nom-group-label',{hasText:'Карнизи'})});
      const toggle=group.locator('.grp-toggle');
      await toggle.scrollIntoViewIfNeeded();await toggle.click();
      assert.equal(await group.locator('.em-row').count(),0,'ordinary group collapses');
      await toggle.click();
      assert.equal(await group.locator('.em-row').count(),11,'ordinary group expands without a selector');
      if(width===390){
        const field=group.locator('.em-qty-input').first();
        assert(Number.parseFloat(await field.evaluate(e=>getComputedStyle(e).fontSize))>=16,'mobile focus must not autozoom small input');
        assert(Number.parseFloat(await group.locator('.em-price-input').first().evaluate(e=>getComputedStyle(e).fontSize))>=16,'mobile price input avoids autozoom');
        assert.equal(await field.evaluate(e=>getComputedStyle(e).fontWeight),'600','lighter numeric text without iOS focus zoom');
        assert.equal(await group.locator('.em-price-input').first().evaluate(e=>getComputedStyle(e).fontWeight),'600');
        await field.fill('2');await field.blur();
        assert.equal(await field.inputValue(),'2');
      }
      // Use the actual Clear button with positive quantities and wait for the deferred writers.
      const beforeClear=await page.evaluate(()=>({
        count:elemItems.length,positive:elemItems.filter(i=>Number(i.qty)>0).length,
        prices:JSON.stringify(elemItems.map(i=>[i.id,i.price])),groups:elemGroups.length
      }));
      assert(beforeClear.positive>0,'clear regression requires a nonempty estimate');
      await page.locator('#elementsModal button[onclick="clearElemQuantities()"]').click();
      await page.waitForTimeout(450);
      const cleared=await page.evaluate(()=>({
        count:elemItems.length,positive:elemItems.filter(i=>Number(i.qty)>0).length,
        automatic:elemItems.filter(i=>i.autoFilled===true).length,
        prices:JSON.stringify(elemItems.map(i=>[i.id,i.price])),groups:elemGroups.length,
        total:Number(document.getElementById('elemTotalValue').textContent.replace(/[^0-9.]/g,'')),
        visibleNonZero:[...document.querySelectorAll('#elemList .em-qty-input')].filter(i=>Number(i.value.replace(',','.'))>0).length
      }));
      assert.equal(cleared.count,beforeClear.count);assert.equal(cleared.groups,beforeClear.groups);
      assert.equal(cleared.prices,beforeClear.prices);assert.equal(cleared.positive,0);
      assert.equal(cleared.automatic,0);assert.equal(cleared.total,0);assert.equal(cleared.visibleNonZero,0);
      console.log('CATALOG_CLEAR_QA '+JSON.stringify({width,...cleared}));
      if(width===390){
        const dims=await page.evaluate(()=>{
          const previous=linearElements,previousWindow=window.linearElements,scale=viewScale,ox=viewOffsetX,oy=viewOffsetY;
          const mode=_reportMode,reportFlag=window.__A·CEILReportRendering;
          const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
          const captured=[];ctx.fillText=function(text){captured.push(String(text));};
          try{
            linearElements=window.linearElements=['magneticTrack','surfaceTrack','recessedTrack','lightLine'].map((elementType,i)=>({
              id:'qa-track-'+i,elementType,shape:'free',lightShapeMode:'free',segments:[200,125],segmentAngles:[90,0],
              center:{x:100,y:100},centerCanvasPx:{x:200+i*10,y:200},rotation:0,profileWidth:30
            }));
            viewOffsetX=0;viewOffsetY=0;
            viewScale=1;_reportMode=false;window.__A·CEILReportRendering=false;
            window._drawLinearElements(ctx);const editor=captured.splice(0);
            viewScale=4.395;_reportMode=true;window.__A·CEILReportRendering=true;
            window._drawLinearElements(ctx);const report=captured.splice(0);
            return {editor,report};
          }finally{
            linearElements=previous;window.linearElements=previousWindow;viewScale=scale;viewOffsetX=ox;viewOffsetY=oy;_reportMode=mode;window.__A·CEILReportRendering=reportFlag;
          }
        });
        assert.deepEqual(dims.editor,['200 см','125 см','200 см','125 см','200 см','125 см','200 см','125 см']);
        assert.deepEqual(dims.report,dims.editor,'report labels must not multiply physical track length by viewport scale');
        console.log('REPORT_LINEAR_DIMENSIONS_QA '+JSON.stringify(dims));
      }
      console.log('CATALOG_GROUP_SCROLL_QA '+JSON.stringify({width,groups:8,expandedCorniceRows:11}));
      console.log('CATALOG_MODAL_RECOVERY_QA '+JSON.stringify({width,...data,live:sync}));
      await page.close();
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
