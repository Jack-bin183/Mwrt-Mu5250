// SPDX-License-Identifier: GPL-3.0-or-later
// No router access. Exercise the actual LuCI menu/load/render/poll/modal entrypoints with synthetic data.
'use strict';
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync(process.argv[2], 'utf8');
const hkLTE = [1,2,3,4,5,7,8,18,19,20,26,28,29,32,34,38,39,40,41,42,43,48,66,71];
const hkNR = [1,2,3,5,7,8,18,20,26,28,29,38,40,41,48,66,71,75,77,78,79];
const start = 1800000000;
function snapshot(at, lte = hkLTE, sa = hkNR, nsa = hkNR) {
	const cap = { lte: [...hkLTE,30], nr:[...hkNR,30] };
	return { cached:false, ttl:30, data:{ sampled_at:at, dms_reported:cap, lte_legacy:{nas:false,dms:false},
		nas_preferences:{ lte:[...lte], nr_sa:[...sa], nr_nsa:[...nsa] },
		reported_not_in_preferences:{lte:cap.lte.filter(v=>!lte.includes(v)),
			nr:cap.nr.filter(v=>!sa.includes(v) && !nsa.includes(v))},
		mode_preference:['lte','5gnr'], disabled_modes:[], rf_observed:{lte:[3], nr:[78]} } };
}
function E(tag, attrs={}, children=[]) {
	if (typeof attrs==='string') { children=[attrs];attrs={}; }
	const elem={tag, attrs, children:[...children], style:{}, isConnected:true,
		get textContent(){return this.children.map(v=>v?.textContent ?? String(v)).join(' ');},
		set textContent(value){this.children=[value];},
		setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k];},
		addEventListener(type,fn){this.attrs[type]=fn;},
		appendChild(child){this.children.push(child);},
		get options(){return this.children;},
		querySelector(selector){return find(this,n=>has(n,selector.slice(1)));},
		click(){return this.attrs.click?.call(this);}
	};
	elem.classList={toggle(key,on){
		const c=new Set((elem.attrs.class||'').split(' '));
		if (on)c.add(key);else c.delete(key);
		elem.attrs.class=[...c].join(' ');
	}};
	return elem;
}
const has=(n,cl)=>(n.attrs.class || '').split(' ').includes(cl);
const walk=n=>!n?.tag?[]:[n,...n.children.flatMap(walk)];
const find=(n,p)=>walk(n).find(p);
const button=(n,s)=>find(n,x=>x.tag==='button'&&x.textContent===s);
function harness() {
	const h={now:start,allowed:true,writable:true,requests:[],pending:[],writes:[],polls:[],notices:[],
		status:snapshot(start), answer:{code:0,stdout:'{"ok":true}'},
		state:{ok:true,ts:start,airplane_mode:false,modem:{cell_lock:{nr_locked:false,lte_locked:false},
			mode_pref:'5g_4g',current_sim:'external',iccid:'12345678901234567890',has_internal_sim:true,
			sim_state:'ready',registered:true, rat:'5G NSA', band:'B3+n78',
			carriers:[{rat:'5gnr',band:'nr5g-78'}, {rat:'lte',band:'eutran-3'}],
			lte_bands:'eutran-30',nr_sa_bands:'nr5g-30',nr_nsa_bands:'anything' }}};
	const fs={read:async p=>{assert.equal(p,'/tmp/u60-state.json');return JSON.stringify(h.state);},
		exec:async (cmd,args)=>{
			assert.equal(cmd,'/usr/bin/u60-ctl');
			if(args[0]==='apn-get')return {code:0,stdout:'{}'};
			assert.equal(args[0],'set-bands');h.writes.push(args);
			if(h.answer instanceof Error)throw h.answer;
			return h.answer;
		}};
	const ui={addNotification:(_,body)=>h.notices.push(body),
		showModal:(title,els)=>{h.modal=E('div',{},[title,...els]);},hideModal:()=>{h.modal=null;}};
	const L={resolveDefault:(promise,fallback)=>promise.catch(()=>fallback),hasViewPermission:()=>h.writable,
		url:(...segments)=>'/cgi-bin/luci/'+segments.join('/')};
	const rpc={declare:spec=>{
		assert.deepEqual(spec,{object:'u60.bands',method:'status',reject:true,expect:{'':{}}});
		return async(...args)=>{
			assert.deepEqual(args,[]);h.requests.push(args);
			if(!h.allowed)throw new Error('access denied');
			if(h.status instanceof Error)throw h.status;
			return structuredClone(h.status);
		};
	}};
	const dom={content:(el,x)=>{el.children=Array.isArray(x)?x:[x];}}, poll={add:(fn,interval)=>h.polls.push({fn,interval})};
	const document={getElementById:id=>find(h.tree,n=>n.attrs.id===id),
		querySelectorAll:sel=>walk(h.tree).filter(n=>has(n,sel.slice(1)))};
	const window={setTimeout:(fn,ms)=>h.pending.push({fn,ms})};
	class Clock extends Date { static now(){return h.now*1000;} }
	h.page=new Function('view','dom','fs','poll','ui','rpc','E','L','document','window','Date',source)(
		{extend:x=>x},dom,fs,poll,ui,rpc,E,L,document,window,Clock);
	h.open=async()=>{
		h.tree=h.page.render(await h.page.load());
		h.panel=document.getElementById('u60-local-bands');
		assert(h.panel);
		h.options=(row)=>walk(h.panel).filter(n=>n.attrs['data-family']===row);
		h.pills=(row)=>h.options(row).filter(n=>n.attrs['data-candidate']==='false');
		h.candidates=(row)=>h.options(row).filter(n=>n.attrs['data-candidate']==='true');
		h.pick=(row,x)=>h.candidates(row).find(n=>n.attrs['data-band']===String(x));
		h.get=(row,x)=>h.pills(row).find(n=>n.attrs['data-band']===String(x));
		h.apply=button(h.panel,'核對並套用');h.reload=button(h.panel,'重新讀取');
		h.change=(k,n)=>h.get(k,n).click();
		h.confirm=()=>button(h.modal,'確認永久縮減')||button(h.modal,'確認永久新增');
		if(h.state.modem.iccid)assert(!h.panel.textContent.includes(h.state.modem.iccid));
	};
	h.advance=(sec=31)=>{h.now+=sec;h.state.ts=h.now;};
	h.newSample=()=>{h.advance();h.status.data.sampled_at=h.now;h.status.cached=false;};
	h.poll=()=>h.polls.find(x=>x.interval===4).fn();
	return h;
}

function catalog(h,family) {
	return walk(h.panel).filter(n=>n.attrs['data-dms-family']===family);
}
function exactCatalog(h,family,values) {
	const shown=catalog(h,family);
	assert.equal(shown.length,values.length);
	assert.deepEqual(shown.map(n=>n.attrs['data-dms-band']).sort(),values.map(String).sort());
	assert(shown.every(n=>n.attrs['aria-disabled']==='true' &&
		!n.attrs.click && !n.attrs.keydown && !n.attrs['data-family'] && !n.attrs['data-band']));
}
function evidence(h,family,value) {
	return catalog(h,family).find(n=>n.attrs['data-dms-band']===String(value))?.attrs['data-dms-state'];
}

let count=0;
async function exercise(){
	const families=['lte','nr'], modes=['lte','nr_sa','nr_nsa'];
	const sorted=(v)=>[...v].sort((a,b)=>a-b);
	const delta=(h)=>families.map(k=>h.candidates(k).map(x=>Number(x.attrs['data-band'])));
	// The UI has exactly one control per NR number, including crossed and DMS-only cases.
	const checkNR=(h,n)=>h.options('nr').find(x=>Number(x.attrs['data-band'])===n);
	for(const side of [0,1]) for(const action of ['add','remove','lte','common','all','undo','protected','other','cancel']){
		const h=harness(), lists=[[1,3,78],[2,3,78]];
		if(side)lists.reverse();
		h.status=snapshot(start,hkLTE,...lists);
		if(action==='protected')h.state.modem.carriers.push({band:'n1'});
		await h.open();
		assert.equal(h.options('nr_sa').length+h.options('nr_nsa').length,0);
		assert.deepEqual(sorted(h.options('nr').map(n=>Number(n.attrs['data-band']))),sorted([...hkNR,30]));
		const mixed=checkNR(h,1);
		assert.equal(mixed.attrs['aria-checked'],'mixed');assert(has(mixed,'is-mixed'));
		assert(mixed.textContent.includes(side?'僅 NSA':'僅 SA'));
		assert.equal(checkNR(h,2).attrs['aria-checked'],'mixed');
		assert.equal(checkNR(h,3).attrs['aria-checked'],'true');
		assert.equal(checkNR(h,30).attrs['aria-checked'],'false');
		assert(!h.modal);assert(h.apply.disabled);
		if(action==='protected'){
			assert.equal(mixed.attrs['aria-disabled'],'true');assert.match(mixed.attrs['aria-label'],/目前載波/);
			mixed.click();assert(h.apply.disabled);count++;continue;
		}
		const wanted=lists.map(a=>[...a]);
		if(action==='lte')h.change('lte',1);
		else if(action==='common')h.change('nr',3);
		else{
			let prevented=0;
			mixed.attrs.keydown({key:' ',preventDefault(){prevented++;}});
			mixed.attrs.keydown({key:' ',repeat:true,preventDefault(){prevented++;}});
			assert.equal(prevented,2);assert.equal(mixed.attrs['aria-checked'],'true');
			if(action==='all'||action==='undo'){
				button(h.panel,action==='all'?'全選本機偏好':'還原這次勾選').click();
				assert.equal(mixed.attrs['aria-checked'],'mixed');assert(h.apply.disabled);count++;continue;
			}
			if(action==='remove'){mixed.click();assert.equal(mixed.attrs['aria-checked'],'false');}
			if(action==='other'){
				checkNR(h,30).click();mixed.click();assert.equal(mixed.attrs['aria-checked'],'mixed');
				assert.equal(checkNR(h,30).attrs['aria-checked'],'true');wanted.forEach(row=>row.push(30));
			}
		}
		if(action==='add')wanted[1-side].push(1);
		if(action==='remove')wanted[side].shift();
		if(action==='common')wanted.forEach(row=>row.splice(row.indexOf(3),1));
		assert.equal(checkNR(h,2).attrs['aria-checked'],'mixed');
		assert.deepEqual(h.writes,[]);h.newSample();await h.apply.click();assert(h.modal);
		if(action==='cancel'){button(h.modal,'取消').click();assert.deepEqual(h.writes,[]);count++;continue;}
		const args=wanted.map((arr,i)=>sorted(arr).join(',')===lists[i].join(',')?'keep':sorted(arr).join(','));
		await h.confirm().click();
		assert.deepEqual(h.writes,[['set-bands',action==='lte'?hkLTE.slice(1).join(','):'keep',...args]]);
		h.newSample();h.status=snapshot(h.now,action==='lte'?hkLTE.slice(1):hkLTE,...wanted);
		await h.pending[0].fn();assert.match(h.panel.textContent,/已核對三欄/);assert.equal(h.writes.length,1);count++;
	}
	for (const side of [0,1]) {
		const h=harness(),lists=[[2],[78]];if(side)lists.reverse();
		h.status=snapshot(start,hkLTE,...lists);await h.open();
		checkNR(h,2).click();checkNR(h,2).click();
		assert.equal(checkNR(h,2).attrs['aria-checked'],'mixed');assert(h.apply.disabled);
		button(h.panel,'中國大陸主力預設').click();
		assert.equal(checkNR(h,2).attrs['aria-checked'],'mixed');
		assert.equal(checkNR(h,78).attrs['aria-checked'],'mixed');
		assert(checkNR(h,78).attrs['aria-disabled']==='true');
		h.newSample();await h.apply.click();await h.confirm().click();
		assert.deepEqual(h.writes[0].slice(2),['keep','keep']);count++;
	}
	for(const changed of ['nr_sa','nr_nsa']){
		const h=harness();await h.open();h.pick('nr',30).click();h.newSample();await h.apply.click();await h.confirm().click();
		h.newSample();h.status.data.nas_preferences[changed].push(30);h.status.data.reported_not_in_preferences.nr=[];
		await h.pending[0].fn();assert.match(h.panel.textContent,/不符.*未確認/);assert.equal(h.writes.length,1);count++;
	}
	{
		const h=harness();h.status=snapshot(start,sorted([...hkLTE,30]),sorted([...hkNR,30]),sorted([...hkNR,30]));
		await h.open();assert.equal(h.options('nr').length,22);assert(h.options('nr').every(n=>n.attrs['aria-checked']==='true'));
		assert.equal(h.options('lte').length,25);assert(h.apply.disabled);assert.equal(h.writes.length,0);count++;
	}
	for(const chosen of [['lte'],['nr'],families]){
		const h=harness();await h.open();
		assert.deepEqual(delta(h),[[30],[30]]);
		for(const key of families){
			const option=h.pick(key,30);
			assert.equal(option.attrs['aria-checked'],'false');
			assert.equal(option.attrs['aria-disabled'],'false');
			if(chosen.includes(key))option.click();
		}
		assert(!h.apply.disabled);h.newSample();await h.apply.click();
		assert.equal(h.writes.length,0);assert(button(h.modal,'確認永久新增'));
		assert.match(h.modal.textContent,/重啟後仍有效.*新增頻段會保留原有偏好/);
		if(chosen.includes('nr'))assert.match(h.modal.textContent,/NR 能力不分 SA／NSA.*5G SA：新增 n30.*5G NSA：新增 n30/);
		const expected=modes.map(k=>chosen.includes(k.split('_')[0])?sorted([...h.status.data.nas_preferences[k],30]).join(','):'keep');
		const confirm=h.confirm();await Promise.all([confirm.click(),confirm.click()]);
		assert.deepEqual(h.writes,[['set-bands',...expected]]);
		assert.match(h.panel.textContent,/已受理，等待回讀/);
		h.newSample();
		for(const k of modes)if(chosen.includes(k.split('_')[0]))h.status.data.nas_preferences[k].push(30);
		for(const k of chosen)h.status.data.reported_not_in_preferences[k]=[];
		await h.pending[0].fn();
		assert.match(h.panel.textContent,/已核對三欄 NAS 偏好/);
		for(const k of families)assert.equal(!!h.get(k,30),chosen.includes(k));
		assert.equal(h.writes.length,1);count++;
	}
	{
		const h=harness();h.status=snapshot(start,hkLTE.slice(1),hkNR.slice(0,-1),hkNR);
		await h.open();assert.deepEqual(delta(h),[[1,30],[30]]);
		assert.equal(h.get('nr',79).attrs['aria-checked'],'mixed');
		h.change('nr',79);h.pick('lte',1).click();
		h.newSample();await h.apply.click();await h.confirm().click();
		assert.deepEqual(h.writes,[['set-bands',hkLTE.join(','),hkNR.join(','),'keep']]);count++;
	}
	for(const key of ['全選本機偏好','常用頻段預設','中國大陸主力預設','還原這次勾選']){
		const h=harness();await h.open();
		h.pick('lte',30).click();h.pick('nr',30).click();button(h.panel,key).click();
		for(const family of families)assert.equal(h.pick(family,30).attrs['aria-checked'],'false');
		button(h.panel,'還原這次勾選').click();
		for(const family of families)assert.equal(h.pick(family,30).attrs['aria-checked'],'false');
		assert.deepEqual(h.writes,[]);count++;
	}
	{
		const h=harness();await h.open();
		h.change('lte',1);h.pick('nr',30).click();
		assert.equal(h.pick('nr',30).attrs['aria-checked'],'false');
		button(h.panel,'全選本機偏好').click();
		h.pick('nr',30).click();h.change('lte',1);h.change('nr',5);
		assert.equal(h.get('lte',1).attrs['aria-checked'],'true');
		assert.equal(h.get('nr',5).attrs['aria-checked'],'true');
		h.pick('nr',30).click();assert(h.apply.disabled);assert.deepEqual(h.writes,[]);count++;
	}
	{
		const h=harness();await h.open();
		const old=h.pick('lte',30);
		h.status.data.dms_reported.lte=hkLTE;h.status.data.reported_not_in_preferences.lte=[];
		await h.reload.click();old.click();assert.equal(h.candidates('lte').length,0);
		assert(h.apply.disabled);assert.deepEqual(h.writes,[]);count++;
	}
	{
		const h=harness();await h.open();
		const option=h.pick('nr',30);option.setAttribute('data-family','lte');option.setAttribute('data-band','500');
		option.click();h.newSample();await h.apply.click();await h.confirm().click();
		assert.deepEqual(h.writes,[['set-bands','keep',sorted([...hkNR,30]).join(','),sorted([...hkNR,30]).join(',')]]);count++;
	}
	for(const edit of [
		h=>h.status.data.dms_reported.lte.pop(),h=>h.status.data.dms_reported.nr.push(77),
		h=>h.status.data.nas_preferences.nr_nsa.shift(),h=>h.state.modem.iccid='12345678AF1234567890',
		h=>h.state.modem.current_sim='internal',h=>h.status.data.lte_legacy.dms=true,
		h=>h.status.data.mode_preference=['lte'],h=>h.state.modem.cell_lock.nr_locked=true,
		h=>h.status.cached=true,h=>h.status.data.sampled_at-=80,h=>h.writable=false,
		h=>h.page.simPending=true,h=>h.status.data.rf_observed={lte:null,nr:null}
	]){
		const h=harness();await h.open();h.pick('lte',30).click();h.newSample();edit(h);
		await h.apply.click();assert(!h.modal);assert.deepEqual(h.writes,[]);count++;
	}
	{
		const h=harness();await h.open();h.pick('nr',30).click();h.newSample();
		const old=h.page.fetchState;let reads=0;
		h.page.fetchState=function(){if(++reads===2)h.state.modem.current_sim='internal';return old.call(h.page);};
		await h.apply.click();assert.equal(reads,2);assert(!h.modal);assert.deepEqual(h.writes,[]);count++;
	}
	for(const answer of [{code:0,stdout:'{"ok":false,"error":"QMI protocol error (48): invalid arg"}'},
		{code:0,stdout:'{"ok":false,"error":"timeout"}'},{code:75,stdout:'{"ok":false,"error":"radio_busy"}'}]){
		const h=harness();h.answer=answer;await h.open();h.pick('nr',30).click();
		h.newSample();await h.apply.click();await h.confirm().click();
		assert.match(h.panel.textContent,answer.code===75?/忙碌/:answer.stdout.includes('protocol')?/拒絕/:/未確認/);
		assert.equal(h.writes.length,1);assert.equal(h.pending.length,0);count++;
	}
	{
		const h=harness();await h.open();h.pick('nr',30).click();h.newSample();
		await h.apply.click();await h.confirm().click();h.newSample();await h.pending[0].fn();
		assert.match(h.panel.textContent,/已受理.*不符.*未確認/);assert.equal(h.writes.length,1);count++;
	}
	{
		const h=harness();await h.open();h.pick('nr',30).click();h.newSample();
		await h.apply.click();h.advance(15);await h.confirm().click();assert.deepEqual(h.writes,[]);count++;
	}
	{
		// Unit-test the planner independently of presentation, including off-list values.
		const helpers=new Function('rpc','Date',source.slice(0,source.indexOf('return view.extend('))+
			'return { bandSnapshot, bandPlan };')({declare:()=>()=>{}},class extends Date{static now(){return start*1000;}});
		const sample=helpers.bandSnapshot(snapshot(start));
		for(const value of [0,257,2.5,'30',null,{},30.5,192,1])assert.equal(
			helpers.bandPlan(sample,[[...hkLTE,value],hkNR,hkNR],[[],[]]),null);
		for(const value of [0,513,'30',421,1])assert.equal(
			helpers.bandPlan(sample,[hkLTE,[...hkNR,value],hkNR],[[],[]]),null);
		assert.equal(helpers.bandPlan(sample,[hkLTE.slice(1),[...hkNR,30],hkNR],[[],[]]),null);
		assert.equal(helpers.bandPlan(sample,[hkLTE,hkNR.slice(1),hkNR],[[],[]]),null);
		assert.equal(helpers.bandPlan(sample,[hkLTE,hkNR,[...hkNR,30]],[[],[]]),null);
		assert.equal(helpers.bandPlan(sample,[[],hkNR,hkNR],[[],[]]),null);count++;
	}

	{
		const h=harness();
		const w=['wcdma-2100','wcdma-pcs-1900','wcdma-dcs-1800','wcdma-1700-us',
			'wcdma-850-us','wcdma-800','wcdma-2600','wcdma-900','wcdma-1700-japan',
			'wcdma-850-japan','wcdma-1500','wcdma-850','wcdma-1500-japan'];
		h.status.data.dms_reported.wcdma=w;
		h.status.data.nas_preferences.wcdma=['wcdma-2100'];
		h.status.data.nas_preferences.td_scdma=['tdscdma-a','tdscdma-f'];
		await h.open();
		for(const [family,values] of Object.entries(h.status.data.dms_reported))exactCatalog(h,family,values);
		assert.match(h.panel.textContent,/4G LTE · 25 個.*5G NR · 22 個.*3G WCDMA · 13 個/);
		assert.match(h.panel.textContent,/TD-SCDMA A.*TD-SCDMA F/);
		const fold=find(h.panel,n=>n.tag==='details');
		assert.equal(walk(h.panel).filter(n=>n.tag==='details').length,1);
		assert(!('open' in fold.attrs));assert(!fold.open);
		assert.equal(fold.children[0].tag,'summary');
		assert.equal(fold.children[0].textContent,'本機回報的全部能力（DMS，唯讀）');
		assert(!fold.attrs.click&&!fold.children[0].attrs.click);
		assert.equal(walk(fold).filter(n=>n.attrs['data-dms-family']).length,60);
		assert(!find(fold,n=>n.tag==='button'||n.attrs['data-family']||n.attrs['aria-live']));
		assert.doesNotMatch(fold.textContent,/3G 偏好（NAS|TD-SCDMA/);
		assert.equal(evidence(h,'lte',30),'reported-only');
		assert.equal(evidence(h,'nr',30),'reported-only');
		assert.equal(evidence(h,'wcdma','wcdma-800'),'reported-only');
		assert.equal(evidence(h,'wcdma','wcdma-2100'),'preferred');
		assert.equal(evidence(h,'lte',71),'preferred');
		assert.equal(evidence(h,'nr',41),'sa+nsa');
		const all=button(h.panel,'全選本機偏好'),undo=button(h.panel,'還原這次勾選');
		assert(!all.disabled);assert(undo.disabled);
		all.click();assert(h.apply.disabled);
		for(const family of ['lte','nr','wcdma'])catalog(h,family).forEach(x=>x.click());
		assert(h.apply.disabled);
		h.change('lte',71);h.change('nr',79);h.change('nr',75);
		assert.match(h.panel.textContent,/4G LTE · NAS 偏好 24 個 · 已勾選 23/);
		assert(!h.apply.disabled);all.click();assert(h.apply.disabled);
		await h.apply.click();assert(!h.modal);
		undo.click();assert(!h.apply.disabled);assert(undo.disabled);
		assert.equal(h.get('lte',71).attrs['aria-checked'],'false');
		assert.equal(h.get('nr',79).attrs['aria-checked'],'false');
		assert.equal(h.get('nr',75).attrs['aria-checked'],'false');
		all.click();await h.poll();
		assert(['lte','nr'].every(k=>h.pick(k,30).attrs['aria-checked']==='false'));
		assert.deepEqual(h.writes,[]);assert.equal(h.requests.length,1);count++;
	}
	{
		const h=harness();h.status=snapshot(start,hkLTE,hkNR.slice(1),hkNR.slice(0,-1));
		await h.open();assert.equal(evidence(h,'nr',79),'sa');assert.equal(evidence(h,'nr',1),'nsa');
		button(h.panel,'中國大陸主力預設').click();button(h.panel,'全選本機偏好').click();
		assert(h.apply.disabled);assert.equal(h.get('nr',1).attrs['aria-checked'],'mixed');assert.equal(h.get('nr',79).attrs['aria-checked'],'mixed');
		h.change('nr',79);h.change('nr',79);h.newSample();await h.apply.click();await h.confirm().click();
		assert.deepEqual(h.writes,[['set-bands','keep',hkNR.slice(1,-1).join(','),'keep']]);count++;
	}
	{
		// Model only the browser-owned open property: the node survives refresh, a new view starts closed.
		const h=harness();await h.open();
		const disclosure=()=>find(h.panel,n=>n.tag==='details'), fold=disclosure();
		const summary=fold.children[0];
		h.pick('nr',30).click();fold.open=true;await h.poll();
		assert.equal(h.pick('nr',30).attrs['aria-checked'],'true');
		assert.equal(h.requests.length,1);assert(!h.apply.disabled);
		h.newSample();h.status.data.dms_reported.nr=hkNR.slice();await h.reload.click();
		assert.equal(disclosure(),fold);assert(fold.open);assert.equal(fold.children[0],summary);
		exactCatalog(h,'nr',hkNR);assert(!h.pick('nr',30));
		fold.open=false;h.status={error:'busy'};await h.reload.click();
		assert.equal(disclosure(),fold);assert(!fold.open);assert.equal(catalog(h,'nr').length,0);
		assert(h.apply.disabled);assert(!find(fold,n=>n.attrs['aria-live']));
		fold.open=true;await h.open();assert.notEqual(disclosure(),fold);
		assert(!disclosure().open);assert.deepEqual(h.writes,[]);count++;
	}
	for (const edit of [
		h=>h.status.data.nas_preferences.nr_nsa=null,h=>h.status.data.nas_preferences.lte=null,
		h=>h.status.data.nas_preferences={},h=>h.status.data.lte_legacy.dms=true,
		h=>h.status.data.dms_reported.lte.push('bad',0,null,1),
		h=>h.status.data.dms_reported.nr.push(513,0,-1,'bad',1),
		h=>h.status.data.sampled_at-=100,h=>h.writable=false,h=>h.page.simPending=true
	]) {
		const h=harness();edit(h);await h.open();
		exactCatalog(h,'lte',[...hkLTE,30]);exactCatalog(h,'nr',[...hkNR,30]);
		const all=button(h.panel,'全選本機偏好');assert(all.disabled);all.click();await h.apply.click();
		assert.deepEqual(h.writes,[]);assert(!h.modal);count++;
	}
	for (const bad of [null,[],{},true,['<bad>'],['wcdma-9999'],[null,'wcdma-800','wcdma-800']]) {
		const h=harness();h.status.data.dms_reported.wcdma=bad;
		h.status.data.nas_preferences.wcdma=bad;h.status.data.nas_preferences.td_scdma=bad;
		await h.open();assert.match(h.panel.textContent,/回報不完整/);
		assert.doesNotMatch(h.panel.textContent,/<bad>|9999/);
		exactCatalog(h,'wcdma',Array.isArray(bad)&&bad.includes('wcdma-800')?['wcdma-800']:[]);
		assert(h.pills('lte').length===24);assert.deepEqual(h.writes,[]);count++;
	}
	{
		const h=harness();h.status.data.nas_preferences.nr_nsa=null;
		await h.open();assert.equal(evidence(h,'nr',41),'partial');assert.equal(evidence(h,'nr',30),'partial');
		h.status={error:'busy'};await h.reload.click();assert.equal(catalog(h,'nr').length,0);
		assert(button(h.panel,'全選本機偏好').disabled);
		assert.deepEqual(h.writes,[]);count++;
	}
	{
		const h=harness();await h.open();
		h.change('lte',1);button(h.panel,'全選本機偏好').click();
		h.state.modem.carriers.push({band:'B1'});await h.poll();
		button(h.panel,'還原這次勾選').click();
		assert.equal(h.get('lte',1).attrs['aria-checked'],'true');
		assert(h.apply.disabled);assert.deepEqual(h.writes,[]);count++;
	}
	{
		// An anonymised 20-nibble EF shape, 5G Auto, NR-only RF observation.
		const h=harness();
		h.state.modem.iccid='12345678AF1234567890';
		h.state.modem.mode_pref='auto';h.state.modem.band='n41';
		h.state.modem.carriers=[{rat:'5gnr',band:'nr5g-41'}];
		h.status.data.mode_preference=['5gnr','lte','umts'];
		h.status.data.rf_observed={lte:null,nr:[41]};
		await h.open();await h.poll();
		assert.equal(h.get('lte',1).attrs['aria-disabled'],'false');
		assert.equal(h.get('nr',41).attrs['aria-disabled'],'true');
		h.change('lte',1);assert(!h.apply.disabled);
		button(h.panel,'還原這次勾選').click();assert(h.apply.disabled);
		button(h.panel,'常用頻段預設').click();assert(!h.apply.disabled);
		h.state.modem.iccid='12345678BF1234567890';
		await h.poll();assert(h.apply.disabled);assert.equal(h.writes.length,0);count++;
	}
	for (const id of ['IMSI-123456789012345','SIM-READY','SIM-INT-READY','12345678123456789012F','12345678FF123456789F','12345678XZ1234567890','12345678123456']) {
		const h=harness();h.state.modem.iccid=id;await h.open();
		h.change('lte',1);assert(h.apply.disabled);assert(!h.modal);assert.equal(h.writes.length,0);count++;
	}
	{
		const h=harness();await h.open();
		assert.match(h.panel.textContent,/B30.*n30/);assert.match(h.panel.textContent,/全頻段選擇/);assert.doesNotMatch(h.panel.textContent,/測試|测试|試選|試加|未驗證|beta/i);
		assert(!find(h.tree,n=>n.attrs.href==='/cgi-bin/luci/admin/modem/bands'));
		assert.doesNotMatch(h.tree.textContent,/全頻盤點/);
		for(const [family,all] of [['lte',hkLTE],['nr',hkNR]]){
			assert.deepEqual(h.pills(family).map(n=>Number(n.attrs['data-band'])),all);
			assert.equal(h.pick(family,30).attrs['aria-checked'],'false');assert(h.pills(family).every(x=>x.attrs['aria-checked']==='true'));
		}
		assert.equal(h.get('nr',5).attrs['aria-disabled'],'false');
		assert.equal(h.get('nr',78).attrs['aria-disabled'],'true');
		h.change('nr',78);h.change('lte',3);assert(h.apply.disabled);
		await h.apply.click();await h.poll();assert.equal(h.requests.length,1);assert.deepEqual(h.writes,[]);
		button(h.panel,'常用頻段預設').click();assert.equal(h.get('lte',71).attrs['aria-checked'],'false');
		button(h.panel,'還原這次勾選').click();assert(h.apply.disabled);
		assert.equal(h.get('lte',71).attrs['aria-checked'],'true');
		assert(!/reset-locks|parseBandNums|lte_bands|nr_sa_bands|nr_nsa_bands|nrArg/.test(source));
		count++;
	}
	{
		const h=harness();h.status.data.dms_reported.lte.push(12);h.status.data.nas_preferences.lte.push(12);
		await h.open();assert(h.get('lte',12));assert.equal(h.pills('lte').length,25);
		h.change('lte',1);h.get('lte',66).setAttribute('data-band','30');
		await h.poll();h.newSample();await h.apply.click();
		assert.equal(h.writes.length,0);
		assert.match(h.modal.textContent,/永久.*短暫中斷.*移除 B1.*不變.*不變/);
		const confirm=h.confirm();await Promise.all([confirm.click(),confirm.click()]);
		assert.deepEqual(h.writes,[['set-bands',[...hkLTE.slice(1),12].sort((a,b)=>a-b).join(','),'keep','keep']]);
		assert.match(h.panel.textContent,/已受理，等待回讀/);assert(h.apply.disabled);
		assert.equal(h.pending[0].ms,31000);
		h.advance();h.status.data.sampled_at=h.now;h.status.data.nas_preferences.lte.shift();
		h.status.data.reported_not_in_preferences.lte.push(1);
		await h.pending[0].fn();assert.match(h.panel.textContent,/已核對三欄/);
		assert(h.pick('lte',1));assert.equal(h.writes.length,1);count++;
	}
	for(const swap of [false,true]){
		const h=harness();
		const lists=[hkNR.slice(1),hkNR.slice(2)];
		if(swap)lists.reverse();
		h.status=snapshot(start,hkLTE,...lists);
		await h.open();assert.equal(h.pills('nr').length,20);assert.equal(h.get('nr',2).attrs['aria-checked'],'mixed');
		h.change('nr',75);h.newSample();await h.apply.click();await h.confirm().click();
		assert.deepEqual(h.writes,[['set-bands','keep',...lists.map(row=>row.filter(n=>n!==75).join(','))]]);
		h.advance();h.status.cached=true;await h.pending[0].fn();
		assert.match(h.panel.textContent,/未確認/);assert.equal(h.writes.length,1);count++;
	}
	{
		const h=harness();await h.open();h.change('lte',1);h.status.cached=true;
		await h.apply.click();assert(!h.modal);assert.match(h.panel.textContent,/快取期/);
		h.newSample();await h.apply.click();const stale=h.confirm();button(h.modal,'取消').click();await stale.click();
		assert.equal(h.writes.length,0);assert.equal(h.pending.length,0);count++;
	}
	for(const edit of [
		h=>h.status=null,h=>h.status={error:'busy'},h=>h.status=new Error('mock unavailable'),
		h=>h.status.data.nas_preferences.nr_nsa=null,h=>h.status.data.nas_preferences.nr_sa=[],
		h=>h.status.data.nas_preferences.lte=['1'],h=>h.status.data.nas_preferences.lte.push(257),
		h=>h.status.data.nas_preferences.nr_nsa.push(513),h=>h.status.data.dms_reported.lte=null,
		h=>h.status.data.dms_reported.nr=[1],h=>h.status.data.dms_reported.lte.push(1),
		h=>h.status.data.lte_legacy.nas=true,h=>h.status.data.lte_legacy.dms=true,
		h=>h.status.data.sampled_at=start-33,h=>h.status.data.sampled_at=start+60,
		h=>h.status.data.mode_preference=null,h=>h.status.data.disabled_modes=['5gnr'],
		h=>h.status.data.rf_observed={lte:null,nr:null},h=>h.status.data.rf_observed.nr=[30],
		h=>h.status.data.reported_not_in_preferences.nr=[],h=>h.status.data.mode_preference=[null],
		h=>h.state.modem.cell_lock.nr_locked=true,h=>h.state.modem.cell_lock.lte_locked=true,
		h=>h.state.airplane_mode=true,h=>h.state.ts-=60,h=>h.state.modem.sim_state='absent',
		h=>h.state.modem.current_sim='none',h=>h.state.modem.iccid='',h=>h.state.modem.cell_lock={},
		h=>h.writable=false,h=>h.writable=null,h=>h.allowed=false
	]){
		const h=harness();edit(h);await h.open();
		assert(h.apply.disabled);button(h.panel,'常用頻段預設').click();h.get('lte',1)?.click();await h.apply.click();
		assert(!h.modal);assert.equal(h.writes.length,0);
		if(!h.allowed){assert.equal(h.requests.length,1);assert(find(h.tree,n=>n.attrs.id==='u60-apn-mode'));}
		count++;
	}
	for(const edit of [
		h=>h.state.modem.current_sim='internal',h=>h.state.modem.cell_lock.lte_locked=true,
		h=>h.state.modem.iccid='9999999999999999999',h=>h.status=new Error('simulated failure'),
		h=>h.status.data.nas_preferences.lte.pop(),h=>h.status.data.rf_observed.lte=[1],
		h=>h.status.data.lte_legacy.nas=true,h=>h.status.data.sampled_at-=90,
		h=>h.status.data.nas_preferences.nr_nsa=null,h=>h.page.simPending=true
	]){
		const h=harness();await h.open();h.change('lte',1);h.newSample();edit(h);await h.apply.click();
		assert(!h.modal);assert.equal(h.writes.length,0);count++;
	}
	for(const edit of [h=>h.advance(15),h=>h.state.modem.current_sim='internal',h=>h.state.modem.cell_lock.nr_locked=true,
		h=>h.writable=false,h=>h.page.operatorChecking=true,h=>h.panel.isConnected=false,
		h=>h.state.modem.carriers.push({band:'B1'}),h=>h.change('lte',7)]){
		const h=harness();await h.open();h.change('lte',1);h.newSample();await h.apply.click();edit(h);
		await h.confirm().click();assert.equal(h.writes.length,0);count++;
	}
	for(const response of [{code:75,stdout:'{"ok":false,"error":"radio_busy"}'},{code:0,stdout:'??'},
			{code:1,stdout:'{"ok":true}'},new Error('mock disconnect')]){
		const h=harness();await h.open();h.change('lte',1);h.newSample();await h.apply.click();h.answer=response;
		await h.confirm().click();assert(h.apply.disabled);await h.apply.click();assert.equal(h.writes.length,1);
		assert.equal(h.pending.length,0);assert.doesNotMatch(h.panel.textContent,/已核對三欄/);count++;
	}
	console.log('LuCI locks entrypoint: '+count+' synthetic checks passed. No device calls.');
}
async function fixture() {
	const [full,empty] = JSON.parse(require('node:fs').readFileSync(0,'utf8'));
	const h=harness();
	h.status=full;h.now=h.state.ts=full.data.sampled_at;
	await h.open();
	for(const [family,values] of Object.entries(full.data.dms_reported))exactCatalog(h,family,values);
	assert.equal(evidence(h,'nr',41),'nsa');assert.equal(evidence(h,'nr',78),'sa');
	assert.equal(evidence(h,'wcdma','wcdma-800'),'reported-only');
	assert.deepEqual(h.pills('lte').map(el=>Number(el.attrs['data-band'])),[1,3,71]);
	assert.equal(h.get('nr',78).attrs['aria-checked'],'mixed');assert.equal(h.get('nr',41).attrs['aria-checked'],'mixed');
	assert(h.pick('lte',30));assert(h.pick('nr',30));
	assert.match(h.panel.textContent,/B30.*n30/);
	h.status=empty;await h.reload.click();
	assert(h.apply.disabled);assert.equal(h.pills('lte').length,0);
	h.status=full;await h.reload.click();assert.equal(h.pills('lte').length,3);
	assert.equal(h.writes.length,0);
}
(process.argv[3]==='--rpc-fixture'?fixture():exercise()).catch(err=>{console.error(err);process.exitCode=1;});
