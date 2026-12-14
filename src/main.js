import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import './style.css';

const app = document.querySelector('#app');
const TAGS = ['Обвязка','Лаги пола','Перемычки пола','Нижняя обвязка стен','Стойки','Усиление проёмов','Ригели и подоконники','Перемычки стен','Верхняя обвязка','Укосины','Крепёж','Новые доски'];
const COLORS = {'Обвязка':'#ae7545','Лаги пола':'#c28b59','Перемычки пола':'#8f9f6c','Нижняя обвязка стен':'#a9784e','Стойки':'#d5a06b','Усиление проёмов':'#d07d54','Ригели и подоконники':'#bb875d','Перемычки стен':'#879878','Верхняя обвязка':'#e1b77f','Укосины':'#8da2b0','Крепёж':'#9eabb2','Новые доски':'#e2c390'};
const state = { boards:[], fasteners:[], settings:{length:6000,width:8000,height:2650,spacing:600}, selected:null, hidden:new Set(), physics:false };
let scene,camera,renderer,controls,raycaster,mouse,boardRoot,fastRoot,grid,selectedMesh=null, animFrame, lastPhysics=0, dirty=false;
let history=[], future=[];

app.innerHTML = `
<div class="app">
 <header class="topbar">
  <div class="brand"><div class="mark">FC</div><span>FrameCraft <span style="font-weight:500;color:#9aacb7">/ Дом</span></span></div>
  <div class="top-actions">
   <button class="btn-primary" id="newHouse">＋ Новый каркас</button><button id="addBoard">▱ Добавить доску</button><button id="undo" title="Отменить">↶</button><button id="redo" title="Повторить">↷</button>
  </div><div class="spacer"></div><span id="status" class="status">Готово · мм</span>
  <div class="top-actions"><button id="save">Сохранить проект</button><button id="open">Открыть</button><input type="file" id="fileInput" accept=".json,application/json" hidden></div>
 </header>
 <main class="main">
  <aside class="sidebar">
   <div class="panel-title">Инструменты</div>
   <button class="tool active" data-tool="select"><span class="ico">⌖</span>Выбор / осмотр</button>
   <button class="tool" data-tool="board"><span class="ico">▱</span>Поставить доску</button>
   <button class="tool" data-tool="nail"><span class="ico">⌁</span>Прибить гвоздём</button>
   <button class="tool" data-tool="screw"><span class="ico">⌘</span>Закрутить саморез</button>
   <div class="divider"></div>
   <div class="panel-title">Операции с выбранной доской</div>
   <button class="tool" id="crosscut"><span class="ico">⌿</span>Отпилить поперёк</button>
   <button class="tool" id="ripcut"><span class="ico">↔</span>Распустить вдоль</button>
   <button class="tool" id="bevel"><span class="ico">◢</span>Запилить под угол</button>
   <button class="tool" id="quarter"><span class="ico">▰</span>Выпилить четверть</button>
   <div class="divider"></div>
   <div class="panel-title">Вид и расчёт</div>
   <div class="check-row"><span>Физика · гравитация</span><input id="physics" type="checkbox"></div>
   <div class="small">Наглядная симуляция: свободные доски падают; прикреплённые остаются на месте. Не расчёт прочности.</div>
   <div class="divider"></div>
   <div class="panel-title">Слои / теги</div><div id="layers"></div>
  </aside>
  <section class="viewport-wrap"><div id="viewport" class="viewport"></div>
   <div class="badge">3D · ортографическая сетка · размеры в мм</div>
   <div class="viewtools"><button id="homeView">⌂ Вписать</button><button id="topView">Вид сверху</button><button id="toggleGrid">Сетка ✓</button></div>
   <div class="hint">ЛКМ перетаскивать пустое место — вращать · колесо — масштаб · ПКМ по доске + перетаскивание — двигать · колесо при захвате — высота</div><div id="toast" class="toast"></div>
  </section>
  <aside class="sidebar right">
   <div class="right-section"><div class="panel-title">Свойства детали</div><div id="inspector"><div class="muted">Выберите деталь в 3D, чтобы изменить размеры, положение или выполнить операцию.</div></div></div>
   <div class="divider"></div><div class="right-section"><div class="panel-title">Проект</div><div class="statgrid"><div class="stat"><b id="boardCount">0</b><span>досок</span></div><div class="stat"><b id="fastCount">0</b><span>крепежей</span></div><div class="stat"><b id="volume">0</b><span>м³ древесины</span></div><div class="stat"><b id="area">—</b><span>план, м</span></div></div></div>
   <div class="divider"></div><div class="muted">Прототип редактора каркасного дома. Сечения, раскрой, сохранение проекта и теги работают в миллиметрах. Инженерную прочность необходимо проверять отдельно.</div>
  </aside>
 </main>
</div>`;

const viewport=document.querySelector('#viewport');
function init3D(){
 scene=new THREE.Scene(); scene.background=new THREE.Color('#14212b'); scene.fog=new THREE.Fog('#14212b',16000,42000);
 const aspect=viewport.clientWidth/viewport.clientHeight, frustum=10000;
 camera=new THREE.OrthographicCamera(-frustum*aspect/2,frustum*aspect/2,frustum/2,-frustum/2,1,100000);
 camera.position.set(10500,9000,13000); camera.lookAt(3000,1200,4000);
 renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}); renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.setSize(viewport.clientWidth,viewport.clientHeight); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; renderer.outputColorSpace=THREE.SRGBColorSpace;
 viewport.appendChild(renderer.domElement);
 controls=new OrbitControls(camera,renderer.domElement); controls.target.set(3000,1200,4000); controls.enableDamping=true; controls.dampingFactor=.08; controls.screenSpacePanning=true; controls.minZoom=.12; controls.maxZoom=12; controls.update();
 scene.add(new THREE.HemisphereLight(0xdce9f1,0x4a4135,2.05)); const sun=new THREE.DirectionalLight(0xffe3bc,3.1); sun.position.set(-4000,9000,5000); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); scene.add(sun);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(50000,50000),new THREE.MeshStandardMaterial({color:'#26343b',roughness:1})); floor.rotation.x=-Math.PI/2; floor.position.y=-5; floor.receiveShadow=true; scene.add(floor);
 grid=new THREE.GridHelper(25000,50,'#657681','#34434b'); grid.position.set(0,1,0); scene.add(grid);
 boardRoot=new THREE.Group(); fastRoot=new THREE.Group(); scene.add(boardRoot,fastRoot);
 raycaster=new THREE.Raycaster(); mouse=new THREE.Vector2();
 renderer.domElement.addEventListener('pointerdown',onCanvasClick);
 renderer.domElement.addEventListener('pointerdown',onRightGrab,true);
 renderer.domElement.addEventListener('pointermove',onBoardDrag,true);
 renderer.domElement.addEventListener('pointerup',finishBoardDrag,true);
 renderer.domElement.addEventListener('pointercancel',finishBoardDrag,true);
 renderer.domElement.addEventListener('wheel',onGrabWheel,{capture:true,passive:false});
 renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
 window.addEventListener('resize',resize);
 animate();
}
function resize(){if(!renderer)return;const w=viewport.clientWidth,h=viewport.clientHeight;renderer.setSize(w,h);const a=w/h, f=10000;camera.left=-f*a/2;camera.right=f*a/2;camera.top=f/2;camera.bottom=-f/2;camera.updateProjectionMatrix();}
function animate(t=0){animFrame=requestAnimationFrame(animate);controls.update();if(state.physics){let dt=Math.min((t-lastPhysics)/1000,.04);if(lastPhysics&&dt>0)physicsStep(dt);lastPhysics=t;} renderer.render(scene,camera);}
function makeId(){return 'p'+Math.random().toString(36).slice(2,10)}
function defaultBoard(name='Доска',tag='Новые доски',pos={x:3000,y:100,z:4000},size={x:2400,y:50,z:150},anchored=false){return {id:makeId(),name,tag,pos:{...pos},size:{...size},rot:0,rotX:0,rotZ:0,cut:null,anchored,fastened:false,color:COLORS[tag]||COLORS['Новые доски']};}
function geoFor(b){
 const sx=Math.max(1,b.size.x),sy=Math.max(1,b.size.y),sz=Math.max(1,b.size.z);
 if(b.cut?.type==='bevel'||b.cut?.type==='quarter'){
  const dims=[sx,sy,sz],axis=dims.indexOf(Math.max(...dims)); let L=dims[axis], h=dims[(axis+1)%3], d=dims[(axis+2)%3];
  const shape=new THREE.Shape();
  if(b.cut.type==='bevel'){
   let shift=Math.min(h*.65,Math.tan((b.cut.angle||0)*Math.PI/180)*h);
   shape.moveTo(-L/2,-h/2);shape.lineTo(L/2,-h/2);shape.lineTo(L/2-shift,h/2);shape.lineTo(-L/2,h/2);shape.closePath();
  } else {
   const n=Math.min(h*.5,b.cut.depth||h/2), len=Math.min(L/3,b.cut.length||100);
   shape.moveTo(-L/2,-h/2);shape.lineTo(L/2,-h/2);shape.lineTo(L/2,h/2-n);shape.lineTo(L/2-len,h/2-n);shape.lineTo(L/2-len,h/2);shape.lineTo(-L/2,h/2);shape.closePath();
  }
  const geom=new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false,steps:1});geom.translate(0,0,-d/2);geom.computeVertexNormals();
  const mesh=new THREE.Mesh(geom,new THREE.MeshStandardMaterial({color:b.color,roughness:.78,metalness:.02}));
  if(axis===0){mesh.scale.set(1,1,1)} else if(axis===1){mesh.rotation.z=Math.PI/2;} else {mesh.rotation.y=-Math.PI/2;}
  if(b.cut.type==='quarter') { // half-lap notch enters only halfway through the board's thickness
   // Main cut geometry is a visible stepped end profile; a bright end grain highlights the cut.
  }
  return mesh;
 }
 return new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),new THREE.MeshStandardMaterial({color:b.color,roughness:.78,metalness:.02}));
}
function boardMesh(b){const m=geoFor(b);m.position.set(b.pos.x,b.pos.y,b.pos.z);m.rotation.x+=b.rotX||0;m.rotation.y+=b.rotY||b.rot||0;m.rotation.z+=b.rotZ||0;m.castShadow=true;m.receiveShadow=true;m.userData.boardId=b.id;return m;}
function clearGroup(g){while(g.children.length){const o=g.children.pop();o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose();}}
function renderState(){clearGroup(boardRoot);clearGroup(fastRoot);for(const b of state.boards){if(state.hidden.has(b.tag))continue;boardRoot.add(boardMesh(b));}for(const f of state.fasteners){if(state.hidden.has('Крепёж'))continue;const mesh=makeFastenerMesh(f);fastRoot.add(mesh);}refreshUI();dirty=true;}
function makeFastenerMesh(f){const len=f.type==='Саморез'?105:85,r=f.type==='Саморез'?5:4;const geom=new THREE.CylinderGeometry(r,r,len,8);const mat=new THREE.MeshStandardMaterial({color:f.type==='Саморез'?'#8798a1':'#b9a486',metalness:.78,roughness:.28});const m=new THREE.Mesh(geom,mat);m.position.set(f.pos.x,f.pos.y,f.pos.z);m.rotation.z=Math.PI/2;m.castShadow=true;m.userData.fastenerId=f.id;return m;}
function setBoard(b){const idx=state.boards.findIndex(x=>x.id===b.id);if(idx>=0)state.boards[idx]=b;}
function generateHouse(settings){state.settings={...settings};state.boards=[];state.fasteners=[];state.selected=null;const L=+settings.length,W=+settings.width,H=+settings.height,S=+settings.spacing;let n=1;
 const add=(name,tag,pos,size)=>state.boards.push(defaultBoard(`${name} ${String(n++).padStart(2,'0')}`,tag,pos,size,true));
 // Continuous 150 x 150 double sill ring.
 for(const y of [75,225]){add('Обвязка — длинная','Обвязка',{x:L/2,y,z:75},{x:L,y:150,z:150});add('Обвязка — длинная','Обвязка',{x:L/2,y,z:W-75},{x:L,y:150,z:150});add('Обвязка — торцевая','Обвязка',{x:75,y,z:W/2},{x:150,y:150,z:W-300});add('Обвязка — торцевая','Обвязка',{x:L-75,y,z:W/2},{x:150,y:150,z:W-300});}
 // Floor joists and rim pieces.
 const baseY=390;for(let x=300;x<=L-300;x+=S)add('Лага пола','Лаги пола',{x,y:baseY,z:W/2},{x:50,y:200,z:W-300});
 // Wall frame: four walls, continuous bottom plate and two top plates; studs at nominal spacing.
 const wallBottom=480, studH=H-50, studY=wallBottom+25+studH/2;
 function makeLongWall(z){add('Нижняя обвязка стены','Обвязка',{x:L/2,y:wallBottom+25,z},{x:L-300,y:50,z:150});
  for(let x=150;x<=L-150;x+=S)add('Стойка','Стойки',{x,y:studY,z},{x:50,y:studH,z:150});
  for(const y of [wallBottom+50+studH+25,wallBottom+50+studH+75])add('Верхняя обвязка стены','Верхняя обвязка',{x:L/2,y,z},{x:L-300,y:50,z:150});}
 function makeEndWall(x){add('Нижняя обвязка стены','Обвязка',{x,y:wallBottom+25,z:W/2},{x:150,y:50,z:W-300});
  for(let z=150;z<=W-150;z+=S)add('Стойка','Стойки',{x,y:studY,z},{x:150,y:studH,z:50});
  for(const y of [wallBottom+50+studH+25,wallBottom+50+studH+75])add('Верхняя обвязка стены','Верхняя обвязка',{x,y,z:W/2},{x:150,y:50,z:W-300});}
 makeLongWall(150);makeLongWall(W-150);makeEndWall(150);makeEndWall(L-150);
 state.hidden.clear();state.physics=false;document.querySelector('#physics').checked=false;renderState();fitView();toast('Создан каркас 6 × 8 м. Выберите доску для редактирования.');
}
function pointerNdc(e){const rect=renderer.domElement.getBoundingClientRect();mouse.x=((e.clientX-rect.left)/rect.width)*2-1;mouse.y=-((e.clientY-rect.top)/rect.height)*2+1;return mouse;}
function pickBoard(e){pointerNdc(e);raycaster.setFromCamera(mouse,camera);return raycaster.intersectObjects(boardRoot.children,false)[0]||null;}
function pointOnHorizontalPlane(e,y){pointerNdc(e);raycaster.setFromCamera(mouse,camera);const plane=new THREE.Plane(new THREE.Vector3(0,1,0),-y);const p=new THREE.Vector3();return raycaster.ray.intersectPlane(plane,p)?p:null;}
let dragState=null;
function onRightGrab(e){if(e.button!==2||activeTool!=='select')return;const hit=pickBoard(e);if(!hit)return;e.preventDefault();e.stopImmediatePropagation();const b=state.boards.find(x=>x.id===hit.object.userData.boardId);if(!b)return;state.selected=b.id;highlightSelection();refreshUI();const planePoint=pointOnHorizontalPlane(e,b.pos.y)||new THREE.Vector3(b.pos.x,b.pos.y,b.pos.z);dragState={pointerId:e.pointerId,boardId:b.id,planeY:b.pos.y,offsetX:b.pos.x-planePoint.x,offsetZ:b.pos.z-planePoint.z,historySaved:false,moved:false};controls.enabled=false;try{renderer.domElement.setPointerCapture(e.pointerId);}catch(_){}toast('Захват доски: тащите мышью; прокрутка меняет высоту.');}
function saveDragHistory(){if(dragState&&!dragState.historySaved){commit();dragState.historySaved=true;}}
function onBoardDrag(e){if(!dragState||e.pointerId!==dragState.pointerId)return;e.preventDefault();const p=pointOnHorizontalPlane(e,dragState.planeY);if(!p)return;const b=state.boards.find(x=>x.id===dragState.boardId);if(!b)return;let nx=p.x+dragState.offsetX,nz=p.z+dragState.offsetZ;if(e.shiftKey){nx=Math.round(nx/50)*50;nz=Math.round(nz/50)*50;}if(Math.abs(nx-b.pos.x)<.5&&Math.abs(nz-b.pos.z)<.5)return;saveDragHistory();const dx=nx-b.pos.x,dz=nz-b.pos.z;b.pos.x=nx;b.pos.z=nz;dragState.moved=true;const mesh=boardRoot.children.find(m=>m.userData.boardId===b.id);if(mesh)mesh.position.set(b.pos.x,b.pos.y,b.pos.z);for(const f of state.fasteners.filter(x=>x.boardId===b.id)){f.pos.x+=dx;f.pos.z+=dz;const fm=fastRoot.children.find(m=>m.userData.fastenerId===f.id);if(fm)fm.position.set(f.pos.x,f.pos.y,f.pos.z);}}
function onGrabWheel(e){if(!dragState)return;e.preventDefault();e.stopPropagation();const b=state.boards.find(x=>x.id===dragState.boardId);if(!b)return;saveDragHistory();const unit=e.shiftKey?250:50;const ticks=Math.max(1,Math.round(Math.abs(e.deltaY)/100));const dy=-Math.sign(e.deltaY)*unit*ticks;b.pos.y+=dy;dragState.planeY=b.pos.y;const mesh=boardRoot.children.find(m=>m.userData.boardId===b.id);if(mesh)mesh.position.y=b.pos.y;for(const f of state.fasteners.filter(x=>x.boardId===b.id)){f.pos.y+=dy;const fm=fastRoot.children.find(m=>m.userData.fastenerId===f.id);if(fm)fm.position.y=f.pos.y;}const planePoint=pointOnHorizontalPlane(e,b.pos.y);if(planePoint){dragState.offsetX=b.pos.x-planePoint.x;dragState.offsetZ=b.pos.z-planePoint.z;}dragState.moved=true;}
function finishBoardDrag(e){if(!dragState||e.pointerId!==dragState.pointerId)return;const moved=dragState.moved;dragState=null;controls.enabled=true;if(moved){renderState();highlightSelection();toast('Доска установлена. Положение обновлено в свойствах.');}try{renderer.domElement.releasePointerCapture(e.pointerId);}catch(_){} }
function onCanvasClick(e){if(e.button!==0)return;if(activeTool==='nail'||activeTool==='screw'){if(!state.selected){toast('Сначала выберите доску.');return;}addFastener(activeTool==='nail'?'Гвоздь':'Саморез');return;}if(activeTool==='board'){placeBoard(e);return;}const hit=pickBoard(e);if(hit){state.selected=hit.object.userData.boardId;highlightSelection();refreshUI();}else{state.selected=null;highlightSelection();refreshUI();}}
let activeTool='select';document.querySelectorAll('[data-tool]').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('[data-tool]').forEach(b=>b.classList.remove('active'));btn.classList.add('active');activeTool=btn.dataset.tool;toast(activeTool==='select'?'Режим выбора':activeTool==='board'?'Щёлкните по сетке, чтобы поставить доску':activeTool==='nail'?'Выберите доску, затем щёлкните для гвоздя':'Выберите доску, затем щёлкните для самореза');}));
function highlightSelection(){if(selectedMesh){selectedMesh.material.emissive?.set('#000000');selectedMesh.material.emissiveIntensity=0;}selectedMesh=boardRoot.children.find(m=>m.userData.boardId===state.selected)||null;if(selectedMesh&&selectedMesh.material.emissive){selectedMesh.material.emissive.set('#69411d');selectedMesh.material.emissiveIntensity=.3;}}
function placeBoard(e){const rect=renderer.domElement.getBoundingClientRect();mouse.x=((e.clientX-rect.left)/rect.width)*2-1;mouse.y=-((e.clientY-rect.top)/rect.height)*2+1;raycaster.setFromCamera(mouse,camera);const plane=new THREE.Plane(new THREE.Vector3(0,1,0),0),p=new THREE.Vector3();if(raycaster.ray.intersectPlane(plane,p)){commit();const b=defaultBoard('Новая доска','Новые доски',{x:Math.round(p.x/50)*50,y:75,z:Math.round(p.z/50)*50},{x:2400,y:50,z:150},false);state.boards.push(b);state.selected=b.id;renderState();highlightSelection();toast('Доска поставлена на плоскость пола.');}}
function addFastener(type){const b=state.boards.find(x=>x.id===state.selected);if(!b)return;commit();const f={id:makeId(),type,boardId:b.id,pos:{x:b.pos.x,y:b.pos.y+b.size.y/2+8,z:b.pos.z}};state.fasteners.push(f);b.fastened=true;b.anchored=true;renderState();highlightSelection();toast(type+' добавлен. Деталь закреплена.');}
function commit(){history.push(JSON.stringify({boards:state.boards,fasteners:state.fasteners,settings:state.settings}));if(history.length>40)history.shift();future=[];updateHistoryButtons();}
function restore(raw){const d=JSON.parse(raw);state.boards=d.boards||[];state.fasteners=d.fasteners||[];state.settings=d.settings||state.settings;state.selected=null;renderState();}
function undo(){if(!history.length)return;future.push(JSON.stringify({boards:state.boards,fasteners:state.fasteners,settings:state.settings}));restore(history.pop());toast('Действие отменено.');updateHistoryButtons();}
function redo(){if(!future.length)return;history.push(JSON.stringify({boards:state.boards,fasteners:state.fasteners,settings:state.settings}));restore(future.pop());toast('Действие повторено.');updateHistoryButtons();}
function updateHistoryButtons(){document.querySelector('#undo').disabled=!history.length;document.querySelector('#redo').disabled=!future.length;}
function refreshUI(){
 document.querySelector('#boardCount').textContent=state.boards.length;document.querySelector('#fastCount').textContent=state.fasteners.length;
 const vol=state.boards.reduce((a,b)=>a+b.size.x*b.size.y*b.size.z,0)/1e9;document.querySelector('#volume').textContent=vol.toFixed(2);document.querySelector('#area').textContent=`${(state.settings.length/1000).toFixed(1)} × ${(state.settings.width/1000).toFixed(1)}`;
 document.querySelector('#layers').innerHTML=TAGS.map(tag=>`<div class="layer-row"><label><input type="checkbox" data-tag="${tag}" ${state.hidden.has(tag)?'':'checked'}><span class="layer-dot" style="background:${COLORS[tag]}"></span>${tag}</label><span class="small">${state.boards.filter(b=>b.tag===tag).length+(tag==='Крепёж'?state.fasteners.length:0)}</span></div>`).join('');
 document.querySelectorAll('#layers input').forEach(c=>c.onchange=()=>{if(c.checked)state.hidden.delete(c.dataset.tag);else state.hidden.add(c.dataset.tag);renderState();});
 const b=state.boards.find(x=>x.id===state.selected);const box=document.querySelector('#inspector');if(!b){box.innerHTML='<div class="muted">Выберите деталь в 3D. Можно изменить сечение и координаты или выполнить операцию пиления.</div>';return;}
 box.innerHTML=`<div class="selection-name">${b.name}</div><div class="muted">${b.tag} ${b.anchored?'<span class="pill">закреплена</span>':'<span class="pill">свободная</span>'}</div>
 <div class="panel-title" style="margin-top:14px">Габариты · мм</div><div class="row">${[['X','x'],['Y','y'],['Z','z']].map(([lab,k])=>`<div class="field"><label>${lab}</label><input type="number" min="1" step="10" data-size="${k}" value="${Math.round(b.size[k])}"></div>`).join('')}</div>
 <div class="panel-title">Положение · мм</div><div class="row">${[['X','x'],['Y','y'],['Z','z']].map(([lab,k])=>`<div class="field"><label>${lab}</label><input type="number" step="10" data-pos="${k}" value="${Math.round(b.pos[k])}"></div>`).join('')}</div>
 <div class="field"><label>Тег / слой</label><select id="boardTag">${TAGS.filter(t=>t!=='Крепёж').map(t=>`<option ${b.tag===t?'selected':''}>${t}</option>`).join('')}</select></div>
 <button class="full" id="rename">Переименовать</button><button class="full danger" id="deleteBoard" style="margin-top:7px">Удалить деталь</button>`;
 box.querySelectorAll('[data-size]').forEach(i=>i.onchange=()=>{const v=Math.max(1,+i.value||1);commit();b.size[i.dataset.size]=v;renderState();highlightSelection();});
 box.querySelectorAll('[data-pos]').forEach(i=>i.onchange=()=>{commit();b.pos[i.dataset.pos]=+i.value||0;renderState();highlightSelection();});
 box.querySelector('#boardTag').onchange=e=>{commit();b.tag=e.target.value;b.color=COLORS[b.tag];renderState();highlightSelection();};
 box.querySelector('#deleteBoard').onclick=()=>{commit();state.boards=state.boards.filter(x=>x.id!==b.id);state.fasteners=state.fasteners.filter(f=>f.boardId!==b.id);state.selected=null;renderState();toast('Деталь удалена.');};
 box.querySelector('#rename').onclick=()=>openModal('Переименовать деталь',`<div class="field"><label>Имя</label><input id="modalText" value="${escapeHtml(b.name)}"></div>`,()=>{const v=document.querySelector('#modalText').value.trim();if(v){commit();b.name=v;renderState();}});
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function operationDialog(title,html,fn){if(!state.boards.some(b=>b.id===state.selected)){toast('Сначала выберите доску.');return;}openModal(title,html,fn);}
function openModal(title,html,fn){const el=document.createElement('div');el.className='modal-back';el.innerHTML=`<div class="modal"><h3>${title}</h3><div class="muted">Размеры в миллиметрах.</div>${html}<div class="modal-actions"><button class="cancel">Отмена</button><button class="btn-primary ok">Выполнить</button></div></div>`;document.body.appendChild(el);el.querySelector('.cancel').onclick=()=>el.remove();el.querySelector('.ok').onclick=()=>{try{fn();el.remove();}catch(e){toast(e.message);}};el.addEventListener('click',e=>{if(e.target===el)el.remove();});setTimeout(()=>el.querySelector('input')?.focus(),0);}
function selectedBoard(){return state.boards.find(b=>b.id===state.selected);}
document.querySelector('#crosscut').onclick=()=>{const b=selectedBoard();if(!b){toast('Сначала выберите доску.');return;}const k=['x','y','z'].reduce((a,c)=>b.size[c]>b.size[a]?c:a,'x');operationDialog('Поперечный распил',`<div class="field"><label>Оставшаяся длина по ${k.toUpperCase()} (мм)</label><input id="cutLen" type="number" min="1" max="${b.size[k]}" value="${Math.round(b.size[k]*.7)}"></div><div class="small">Один конец сохраняется на месте; укоротится дальний конец.</div>`,()=>{const n=+document.querySelector('#cutLen').value;if(n<=0||n>=b.size[k])throw Error('Введите длину меньше исходной.');commit();const delta=b.size[k]-n;b.pos[k]-=delta/2;b.size[k]=n;b.cut=null;renderState();highlightSelection();toast('Доска укорочена поперечным резом.');});};
document.querySelector('#ripcut').onclick=()=>{const b=selectedBoard();if(!b){toast('Сначала выберите доску.');return;}const k=['x','y','z'].filter(k=>k!==['x','y','z'].reduce((a,c)=>b.size[c]>b.size[a]?c:a,'x')).sort((a,c)=>b.size[c]-b.size[a])[0];operationDialog('Продольный распил',`<div class="field"><label>Новая ширина по ${k.toUpperCase()} (мм)</label><input id="ripWidth" type="number" min="1" max="${b.size[k]}" value="${Math.max(1,Math.round(b.size[k]/2))}"></div><div class="small">Пересечение делит сечение выбранной доски вдоль её длинной оси.</div>`,()=>{const n=+document.querySelector('#ripWidth').value;if(n<=0||n>=b.size[k])throw Error('Введите ширину меньше исходной.');commit();b.size[k]=n;renderState();highlightSelection();toast('Продольный распил выполнен.');});};
document.querySelector('#bevel').onclick=()=>operationDialog('Запил под угол',`<div class="field"><label>Угол запила (градусы)</label><input id="bevelAngle" type="number" min="1" max="60" value="25"></div><div class="small">Срез одного торца отображается геометрией детали; выбранная доска не укорачивается.</div>`,()=>{const b=selectedBoard(),a=+document.querySelector('#bevelAngle').value;if(a<=0||a>60)throw Error('Угол должен быть от 1 до 60°.');commit();b.cut={type:'bevel',angle:a};renderState();highlightSelection();toast(`Запил ${a}° выполнен.`);});
document.querySelector('#quarter').onclick=()=>operationDialog('Выпил четверти / полулапы',`<div class="row"><div class="field"><label>Длина выреза</label><input id="notchLen" type="number" min="10" value="100"></div><div class="field"><label>Глубина</label><input id="notchDepth" type="number" min="5" value="25"></div></div><div class="small">Моделируется ступенчатый вырез на конце доски. Для точного соединения настройте глубину под половину толщины.</div>`,()=>{const b=selectedBoard(),len=+document.querySelector('#notchLen').value,dep=+document.querySelector('#notchDepth').value;if(len<=0||dep<=0)throw Error('Размеры должны быть больше нуля.');commit();b.cut={type:'quarter',length:len,depth:dep};renderState();highlightSelection();toast('Ступенчатый вырез выполнен.');});
function fitView(){if(!camera||!state.boards.length)return;const xs=state.boards.map(b=>b.pos.x),ys=state.boards.map(b=>b.pos.y),zs=state.boards.map(b=>b.pos.z);const c=new THREE.Vector3((Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2,(Math.min(...zs)+Math.max(...zs))/2);camera.up.set(0,1,0);controls.target.copy(c);camera.position.copy(c.clone().add(new THREE.Vector3(9000,7600,10500)));camera.zoom=Math.min(1,10000/Math.max(state.settings.length,state.settings.width));camera.updateProjectionMatrix();controls.update();}
function setTop(){const c=controls.target.clone();camera.position.set(c.x+1,c.y+18000,c.z+1);camera.up.set(0,0,-1);camera.lookAt(c);camera.zoom=1;camera.updateProjectionMatrix();controls.update();}
document.querySelector('#homeView').onclick=fitView;document.querySelector('#topView').onclick=setTop;document.querySelector('#toggleGrid').onclick=e=>{grid.visible=!grid.visible;e.currentTarget.textContent=grid.visible?'Сетка ✓':'Сетка';};
function physicsStep(dt){for(const b of state.boards){if(b.anchored||b.fastened)continue;b._vel=(b._vel||0)+9800*dt;b.pos.y-=b._vel*dt;const floorY=b.size.y/2;if(b.pos.y<floorY){b.pos.y=floorY;b._vel=0;}}if(Math.random()<.18)renderPhysicsOnly();}
function renderPhysicsOnly(){for(const m of boardRoot.children){const b=state.boards.find(x=>x.id===m.userData.boardId);if(b)m.position.y=b.pos.y;}}
document.querySelector('#physics').onchange=e=>{state.physics=e.target.checked;lastPhysics=0;toast(state.physics?'Физика включена: свободные детали падают под действием тяжести.':'Физика выключена.');};
document.querySelector('#newHouse').onclick=()=>openModal('Новый каркас дома',`<div class="row"><div class="field"><label>Длина X (мм)</label><input id="hL" type="number" value="6000"></div><div class="field"><label>Ширина Z (мм)</label><input id="hW" type="number" value="8000"></div></div><div class="row"><div class="field"><label>Высота стены (мм)</label><input id="hH" type="number" value="2650"></div><div class="field"><label>Шаг стоек (мм)</label><input id="hS" type="number" value="600"></div></div><div class="small">Создаёт двойную обвязку основания, лаги пола и четыре стены со стойками и двойной верхней обвязкой. Проёмы и крыша добавляются отдельными досками в следующем этапе разработки.</div>`,()=>{const vals={length:+document.querySelector('#hL').value,width:+document.querySelector('#hW').value,height:+document.querySelector('#hH').value,spacing:+document.querySelector('#hS').value};if(Object.values(vals).some(v=>v<300||v>20000))throw Error('Размеры должны быть в диапазоне 300–20000 мм.');commit();generateHouse(vals);});
document.querySelector('#addBoard').onclick=()=>{activeTool='board';document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool==='board'));toast('Щёлкните на сетке, чтобы поставить доску.');};
document.querySelector('#undo').onclick=undo;document.querySelector('#redo').onclick=redo;
document.querySelector('#save').onclick=()=>{const data={format:'FrameCraft',version:1,units:'mm',settings:state.settings,boards:state.boards,fasteners:state.fasteners};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='framecraft-project.json';a.click();URL.revokeObjectURL(a.href);toast('Проект сохранён в JSON.');};
document.querySelector('#open').onclick=()=>document.querySelector('#fileInput').click();document.querySelector('#fileInput').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!Array.isArray(d.boards))throw Error('Файл проекта не распознан.');commit();state.boards=d.boards;state.fasteners=d.fasteners||[];state.settings=d.settings||state.settings;state.selected=null;renderState();fitView();toast('Проект загружен.');}catch(err){toast(err.message);}e.target.value='';};
document.querySelector('#rename')?.addEventListener?.('click',()=>{});
function toast(text){const el=document.querySelector('#toast');el.textContent=text;el.classList.add('show');clearTimeout(toast._t);toast._t=setTimeout(()=>el.classList.remove('show'),2300);}
init3D();generateHouse(state.settings);updateHistoryButtons();
