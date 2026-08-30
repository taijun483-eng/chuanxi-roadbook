import { routePoints, days, spots, stays, gearGroups, alerts, dayDetails, spotDetails, operationPlans, bookingItems, budgetItems, emergencyContacts } from './data.js';
import { renderDayTabs, renderDayDetail, renderFilters, renderSpots, renderSpotModal, renderStays, renderGearGroups, renderAlerts, renderOperationPlan, renderCustomPlaces, renderBookings, renderBudget } from './components.js';

const safeSet = (key) => { try { return new Set(JSON.parse(localStorage.getItem(key) || '[]')); } catch { return new Set(); } };
const starterReferences = {
  D1:[{id:'starter-1',title:'川西自驾参考攻略 01',url:'https://www.xiaohongshu.com/explore/6a8d8e560000000006012240'}],
  D2:[{id:'starter-2',title:'年保玉则与果洛参考攻略',url:'https://www.xiaohongshu.com/explore/6a71fa5e000000000502b242'}],
  D4:[{id:'starter-3',title:'果洛湖泊路线参考攻略',url:'https://www.xiaohongshu.com/explore/6a6b4d4e000000003400d9e3'}],
  D7:[{id:'starter-4',title:'川西环线参考攻略',url:'https://www.xiaohongshu.com/explore/6a787d700000000028004d08'}]
};
const loadReferences = () => { try { const saved=localStorage.getItem('west-sichuan-references'); return saved ? JSON.parse(saved) : starterReferences; } catch { return starterReferences; } };
const safeObject = (key) => { try { const value=JSON.parse(localStorage.getItem(key)||'{}'); return value&&typeof value==='object'?value:{}; } catch { return {}; } };
const state = { activeDay: 0, activeSpotType: '全部', spotQuery: '', favoriteOnly: false, customPlaceFilter:'全部', checkedGear: safeSet('west-sichuan-gear'), favoriteSpots: safeSet('west-sichuan-favorites'), references: loadReferences(), verification:safeObject('west-sichuan-verification'), bookings:safeObject('west-sichuan-bookings'), budget:safeObject('west-sichuan-budget'), health:safeObject('west-sichuan-health'), customPlaces:Object.values(safeObject('west-sichuan-custom-places')).filter((item)=>item&&item.id&&item.day&&item.name) };
const qs = (selector) => document.querySelector(selector);
const enrichedDays = days.map((day,index) => ({ ...day, detail: dayDetails[index] || {} }));
const enrichedSpots = spots.map((spot) => ({ ...spot, details: spotDetails[spot.name] || {} }));
let toastTimer;

function showToast(message) {
  const toast = qs('#toast');
  toast.textContent = message;
  toast.classList.remove('translate-y-20','opacity-0');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.add('translate-y-20','opacity-0'), 2200);
}

async function copyText(text, success) {
  try { await navigator.clipboard.writeText(text); showToast(success); }
  catch { showToast('复制失败，请长按文字手动复制'); }
}

function selectDay(index, shouldScroll = false) {
  if (!Number.isInteger(index) || index < 0 || index >= enrichedDays.length) return;
  state.activeDay = index;
  updateDay();
  highlightMapPoint(index);
  if (shouldScroll) qs('#days').scrollIntoView({ behavior:'smooth', block:'start' });
}

const mapPositions = [
  {x:1010,y:585,dx:-32,dy:-28},{x:870,y:465,dx:28,dy:-22},{x:635,y:315,dx:28,dy:-22},{x:420,y:190,dx:28,dy:-22},{x:175,y:115,dx:28,dy:34},{x:150,y:300,dx:28,dy:-22},{x:245,y:455,dx:-28,dy:42},{x:390,y:525,dx:-28,dy:42},{x:620,y:505,dx:28,dy:-25},{x:790,y:555,dx:25,dy:38},{x:930,y:625,dx:-28,dy:38}
];
const mapRegions = [
  {name:'全程',range:[0,10],view:'translate(0,0) scale(1)'},
  {name:'川西',range:[0,1],view:'translate(-10%, -7%) scale(1.3)'},
  {name:'果洛',range:[2,5],view:'translate(12%, 8%) scale(1.22)'},
  {name:'康北',range:[6,7],view:'translate(18%, -8%) scale(1.35)'},
  {name:'四姑娘山',range:[8,10],view:'translate(-12%, -12%) scale(1.3)'}
];
let mapScale=1;
let activeMapRegion='全程';

function regionForIndex(index) {
  return mapRegions.slice(1).find((region)=>index>=region.range[0]&&index<=region.range[1]) || mapRegions[0];
}

function routePath(points) {
  return points.reduce((path,point,index)=>{if(index===0)return `M ${point.x} ${point.y}`;const previous=points[index-1];const cx=(previous.x+point.x)/2;return `${path} Q ${cx} ${previous.y} ${point.x} ${point.y}`;},'');
}

function initMap() {
  const map=qs('#map');
  if(!map||!routePoints.length)return;
  const path=routePath(mapPositions);
  const nodes=routePoints.map((point,index)=>{const pos=mapPositions[index];const labelAnchor=pos.dx<0?'end':'start';return `<g class="map-node" tabindex="0" role="button" data-route-index="${index}" aria-label="${point.day} ${point.name}"><circle data-map-pulse class="map-pulse" cx="${pos.x}" cy="${pos.y}" r="21" fill="#f1b84b" opacity="0"/><circle data-map-dot cx="${pos.x}" cy="${pos.y}" r="18" fill="#d96845" stroke="#fff" stroke-width="5"/><text x="${pos.x}" y="${pos.y+5}" fill="#fff" text-anchor="middle" font-size="12" font-weight="900">${index}</text><g class="map-label"><text x="${pos.x+pos.dx}" y="${pos.y+pos.dy}" fill="#17221d" text-anchor="${labelAnchor}" font-size="15" font-weight="900">${point.name}</text><text x="${pos.x+pos.dx}" y="${pos.y+pos.dy+18}" fill="#53655c" text-anchor="${labelAnchor}" font-size="11">${point.day} · ${point.stay}</text></g></g>`;}).join('');
  map.innerHTML=`<svg viewBox="0 0 1160 700" class="h-full w-full" preserveAspectRatio="xMidYMid meet" aria-label="川西果洛自驾路线交互图"><defs><linearGradient id="routeGradient" x1="0" x2="1"><stop offset="0" stop-color="#f1b84b"/><stop offset=".45" stop-color="#d96845"/><stop offset="1" stop-color="#365c48"/></linearGradient><filter id="softShadow"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#17221d" flood-opacity=".18"/></filter></defs><g id="mapViewport" class="map-viewport"><path d="M0 155 Q230 40 450 165 T850 120 T1160 190 V0 H0Z" fill="#a8b6a2" opacity=".25"/><path d="M0 570 Q190 430 390 555 T760 520 T1160 430 V700 H0Z" fill="#789487" opacity=".18"/><g fill="none" stroke="#365c48" stroke-width="1" opacity=".12"><ellipse cx="300" cy="270" rx="235" ry="135"/><ellipse cx="735" cy="260" rx="290" ry="160"/><ellipse cx="640" cy="540" rx="360" ry="115"/></g><path d="${path}" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/><path d="${path}" fill="none" stroke="#789487" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity=".32"/><path id="mapCompletedRoute" d="${path}" pathLength="100" fill="none" stroke="url(#routeGradient)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="0 100"/><path class="route-flow" d="${path}" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".75"/>${nodes}<g id="customMapNodes"></g><text x="55" y="655" fill="#365c48" font-size="13" font-weight="700">路线示意 · 节点位置为可读性优化，并非精确地理比例</text></g></svg>`;
  map.addEventListener('click',(event)=>{const node=event.target.closest('[data-route-index]');const custom=event.target.closest('[data-custom-map-day]');if(node)showMapPoint(Number(node.dataset.routeIndex));if(custom){selectDay(Number(custom.dataset.customMapDay));qs('#placePlanner').scrollIntoView({behavior:'smooth',block:'start'});}});
  map.addEventListener('keydown',(event)=>{const node=event.target.closest('[data-route-index]');if(node&&(event.key==='Enter'||event.key===' ')){event.preventDefault();showMapPoint(Number(node.dataset.routeIndex));}});
  map.addEventListener('wheel',(event)=>{event.preventDefault();setMapZoom(mapScale+(event.deltaY<0?.12:-.12));},{passive:false});
  qs('#mapZoomIn').addEventListener('click',()=>setMapZoom(mapScale+.15));
  qs('#mapZoomOut').addEventListener('click',()=>setMapZoom(mapScale-.15));
  qs('#mapReset').addEventListener('click',()=>focusMapRegion('全程'));
  qs('#mapOpenDay').addEventListener('click',()=>selectDay(state.activeDay,true));
  qs('#mapLegend').innerHTML=mapRegions.map((region)=>`<button data-map-region="${region.name}" class="rounded-full px-4 py-2 text-sm font-bold transition ${region.name==='全程'?'bg-forest text-white':'bg-sand text-ink hover:bg-sun'}">${region.name}</button>`).join('');
  qs('#mapLegend').addEventListener('click',(event)=>{const button=event.target.closest('[data-map-region]');if(button)focusMapRegion(button.dataset.mapRegion);});
  renderCustomMapNodes();
  highlightMapPoint(state.activeDay);
}

function escapeSvg(value){return String(value??'').replace(/[&<>"']/g,(char)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));}
function renderCustomMapNodes(){
  const layer=qs('#customMapNodes');if(!layer)return;
  const dayCounters={};
  layer.innerHTML=state.customPlaces.map((place)=>{const dayIndex=enrichedDays.findIndex((day)=>day.day===place.day);if(dayIndex<0)return '';const count=dayCounters[place.day]||0;dayCounters[place.day]=count+1;const base=mapPositions[dayIndex];const angle=(-55+count*42)*Math.PI/180;const distance=45+Math.floor(count/4)*22;const x=base.x+Math.cos(angle)*distance;const y=base.y+Math.sin(angle)*distance;return `<g class="map-node" data-custom-map-id="${escapeSvg(place.id)}" data-custom-map-day="${dayIndex}"><line x1="${base.x}" y1="${base.y}" x2="${x}" y2="${y}" stroke="#d96845" stroke-width="2" stroke-dasharray="4 5" opacity=".7"/><circle cx="${x}" cy="${y}" r="9" fill="#fff" stroke="#d96845" stroke-width="4"/><text class="map-label" x="${x+14}" y="${y+4}" fill="#17221d" font-size="11" font-weight="900">${escapeSvg(place.name)}</text></g>`;}).join('');
}

function setMapTransform(transform) {
  const viewport=qs('#mapViewport');
  if(viewport)viewport.style.transform=transform;
}

function setMapZoom(nextScale) {
  mapScale=Math.max(1,Math.min(1.75,nextScale));
  activeMapRegion='自定义';
  setMapTransform(`scale(${mapScale})`);
  updateMapLegend();
}

function focusMapRegion(name) {
  const region=mapRegions.find((item)=>item.name===name)||mapRegions[0];
  activeMapRegion=region.name;
  mapScale=region.name==='全程'?1:1.3;
  setMapTransform(region.view);
  updateMapLegend();
  document.querySelectorAll('[data-route-index]').forEach((node,index)=>node.classList.toggle('is-muted',region.name!=='全程'&&(index<region.range[0]||index>region.range[1])));
  const targetIndex=region.name==='全程'?state.activeDay:region.range[0];
  showMapPoint(targetIndex,false);
}

function updateMapLegend() {
  document.querySelectorAll('[data-map-region]').forEach((button)=>{const active=button.dataset.mapRegion===activeMapRegion;button.className=`rounded-full px-4 py-2 text-sm font-bold transition ${active?'bg-forest text-white':'bg-sand text-ink hover:bg-sun'}`;});
}

function updateMapPanel(index) {
  const point=routePoints[index];
  const day=enrichedDays[index];
  const percent=Math.round((index/(routePoints.length-1))*100);
  qs('#mapDayBadge').textContent=point.day;
  qs('#mapProgressText').textContent=`${index+1} / ${routePoints.length}`;
  qs('#mapRegion').textContent=regionForIndex(index).name;
  qs('#mapPlace').textContent=point.name;
  qs('#mapRoute').textContent=day.route;
  qs('#mapKm').textContent=day.km;
  qs('#mapStay').textContent=point.stay;
  qs('#mapSummary').textContent=day.summary;
  qs('#mapPercent').textContent=`${percent}%`;
  qs('#mapProgress').style.width=`${percent}%`;
  const completed=qs('#mapCompletedRoute');
  if(completed)completed.setAttribute('stroke-dasharray',`${percent} ${100-percent}`);
}

function highlightMapPoint(index) {
  document.querySelectorAll('[data-route-index]').forEach((node,nodeIndex)=>{const active=nodeIndex===index;node.classList.toggle('is-active',active);const dot=node.querySelector('[data-map-dot]');const pulse=node.querySelector('[data-map-pulse]');if(dot){dot.setAttribute('fill',active?'#f1b84b':nodeIndex<index?'#365c48':'#d96845');dot.setAttribute('r',active?'23':'18');}if(pulse)pulse.setAttribute('opacity',active?'.7':'0');});
  document.querySelectorAll('[data-custom-map-day]').forEach((node)=>{const active=Number(node.dataset.customMapDay)===index;node.style.opacity=active?'1':'.28';node.querySelector('circle')?.setAttribute('r',active?'12':'9');});
  updateMapPanel(index);
}

function showMapPoint(index, syncDay=true) {
  if(syncDay){state.activeDay=index;updateDay();}
  highlightMapPoint(index);
}

function updateDay() {
  const day=enrichedDays[state.activeDay];
  const references=Array.isArray(state.references[day.day]) ? state.references[day.day] : [];
  qs('#dayTabs').innerHTML=renderDayTabs(enrichedDays,state.activeDay);
  const customPlaces=state.customPlaces.filter((place)=>place.day===day.day);
  qs('#dayDetail').innerHTML=renderDayDetail(day,state.activeDay,enrichedDays.length,references,customPlaces);
  qs(`[data-day-index="${state.activeDay}"]`)?.scrollIntoView({behavior:'smooth',block:'nearest',inline:'center'});
  updateOperations();
  if(qs('#customPlaceDay')&&!qs('#customPlaceId').value)qs('#customPlaceDay').value=day.day;
}

function persistControl(key,value){localStorage.setItem(key,JSON.stringify(value));}

function updateOperations(){
  if(!qs('#operationPlan'))return;
  const day=enrichedDays[state.activeDay];
  const plan=operationPlans[state.activeDay];
  qs('#operationTabs').innerHTML=enrichedDays.map((item,index)=>`<button data-operation-day="${index}" class="shrink-0 rounded-full px-4 py-2 text-sm font-bold transition ${index===state.activeDay?'bg-ember text-white':'bg-white text-ink hover:bg-sun'}">${item.day} · ${item.date}</button>`).join('');
  const dayPlaces=state.customPlaces.filter((place)=>place.day===day.day);
  qs('#operationPlan').innerHTML=renderOperationPlan(plan,day,state.verification,dayPlaces);
  qs('#bookingGrid').innerHTML=renderBookings(bookingItems,state.bookings);
  qs('#budgetList').innerHTML=renderBudget(budgetItems,state.budget);
  qs('#travelerCount').value=state.budget.travelers||2;
  updateBookingProgress();updateBudgetTotal();updateHealthResult();
}

function updateBookingProgress(){const done=bookingItems.filter((item)=>state.bookings[item.id]).length;qs('#bookingProgress').textContent=`${done} / ${bookingItems.length}`;}
function updateBudgetTotal(){const total=budgetItems.reduce((sum,item)=>sum+Number(state.budget[item.id]??item.estimate),0);const travelers=Math.max(1,Number(state.budget.travelers||2));qs('#budgetTotal').textContent=`¥${total.toLocaleString('zh-CN')}`;qs('#budgetPerPerson').textContent=`¥${Math.round(total/travelers).toLocaleString('zh-CN')} / 人`;}
function updateHealthResult(){const day=enrichedDays[state.activeDay].day;const record=state.health[day];const box=qs('#healthResult');if(!record){box.textContent='尚未记录当天健康数据。';return;}box.textContent=`${record.time}｜血氧 ${record.spo2}%｜心率 ${record.pulse} 次/分｜${record.symptom}${Number(record.spo2)<85||record.symptom==='静息气促'?'。达到风险红线，停止行程并下撤就医。':''}`;}

function saveCustomPlaces(){const records=Object.fromEntries(state.customPlaces.map((place)=>[place.id,place]));persistControl('west-sichuan-custom-places',records);}
function updateCustomPlaces(){
  const dayOptions=enrichedDays.map((day)=>`<option value="${day.day}">${day.day} · ${day.date} · ${day.title}</option>`).join('');
  const selectedDay=qs('#customPlaceDay').value||enrichedDays[state.activeDay].day;
  qs('#customPlaceDay').innerHTML=dayOptions;qs('#customPlaceDay').value=selectedDay;
  qs('#customPlaceFilter').innerHTML=`<option value="全部">全部日期</option>${dayOptions}`;qs('#customPlaceFilter').value=state.customPlaceFilter;
  const visible=state.customPlaceFilter==='全部'?state.customPlaces:state.customPlaces.filter((place)=>place.day===state.customPlaceFilter);
  qs('#customPlaceList').innerHTML=renderCustomPlaces(visible);
  renderCustomMapNodes();
}
function resetCustomPlaceForm(){qs('#customPlaceForm').reset();qs('#customPlaceId').value='';qs('#customPlaceDay').value=enrichedDays[state.activeDay].day;qs('#customPlaceSubmit').textContent='＋ 加入行程';qs('#customPlaceCancel').classList.add('hidden');}
function editCustomPlace(id){const place=state.customPlaces.find((item)=>item.id===id);if(!place)return;qs('#customPlaceId').value=place.id;qs('#customPlaceDay').value=place.day;qs('#customPlaceType').value=place.type;qs('#customPlaceName').value=place.name;qs('#customPlaceTime').value=place.time;qs('#customPlaceDuration').value=place.duration;qs('#customPlaceNote').value=place.note;qs('#customPlaceSubmit').textContent='保存修改';qs('#customPlaceCancel').classList.remove('hidden');qs('#customPlaceForm').scrollIntoView({behavior:'smooth',block:'center'});}

function saveReferences() {
  localStorage.setItem('west-sichuan-references',JSON.stringify(state.references));
}

function normalizeReferenceUrl(value) {
  try {
    const url=new URL(value.trim());
    if (!['http:','https:'].includes(url.protocol)) return '';
    return url.href;
  } catch { return ''; }
}

function getVisibleSpots() {
  const query=state.spotQuery.trim().toLowerCase();
  return enrichedSpots.filter((spot)=>(state.activeSpotType==='全部'||spot.type===state.activeSpotType)&&(!query||[spot.name,spot.type,spot.intro,spot.guide].some((value)=>value.toLowerCase().includes(query)))&&(!state.favoriteOnly||state.favoriteSpots.has(spot.name)));
}

function updateSpots() {
  const types=['全部',...new Set(enrichedSpots.map((spot)=>spot.type))];
  qs('#spotFilters').innerHTML=renderFilters(types,state.activeSpotType);
  qs('#spotGrid').innerHTML=renderSpots(getVisibleSpots(),state.favoriteSpots);
  qs('#favoriteCount').textContent=String(state.favoriteSpots.size);
  qs('#clearSearch').classList.toggle('hidden',!state.spotQuery);
}

function openSpot(name) {
  const spot=enrichedSpots.find((item)=>item.name===name);
  if (!spot) return;
  qs('#spotDialogContent').innerHTML=renderSpotModal(spot);
  qs('#spotDialog').showModal();
}

function totalGearCount(){return gearGroups.reduce((sum,group)=>sum+group.items.length,0);}
function updateGearProgress(){const percentage=Math.round((state.checkedGear.size/totalGearCount())*100);qs('#gearProgress').textContent=`${percentage}%`;qs('#gearBar').style.width=`${percentage}%`;}
function updateGear(){qs('#gearGroups').innerHTML=renderGearGroups(gearGroups,state.checkedGear);updateGearProgress();}

function dayCopyText(day) {
  const detail=day.detail;
  const custom=state.customPlaces.filter((place)=>place.day===day.day).map((place)=>`${place.time||'待定'} ${place.name}（${place.type}，${place.duration||'时长待定'}）${place.note?`：${place.note}`:''}`).join('\n');
  return `${day.day} ${day.date}｜${day.title}\n路线：${day.route}\n里程：${day.km}，驾驶：${day.drive}，海拔：${day.alt}，夜宿：${day.stay}\n时间表：\n${day.schedule.map(([time,item])=>`${time} ${item}`).join('\n')}${custom?`\n自定义行程：\n${custom}`:''}\n路况：${detail.road}\n加油：${detail.fuel}\n餐食：${detail.food}\n预订：${detail.booking}\n备选：${detail.backup}`;
}

function bindEvents() {
  qs('#customPlaceForm').addEventListener('submit',(event)=>{event.preventDefault();const name=qs('#customPlaceName').value.trim();if(!name){showToast('请填写地点名称');return;}const id=qs('#customPlaceId').value||`place-${Date.now()}`;const place={id,day:qs('#customPlaceDay').value,type:qs('#customPlaceType').value,name,time:qs('#customPlaceTime').value,duration:qs('#customPlaceDuration').value.trim(),note:qs('#customPlaceNote').value.trim()};const index=state.customPlaces.findIndex((item)=>item.id===id);if(index>=0)state.customPlaces[index]=place;else state.customPlaces.push(place);saveCustomPlaces();resetCustomPlaceForm();updateCustomPlaces();updateDay();showToast(index>=0?'地点修改已保存':`${name} 已加入 ${place.day}`);});
  qs('#customPlaceCancel').addEventListener('click',resetCustomPlaceForm);
  qs('#customPlaceFilter').addEventListener('change',(event)=>{state.customPlaceFilter=event.target.value;updateCustomPlaces();});
  qs('#customPlaceList').addEventListener('click',(event)=>{const edit=event.target.closest('[data-edit-place]');const remove=event.target.closest('[data-delete-place]');if(edit)editCustomPlace(edit.dataset.editPlace);if(remove){const place=state.customPlaces.find((item)=>item.id===remove.dataset.deletePlace);if(!place||!window.confirm(`确定从行程中删除“${place.name}”吗？`))return;state.customPlaces=state.customPlaces.filter((item)=>item.id!==place.id);saveCustomPlaces();updateCustomPlaces();updateDay();showToast('地点已从行程删除');}});
  qs('#operationTabs').addEventListener('click',(event)=>{const button=event.target.closest('[data-operation-day]');if(button)selectDay(Number(button.dataset.operationDay));});
  qs('#operationPlan').addEventListener('click',(event)=>{const button=event.target.closest('[data-check-status]');if(button){const order=['pending','confirmed','blocked'];const next=order[(order.indexOf(button.dataset.status)+1)%order.length];state.verification[button.dataset.checkStatus]=next;persistControl('west-sichuan-verification',state.verification);updateOperations();}if(event.target.closest('[data-copy-nav]')){const dayKey=enrichedDays[state.activeDay].day;const custom=state.customPlaces.filter((place)=>place.day===dayKey).map((place)=>place.name);copyText([...operationPlans[state.activeDay].nav,...custom].join(' → '),'当天途经点已复制');}});
  qs('#operationPlan').addEventListener('input',(event)=>{const note=event.target.closest('[data-day-note]');if(note){state.verification[`${note.dataset.dayNote}-note`]=note.value;persistControl('west-sichuan-verification',state.verification);}});
  qs('#bookingGrid').addEventListener('change',(event)=>{const checkbox=event.target.closest('[data-booking-id]');if(checkbox){state.bookings[checkbox.dataset.bookingId]=checkbox.checked;persistControl('west-sichuan-bookings',state.bookings);updateOperations();}});
  qs('#bookingGrid').addEventListener('input',(event)=>{const note=event.target.closest('[data-booking-note]');if(note){state.bookings[`${note.dataset.bookingNote}-note`]=note.value;persistControl('west-sichuan-bookings',state.bookings);}});
  qs('#budgetList').addEventListener('input',(event)=>{const input=event.target.closest('[data-budget-id]');if(input){state.budget[input.dataset.budgetId]=Math.max(0,Number(input.value)||0);persistControl('west-sichuan-budget',state.budget);updateBudgetTotal();}});
  qs('#travelerCount').addEventListener('input',(event)=>{state.budget.travelers=Math.max(1,Number(event.target.value)||1);persistControl('west-sichuan-budget',state.budget);updateBudgetTotal();});
  qs('#saveHealth').addEventListener('click',()=>{const spo2=Number(qs('#healthSpo2').value);const pulse=Number(qs('#healthPulse').value);if(spo2<50||spo2>100||pulse<30||pulse>220){showToast('请输入有效的血氧和心率');return;}const day=enrichedDays[state.activeDay].day;state.health[day]={spo2,pulse,symptom:qs('#healthSymptom').value,time:new Date().toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})};persistControl('west-sichuan-health',state.health);updateHealthResult();showToast(`已保存 ${day} 健康记录`);});
  qs('#printPlan').addEventListener('click',()=>window.print());
  qs('#resetControl').addEventListener('click',()=>{if(!window.confirm('确定清空核验、预订、预算和健康记录吗？'))return;state.verification={};state.bookings={};state.budget={};state.health={};['west-sichuan-verification','west-sichuan-bookings','west-sichuan-budget','west-sichuan-health'].forEach((key)=>localStorage.removeItem(key));updateOperations();showToast('出发控制台记录已清空');});
  qs('#dayTabs').addEventListener('click',(event)=>{const button=event.target.closest('[data-day-index]');if(button)selectDay(Number(button.dataset.dayIndex));});
  qs('#dayDetail').addEventListener('submit',(event)=>{const form=event.target.closest('[data-reference-form]');if(!form)return;event.preventDefault();const formData=new FormData(form);const title=String(formData.get('referenceTitle')||'').trim();const url=normalizeReferenceUrl(String(formData.get('referenceUrl')||''));if(!title||!url){showToast('请填写有效的攻略标题和链接');return;}const dayKey=enrichedDays[state.activeDay].day;const list=Array.isArray(state.references[dayKey])?state.references[dayKey]:[];state.references[dayKey]=[...list,{id:`ref-${Date.now()}`,title,url}];saveReferences();updateDay();showToast(`已保存到 ${dayKey}`);});
  qs('#dayDetail').addEventListener('click',(event)=>{if(event.target.closest('[data-day-prev]'))selectDay(state.activeDay-1);if(event.target.closest('[data-day-next]'))selectDay(state.activeDay+1);if(event.target.closest('[data-copy-day]'))copyText(dayCopyText(enrichedDays[state.activeDay]),'当天计划已复制');const deleteButton=event.target.closest('[data-delete-reference]');if(deleteButton){const dayKey=enrichedDays[state.activeDay].day;const list=Array.isArray(state.references[dayKey])?state.references[dayKey]:[];state.references[dayKey]=list.filter((item)=>item.id!==deleteButton.dataset.deleteReference);saveReferences();updateDay();showToast('攻略链接已删除');}});
  qs('#spotFilters').addEventListener('click',(event)=>{const button=event.target.closest('[data-spot-filter]');if(button){state.activeSpotType=button.dataset.spotFilter;updateSpots();}});
  qs('#spotSearch').addEventListener('input',(event)=>{state.spotQuery=event.target.value;updateSpots();});
  qs('#clearSearch').addEventListener('click',()=>{state.spotQuery='';qs('#spotSearch').value='';updateSpots();qs('#spotSearch').focus();});
  qs('#favoriteOnly').addEventListener('change',(event)=>{state.favoriteOnly=event.target.checked;updateSpots();});
  qs('#spotGrid').addEventListener('click',(event)=>{const favorite=event.target.closest('[data-favorite]');const detail=event.target.closest('[data-spot-detail]');if(favorite){const name=favorite.dataset.favorite;state.favoriteSpots.has(name)?state.favoriteSpots.delete(name):state.favoriteSpots.add(name);localStorage.setItem('west-sichuan-favorites',JSON.stringify([...state.favoriteSpots]));updateSpots();showToast(state.favoriteSpots.has(name)?'已加入收藏':'已取消收藏');}if(detail)openSpot(detail.dataset.spotDetail);});
  qs('#closeDialog').addEventListener('click',()=>qs('#spotDialog').close());
  qs('#spotDialog').addEventListener('click',(event)=>{if(event.target===qs('#spotDialog'))qs('#spotDialog').close();const jump=event.target.closest('[data-jump-day]');const copy=event.target.closest('[data-copy-spot]');if(jump){const index=enrichedDays.findIndex((day)=>day.day===jump.dataset.jumpDay);qs('#spotDialog').close();selectDay(index,true);}if(copy){const spot=enrichedSpots.find((item)=>item.name===copy.dataset.copySpot);copyText(`${spot.name}\n${spot.intro}\n怎么玩：${spot.guide}\n最佳光线：${spot.details.light}\n停车步行：${spot.details.access}\n避坑：${spot.warning}`,'景点攻略已复制');}});
  qs('#stayGrid').addEventListener('click',(event)=>{const button=event.target.closest('[data-copy-hotel]');if(button)copyText(button.dataset.copyHotel,'酒店名称已复制');});
  qs('#gearGroups').addEventListener('change',(event)=>{const checkbox=event.target.closest('[data-gear-id]');if(!checkbox)return;checkbox.checked?state.checkedGear.add(checkbox.dataset.gearId):state.checkedGear.delete(checkbox.dataset.gearId);localStorage.setItem('west-sichuan-gear',JSON.stringify([...state.checkedGear]));updateGearProgress();});
  qs('#resetGear').addEventListener('click',()=>{state.checkedGear.clear();localStorage.removeItem('west-sichuan-gear');updateGear();showToast('装备清单已重置');});
  qs('#shareBtn').addEventListener('click',async()=>{const shareData={title:document.title,text:'川西果洛 11 日深度自驾路书',url:location.href};try{if(navigator.share)await navigator.share(shareData);else await copyText(location.href,'路书链接已复制');}catch(error){if(error.name!=='AbortError')showToast('分享未完成');}});
  qs('#menuBtn').addEventListener('click',()=>{const menu=qs('#mobileMenu');const willOpen=menu.classList.contains('hidden');menu.classList.toggle('hidden');qs('#menuBtn').setAttribute('aria-expanded',String(willOpen));});
  qs('#mobileMenu').addEventListener('click',(event)=>{if(event.target.closest('a')){qs('#mobileMenu').classList.add('hidden');qs('#menuBtn').setAttribute('aria-expanded','false');}});
  qs('#backTop').addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
  window.addEventListener('scroll',()=>{const visible=window.scrollY>700;qs('#backTop').classList.toggle('translate-y-20',!visible);qs('#backTop').classList.toggle('opacity-0',!visible);},{passive:true});
  document.addEventListener('click',(event)=>{const button=event.target.closest('[data-scroll]');if(button)qs(`#${button.dataset.scroll}`)?.scrollIntoView({behavior:'smooth'});});
}

function init() {
  if (![routePoints,enrichedDays,enrichedSpots,stays,gearGroups,alerts,operationPlans,bookingItems,budgetItems,emergencyContacts].every(Array.isArray)) return;
  updateCustomPlaces();updateDay();updateSpots();updateGear();
  qs('#stayGrid').innerHTML=renderStays(stays);
  qs('#alertGrid').innerHTML=renderAlerts(alerts);
  qs('#emergencyContacts').innerHTML=emergencyContacts.map((item)=>`<div class="rounded-2xl bg-white/10 p-4"><p class="text-xs text-white/50">${item.label}</p><p class="mt-1 font-black">${item.value}</p></div>`).join('');
  initMap();bindEvents();
}

document.readyState==='loading'?document.addEventListener('DOMContentLoaded',init):init();
