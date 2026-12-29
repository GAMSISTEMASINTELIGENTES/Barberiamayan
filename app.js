/* =========================================================
   Barbería · Interfaz
   Dueño: solo supervisa (lectura).  Encargado: opera su sucursal.
   ========================================================= */
// ---------- utilidades ----------
const $ = (s, el=document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN',maximumFractionDigits:0}).format(Number(n)||0);
const pad = n => String(n).padStart(2,'0');
const dkey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parseKey = k => { const [y,m,d] = String(k).slice(0,10).split('-').map(Number); return new Date(y, m-1, d); };
const todayDate = () => { const d = new Date(); d.setHours(0,0,0,0); return d; };
const hoyKey = () => dkey(todayDate());
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const diffDays = (a, b) => Math.round((parseKey(a) - parseKey(b)) / 86400000);
const MESES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const DIAS = ['dom','lun','mar','mié','jue','vie','sáb'];
const fmtDate = k => { const d = parseKey(k); return `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}`; };
const fmtShort = k => { const d = parseKey(k); return `${d.getDate()} ${MESES[d.getMonth()]}`; };
const fmtTs = ts => { const d = new Date(ts); return `${d.getDate()} ${MESES[d.getMonth()]} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const firstName = n => String(n||'').trim().split(/\s+/)[0];
const initials = n => String(n).trim().split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase();
const age = nac => { const b = parseKey(nac), r = todayDate(); let a = r.getFullYear()-b.getFullYear(); if (r.getMonth()<b.getMonth() || (r.getMonth()===b.getMonth() && r.getDate()<b.getDate())) a--; return a; };
const fmtPhone = t => t && t.length===10 ? `${t.slice(0,2)} ${t.slice(2,6)} ${t.slice(6)}` : t;
// Enlace oficial de WhatsApp para abrir un chat con el mensaje ya escrito
const waLink = (tel, text) => `https://api.whatsapp.com/send?phone=52${tel}${text?`&text=${encodeURIComponent(text)}`:''}`;
const METODOS = [['efectivo','Efectivo'],['tarjeta','Tarjeta'],['transferencia','Transferencia']];
const metName = k => (METODOS.find(m=>m[0]===k)||[,'Efectivo'])[1];
const CHIPS = ['Fade bajo','Fade medio','Fade alto','Taper','Casquete','#0','#1','#2','#3','Tijera arriba','Texturizado','Raya izquierda','Raya derecha','Nuca cuadrada','Nuca redonda','Barba perfilada','Contorno navaja','Cejas'];
const esqTxt = p => p.esquema==='fijo' ? `${money(p.valor)} por corte` : `${Number(p.valor)}% del corte`;
const comisionDe = (p, precio) => p.esquema==='fijo' ? Number(p.valor) : Math.round(precio*Number(p.valor)/100);

// ---------- estado ----------
const S = { perfil:null, db:null, lic:null, licAt:0 };
const ui = { view:'inicio', scope:'todas', clienteId:null, q:'', periodo:'semana', msgTab:'cumple', cortesPel:'', cortesPeriodo:'hoy', pagoAbierto:null, hist:{}, bitacora:null, bitFiltro:'todo', licOculto:(()=>{ try { return sessionStorage.getItem('lic-oculto'); } catch(e){ return null; } })() };

// ---------- permisos / alcance ----------
const isOwner = () => S.perfil?.rol === 'dueno';
const puedeOperar = () => S.perfil?.rol === 'encargado';
const scopeSuc = () => isOwner() ? (ui.scope==='todas' ? null : ui.scope) : S.perfil.sucursal_id;
const inScope = x => { const s = scopeSuc(); return !s || x.sucursal_id === s; };
const sucName = id => S.db.sucursales.find(s=>s.id===id)?.nombre || '';
const pelName = id => S.db.peluqueros.find(p=>p.id===id)?.nombre || '—';
const cliById = id => S.db.clientes.find(c=>c.id===id);
const cfgDe = s => S.db.config.find(c=>c.sucursal_id===s) || S.db.config[0] || {};
const negocio = () => cfgDe(S.perfil.sucursal_id || S.db.sucursales[0]?.id).negocio || 'Barbería';
const ordenCortes = (a,b) => (b.fecha+b.hora).localeCompare(a.fecha+a.hora);
// Tarjeta de lealtad
const lealtadOn = () => !!(S.db && S.db.sellos);
const tarjeta = s => { const c = cfgDe(s); return { n: Number(c.sellos_para_gratis)||5, pago: Number(c.pago_corte_gratis ?? 50) }; };
const sellosDe = cid => (S.db.sellos && S.db.sellos[cid]) || 0;
const tieneGratis = c => lealtadOn() && sellosDe(c.id) >= tarjeta(c.sucursal_id).n;
const tagGratis = c => tieneGratis(c) ? ' <span class="tag ok" title="Tarjeta completa">🎁 corte gratis</span>' : '';
const cortesDe = cid => (ui.hist[cid] || S.db.cortes.filter(c=>c.cliente_id===cid)).slice().sort(ordenCortes);
const ultimoCorte = (() => { let cache = null, src = null, len = -1; return cid => { if (src !== S.db.cortes || len !== S.db.cortes.length){ src = S.db.cortes; len = src.length; cache = {}; for (const c of src){ const u = cache[c.cliente_id]; if (!u || ordenCortes(c,u) < 0) cache[c.cliente_id] = c; } } return cache[cid]; }; })();

// ---------- periodos ----------
function rango(periodo){
  const T = todayDate(); const dow = (T.getDay()+6)%7;
  if (periodo==='hoy') return [dkey(T), dkey(T), 'Hoy'];
  if (periodo==='semana') { const a = addDays(T,-dow); return [dkey(a), dkey(addDays(a,6)), 'Esta semana']; }
  if (periodo==='semana_ant') { const a = addDays(T,-dow-7); return [dkey(a), dkey(addDays(a,6)), 'Semana pasada']; }
  if (periodo==='quincena') { const d = T.getDate(); const a = new Date(T.getFullYear(), T.getMonth(), d<=15?1:16); const b = d<=15 ? new Date(T.getFullYear(),T.getMonth(),15) : new Date(T.getFullYear(),T.getMonth()+1,0); return [dkey(a), dkey(b), 'Esta quincena']; }
  if (periodo==='mes') { const a = new Date(T.getFullYear(), T.getMonth(), 1); return [dkey(a), dkey(new Date(T.getFullYear(),T.getMonth()+1,0)), 'Este mes']; }
  if (periodo==='mes_ant') { const a = new Date(T.getFullYear(), T.getMonth()-1, 1); return [dkey(a), dkey(new Date(T.getFullYear(),T.getMonth(),0)), 'Mes pasado']; }
}
const enRango = (c, [a,b]) => c.fecha >= a && c.fecha <= b;

// ---------- WhatsApp: cumpleaños y recordatorios ----------
function fillTpl(tpl, cliente, extra={}){
  const s = sellosDe(cliente.id), n = tarjeta(cliente.sucursal_id).n;
  const vars = {nombre:firstName(cliente.nombre), nombre_completo:cliente.nombre, sucursal:sucName(cliente.sucursal_id), negocio:cfgDe(cliente.sucursal_id).negocio,
    sellos:String(Math.min(s,n)), faltan:String(Math.max(0,n-s)), agenda: agendaOn() ? linkAgenda(cliente.sucursal_id) : '', ...extra};
  return String(tpl||'').replace(/\{(\w+)\}/g, (m,k)=> vars[k] ?? m);
}
function cumpleanos(filtro=inScope){
  const T = todayDate(); const out = [];
  S.db.clientes.filter(filtro).forEach(c=>{
    const n = parseKey(c.nacimiento);
    let next = new Date(T.getFullYear(), n.getMonth(), n.getDate());
    if (next < T) next = new Date(T.getFullYear()+1, n.getMonth(), n.getDate());
    const en = Math.round((next - T)/86400000);
    if (en <= 7){
      const enviado = S.db.mensajes.some(m=>m.cliente_id===c.id && m.tipo==='cumple' && m.fecha.slice(0,4)===String(next.getFullYear()));
      out.push({cliente:c, en, fecha:dkey(next), cumple:next.getFullYear()-n.getFullYear(), enviado, texto:fillTpl(cfgDe(c.sucursal_id).plantilla_cumple, c)});
    }
  });
  return out.sort((a,b)=>a.en-b.en);
}
function recordatorios(filtro=inScope){
  const hoy = hoyKey(); const out = [];
  S.db.clientes.filter(filtro).forEach(c=>{
    const ult = ultimoCorte(c.id); if (!ult) return;
    const dias = Number(cfgDe(c.sucursal_id).dias_recordatorio)||21;
    const d = diffDays(hoy, ult.fecha);
    if (d >= dias - 3){
      const enviado = S.db.mensajes.find(m=>m.cliente_id===c.id && m.tipo==='recordatorio' && m.fecha >= ult.fecha);
      out.push({cliente:c, ult, dias:d, proximo:d<dias, enviado, texto:fillTpl(cfgDe(c.sucursal_id).plantilla_recordatorio, c, {dias:d, peluquero:firstName(pelName(ult.peluquero_id)), ultimo_corte:ult.descripcion})});
    }
  });
  return out.sort((a,b)=>a.dias-b.dias);
}
// Avisos de "tu próximo corte es gratis" (clientes con tarjeta completa)
const DEF_GRATIS = '¡Felicidades {nombre}! 🎁 Completaste tu tarjeta en {negocio} {sucursal}: tu próximo corte es GRATIS. ¡Te esperamos!';
function avisosGratis(filtro=inScope){
  if (!lealtadOn()) return [];
  return S.db.clientes.filter(filtro).filter(tieneGratis).map(c=>{
    const ult = ultimoCorte(c.id);
    const enviado = S.db.mensajes.find(m=>m.cliente_id===c.id && m.tipo==='gratis' && (!ult || m.fecha >= ult.fecha));
    return {cliente:c, ult, enviado, texto: fillTpl(cfgDe(c.sucursal_id).plantilla_gratis || DEF_GRATIS, c)};
  }).sort((a,b)=>(b.ult?.fecha||'').localeCompare(a.ult?.fecha||''));
}
const pendientesDe = filtro => cumpleanos(filtro).filter(x=>x.en===0 && !x.enviado).length + recordatorios(filtro).filter(x=>!x.proximo && !x.enviado && x.dias<120).length
  + avisosGratis(filtro).filter(x=>!x.enviado).length + (agendaOn() ? (a => a.antes.length + a.hoy.length)(avisosCitas(filtro)) : 0);

// ---------- íconos ----------
const I = {
  inicio:'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg>',
  clientes:'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M17 4a4 4 0 0 1 0 8M22 21c0-3-2-5-4-5.5"/></svg>',
  cortes:'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/></svg>',
  pagos:'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/></svg>',
  mensajes:'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.3A8 8 0 1 1 21 12z"/></svg>',
  equipo:'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2 8 12.7 4 8.8 9.5 8z"/></svg>',
  agenda:'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 14h3v3H8z"/></svg>',
  bitacora:'<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h12l4 4v12H4z"/><path d="M8 10h8M8 14h8M8 18h5"/></svg>',
};
const vistas = () => { const ag = agendaOn() ? [['agenda','Agenda']] : [];
  return isOwner()
  ? [['inicio','Resumen'],...ag,['cortes','Cortes'],['pagos','Pagos'],['clientes','Clientes'],['equipo','Equipo y precios'],['bitacora','Bitácora']]
  : [['inicio','Resumen'],...ag,['clientes','Clientes'],['cortes','Cortes'],['pagos','Pagos'],['mensajes','WhatsApp'],['equipo','Equipo y precios']]; };

// ---------- render principal ----------
const demoBar = () => api.demo ? `<div class="demo-bar">Modo demostración · datos ficticios. Para usar datos reales, llena config.js con los datos de Supabase.</div>` : '';
const TITULO_BASE = document.title;
function menuHtml(){
  const pend = puedeOperar() ? pendientesDe(inScope) : 0;
  const nuevas = puedeOperar() ? nuevasEnLinea() : 0;
  document.title = (nuevas ? `(${nuevas}) ` : '') + (S.db ? negocio() : TITULO_BASE);
  const V = vistas();
  const nav = V.map(([k,l])=>`<button class="${ui.view===k?'on':''}" data-go="${k}">${I[k]}${l}${k==='mensajes'&&pend?`<span class="badge">${pend}</span>`:''}${k==='agenda'&&nuevas?`<span class="badge" title="Citas nuevas en línea">${nuevas}</span>`:''}</button>`).join('');
  const mnav = V.map(([k,l])=>`<button class="${ui.view===k?'on':''}" data-go="${k}">${I[k]}${l.split(' ')[0]}${k==='mensajes'&&pend?`<span class="dot">${pend}</span>`:''}${k==='agenda'&&nuevas?`<span class="dot">${nuevas}</span>`:''}</button>`).join('');
  return [nav, mnav];
}
function actualizarMenu(){
  if (!S.perfil || !S.db) return;
  const [nav, mnav] = menuHtml();
  const a = $('#root .nav'), b = $('#root .mnav'); if (a) a.innerHTML = nav; if (b) b.innerHTML = mnav;
}
function render(){
  const root = $('#root');
  if (!S.perfil){ root.innerHTML = loginView(); return; }
  if (S.lic?.estado === 'suspendida'){ root.innerHTML = suspendidoView(); return; }
  if (!S.db){ root.innerHTML = cargandoView('Cargando datos…'); return; }
  const [nav, mnav] = menuHtml();
  const quien = isOwner() ? 'Dueño · supervisión' : `Encargado · Sucursal ${sucName(S.perfil.sucursal_id)}`;
  root.innerHTML = `${demoBar()}
  <div class="app">
    <aside class="side">
      <div class="pole"></div>
      <div class="brand"><h1>${esc(negocio())}</h1><div class="tiny">${isOwner()?'Panel del dueño':'Sucursal '+esc(sucName(S.perfil.sucursal_id))}</div></div>
      <nav class="nav">${nav}</nav>
      <div class="side-foot"><div style="font-weight:700">${esc(S.perfil.nombre)}</div><div style="color:#b6ab9b">${quien}</div>
        <button data-act="recargar">Actualizar datos</button><button data-act="logout">Cerrar sesión</button></div>
    </aside>
    <div>
      <div class="mtop"><h1>${esc(negocio())}</h1><button data-act="logout">Salir</button></div>
      <main class="main">${licAviso()}${viewHtml()}</main>
    </div>
  </div>
  <nav class="mnav">${mnav}</nav>`;
}
function viewHtml(){
  if (!vistas().some(v=>v[0]===ui.view)) ui.view = 'inicio';
  switch(ui.view){
    case 'inicio': return inicioView();
    case 'clientes': return ui.clienteId ? clienteView() : clientesView();
    case 'cortes': return cortesView();
    case 'pagos': return pagosView();
    case 'mensajes': return mensajesView();
    case 'equipo': return equipoView();
    case 'bitacora': return bitacoraView();
    case 'agenda': return agendaView();
  }
}
const cargandoView = t => `<div class="loading"><div class="spin"></div><div>${esc(t)}</div></div>`;
function scopeSwitch(){
  if (!isOwner()) return `<span class="tag">Sucursal ${esc(sucName(S.perfil.sucursal_id))}</span>`;
  const opts = [['todas','Ambas'], ...S.db.sucursales.map(s=>[s.id, s.nombre])];
  return `<div class="seg">${opts.map(([k,l])=>`<button class="${ui.scope===k?'on':''}" data-scope="${k}">${esc(l)}</button>`).join('')}</div>`;
}
function header(title, sub, right=''){
  return `<div class="topbar"><div><h1>${title}</h1>${sub?`<div class="muted">${sub}</div>`:''}</div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${scopeSwitch()}${puedeOperar()?right:''}</div></div>`;
}
const kpi = (l,v,s) => `<div class="card kpi"><div class="lbl">${l}</div><div class="val">${v}</div><div class="sub">${s}</div></div>`;

// ---------- login ----------
function loginView(){
  const demo = api.demo ? `
    <div class="info" style="margin-top:18px;max-width:520px"><b>Modo demostración.</b> Todavía no hay conexión a Supabase, así que se usan datos ficticios. Elige un usuario:</div>
    <div class="roles">${api.perfilesDemo.map(p=>`<button class="role" data-demo="${p.email}">${p.rol==='dueno'?'<span class="tag red">Dueño</span>':`<span class="tag">Sucursal ${p.sucursal_id==='centro'?'Centro':'Norte'}</span>`}
      <div class="who">${esc(p.nombre)}</div><div class="small muted">${p.rol==='dueno'?'Supervisa ambas sucursales. Solo consulta.':'Opera su sucursal: clientes, cortes, caja, pagos y WhatsApp.'}</div></button>`).join('')}</div>
    <p class="tiny" style="margin-top:16px"><button class="btn ghost sm" data-act="reset-demo">Restablecer datos de demostración</button></p>`
  : `<form class="login-form" id="login">
      <div class="field"><label>Correo</label><input type="text" id="l-email" autocomplete="username" inputmode="email" required></div>
      <div class="field"><label>Contraseña</label><input type="password" id="l-pass" autocomplete="current-password" required style="border:1px solid var(--line);border-radius:9px;padding:9px 11px;width:100%"></div>
      <div class="err" id="l-err"></div>
      <button class="btn primary" type="submit" id="l-btn">Entrar</button>
    </form>`;
  return `<div class="login"><div class="pole"></div><div class="login-main"><div class="login-box">
    <div class="tiny" style="text-transform:uppercase;letter-spacing:.1em;font-weight:700">Sistema de sucursales</div>
    <h1>${S.db ? esc(negocio()) : 'Barbería Mayan'}</h1>
    <p class="muted" style="max-width:520px">Entra con tu usuario. Cada encargado ve solo su sucursal; el dueño ve ambas.</p>
    ${demo}
  </div></div></div>`;
}

// ---------- resumen ----------
function stats(cortes){
  const pagados = cortes.filter(c=>!c.gratis);
  const ing = cortes.reduce((s,c)=>s+c.precio,0), com = cortes.reduce((s,c)=>s+c.comision,0);
  return {n:cortes.length, g:cortes.length-pagados.length, ing, com, neto:ing-com, ticket: pagados.length? ing/pagados.length : 0};
}
const subCortes = st => `${st.n} cortes${st.g?` · ${st.g} gratis`:''}`;
const COLORS = ['var(--accent)','var(--navy)','#a56a12','#2f6b3f'];
const colorSuc = id => COLORS[Math.max(0, S.db.sucursales.findIndex(s=>s.id===id)) % COLORS.length];
function inicioView(){
  const cs = S.db.cortes.filter(inScope);
  const hoy = stats(cs.filter(c=>enRango(c, rango('hoy'))));
  const sem = stats(cs.filter(c=>enRango(c, rango('semana'))));
  const mes = stats(cs.filter(c=>enRango(c, rango('mes'))));
  const nClientes = S.db.clientes.filter(inScope).length;

  const T = todayDate(); const dias = [...Array(14)].map((_,i)=>dkey(addDays(T, i-13)));
  const sucs = scopeSuc() ? [scopeSuc()] : S.db.sucursales.map(s=>s.id);
  const porDia = dias.map(k=>({k, v: sucs.map(s=>({s, ing: cs.filter(c=>c.fecha===k && c.sucursal_id===s).reduce((a,c)=>a+c.precio,0)}))}));
  const max = Math.max(1, ...porDia.map(d=>d.v.reduce((a,x)=>a+x.ing,0)));
  const chart = `<div class="bars">${porDia.map(d=>{ const tot = d.v.reduce((a,x)=>a+x.ing,0); const dd = parseKey(d.k);
      return `<div class="bar-col" title="${fmtShort(d.k)}: ${money(tot)}"><div class="tiny" style="font-size:10px">${tot?Math.round(tot/100)/10+'k':''}</div><div class="bar-stack" style="height:${Math.max(2, tot/max*110)}px">${d.v.map(x=>`<div style="height:${tot? x.ing/tot*100:0}%;background:${colorSuc(x.s)}"></div>`).join('')}</div><div class="bar-lbl"><span class="dw">${DIAS[dd.getDay()]} </span>${dd.getDate()}</div></div>`;}).join('')}</div>
    <div class="legend">${sucs.map(s=>`<span><i style="background:${colorSuc(s)}"></i>${esc(sucName(s))}</span>`).join('')}</div>`;

  let bloqueDerecho;
  if (isOwner()){
    const mesR = rango('mes');
    const filas = S.db.sucursales.filter(s=>!scopeSuc() || s.id===scopeSuc()).map(s=>{
      const f = x => x.sucursal_id===s.id;
      const env = S.db.mensajes.filter(m=>f(m) && m.fecha>=mesR[0]);
      return {s, hoy:S.db.cortes.filter(c=>f(c) && c.fecha===hoyKey()).length, nuevos:S.db.clientes.filter(c=>f(c) && String(c.creado).slice(0,10)>=mesR[0]).length,
              rec:env.filter(m=>m.tipo==='recordatorio').length, cum:env.filter(m=>m.tipo==='cumple').length, gra:env.filter(m=>m.tipo==='gratis').length, pend:pendientesDe(f),
              cit: agendaOn()? S.db.citas.filter(c=>f(c) && c.fecha===hoyKey() && ['agendada','confirmada','atendida'].includes(c.estado)).length : 0,
              nv: agendaOn()? S.db.citas.filter(c=>f(c) && c.fecha>=mesR[0] && c.estado==='no_vino').length : 0,
              enl: agendaOn()? S.db.citas.filter(c=>f(c) && String(c.creado).slice(0,10)>=mesR[0] && c.origen==='cliente').length : 0};
    });
    bloqueDerecho = `<div class="card"><h3>Seguimiento de encargados</h3>
      ${filas.map(f=>`<div style="padding:10px 0;border-bottom:1px solid var(--line)">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>${esc(f.s.nombre)}</b>${f.pend?`<span class="tag warn">${f.pend} WhatsApp pendientes hoy</span>`:'<span class="tag ok">WhatsApp al día</span>'}</div>
        <div class="small muted" style="margin-top:4px">${f.hoy} cortes hoy · ${f.nuevos} clientes nuevos este mes · ${f.rec} recordatorios, ${f.cum} felicitaciones${lealtadOn()?` y ${f.gra} avisos de corte gratis`:''} enviados este mes</div>
        ${agendaOn()?`<div class="small muted">📅 ${f.cit} citas hoy · ${f.enl} apartadas en línea este mes · ${f.nv} no vinieron este mes</div>`:''}
      </div>`).join('')}
      <p class="tiny" style="margin:8px 0 0">Los pendientes son recordatorios y felicitaciones de hoy que el encargado todavía no envía.</p></div>`;
  } else {
    const cumpleHoy = cumpleanos().filter(x=>x.en===0); const recs = recordatorios().filter(x=>!x.proximo && !x.enviado && x.dias<120);
    bloqueDerecho = `<div class="card"><h3>Pendientes de WhatsApp hoy</h3>
      <div style="display:flex;flex-direction:column;gap:10px">
        <div style="display:flex;justify-content:space-between;align-items:center"><span>🎂 Cumpleaños hoy</span><span><b>${cumpleHoy.length}</b> ${cumpleHoy.filter(x=>!x.enviado).length?`<span class="tag red">${cumpleHoy.filter(x=>!x.enviado).length} sin enviar</span>`:'<span class="tag ok">al día</span>'}</span></div>
        ${cumpleHoy.map(x=>`<div class="small muted" style="margin-top:-6px">· ${esc(x.cliente.nombre)} cumple ${x.cumple}</div>`).join('')}
        <div style="display:flex;justify-content:space-between;align-items:center"><span>💈 Recordatorios por enviar</span><span><b>${recs.length}</b></span></div>
        ${lealtadOn()?`<div style="display:flex;justify-content:space-between;align-items:center"><span>🎁 Avisos de corte gratis</span><span><b>${avisosGratis().filter(x=>!x.enviado).length}</b></span></div>`:''}
        <button class="btn dark sm" data-go="mensajes" style="align-self:flex-start">Ir a WhatsApp</button>
      </div></div>`;
  }

  let comparativo = '';
  if (isOwner() && !scopeSuc()){
    const filas = S.db.sucursales.map(s=>({s, st: stats(S.db.cortes.filter(c=>c.sucursal_id===s.id && enRango(c, rango('mes')))), ant: stats(S.db.cortes.filter(c=>c.sucursal_id===s.id && enRango(c, rango('mes_ant'))))}));
    const maxIng = Math.max(1, ...filas.map(f=>f.st.ing));
    comparativo = `<div class="section card"><h3>Comparativo del mes por sucursal</h3><div class="tbl-wrap"><table><thead><tr><th>Sucursal</th><th class="num">Cortes</th>${lealtadOn()?'<th class="num">Gratis</th>':''}<th class="num">Ingresos</th><th class="num">Mes pasado</th><th class="num">Pago peluqueros</th><th class="num">Queda a sucursal</th><th class="num">Ticket prom.</th></tr></thead><tbody>
      ${filas.map(f=>`<tr><td><b>${esc(f.s.nombre)}</b><div class="meter"><span style="width:${f.st.ing/maxIng*100}%;background:${colorSuc(f.s.id)}"></span></div></td><td class="num">${f.st.n}</td>${lealtadOn()?`<td class="num">${f.st.g}</td>`:''}<td class="num">${money(f.st.ing)}</td><td class="num">${money(f.ant.ing)}</td><td class="num">${money(f.st.com)}</td><td class="num"><b>${money(f.st.neto)}</b></td><td class="num">${money(f.st.ticket)}</td></tr>`).join('')}
      </tbody></table></div><p class="tiny" style="margin:8px 0 0">"Mes pasado" es el mes completo anterior; el mes actual va en curso.</p></div>`;
  }

  const pels = S.db.peluqueros.filter(inScope).map(p=>{ const c = cs.filter(x=>x.peluquero_id===p.id && enRango(x, rango('mes'))); return {p, n:c.length, ing:c.reduce((a,x)=>a+x.precio,0)}; }).filter(x=>x.p.activo||x.n).sort((a,b)=>b.ing-a.ing);
  const maxP = Math.max(1, ...pels.map(x=>x.ing));
  const top = `<div class="card"><h3>Peluqueros · este mes</h3>${pels.length? pels.map(x=>`<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px"><span><b>${esc(x.p.nombre)}</b> ${!scopeSuc()?`<span class="tiny">${esc(sucName(x.p.sucursal_id))}</span>`:''}</span><span class="small">${x.n} cortes · <b>${money(x.ing)}</b></span></div><div class="meter"><span style="width:${x.ing/maxP*100}%"></span></div></div>`).join('') : '<div class="empty">Aún no hay peluqueros registrados.</div>'}</div>`;

  return header('Resumen', `${fmtDate(hoyKey())} · ${nClientes} clientes registrados`, `<button class="btn primary" data-act="nuevo-corte">+ Registrar corte</button>`) + `
    <div class="grid g4">
      ${kpi('Hoy', money(hoy.ing), subCortes(hoy))}
      ${kpi('Esta semana', money(sem.ing), `${subCortes(sem)} · ticket ${money(sem.ticket)}`)}
      ${kpi('Este mes', money(mes.ing), subCortes(mes))}
      ${kpi('Mes · queda tras pagar peluqueros', money(mes.neto), `Peluqueros: ${money(mes.com)}`)}
    </div>
    <div class="section grid g2"><div class="card"><h3>Ingresos · últimos 14 días</h3>${chart}</div>${bloqueDerecho}</div>
    ${comparativo}
    <div class="section grid g2">${top}${topClientes(cs)}</div>`;
}
function topClientes(cs){
  const mes = rango('mes'); const nuevos = S.db.clientes.filter(inScope).filter(c=>String(c.creado).slice(0,10)>=mes[0]).length;
  const visitas = {}; cs.filter(c=>c.fecha >= dkey(addDays(todayDate(),-90))).forEach(c=>{ visitas[c.cliente_id]=(visitas[c.cliente_id]||0)+1; });
  const top = Object.entries(visitas).sort((a,b)=>b[1]-a[1]).slice(0,6).filter(([id])=>cliById(id));
  return `<div class="card"><h3>Clientes más frecuentes · 90 días</h3>
    <p class="small muted" style="margin-top:-4px">${nuevos} clientes nuevos este mes</p>
    ${top.length? `<table><tbody>${top.map(([id,n])=>{ const c=cliById(id); return `<tr class="click" data-cliente="${id}"><td><b>${esc(c.nombre)}</b>${!scopeSuc()?` <span class="tiny">${esc(sucName(c.sucursal_id))}</span>`:''}</td><td class="num">${n} visitas</td></tr>`;}).join('')}</tbody></table>` : '<div class="empty">Sin visitas todavía.</div>'}</div>`;
}

// ---------- clientes ----------
function clientesView(){
  const q = ui.q.trim().toLowerCase(); const qd = q.replace(/\D/g,'');
  const lista = S.db.clientes.filter(inScope).map(c=>({c, ult:ultimoCorte(c.id)}))
    .filter(({c})=> !q || c.nombre.toLowerCase().includes(q) || (qd.length>=3 && c.telefono.includes(qd)))
    .sort((a,b)=> (b.ult?.fecha||'').localeCompare(a.ult?.fecha||'') || a.c.nombre.localeCompare(b.c.nombre));
  const hoy = hoyKey(); const vis = lista.slice(0, 300);
  return header('Clientes', `${lista.length} clientes`, `<button class="btn primary" data-act="nuevo-cliente">+ Nuevo cliente</button>`) + `
    <div class="card">
      <div class="section-h"><input type="search" class="search" id="q" placeholder="Buscar por nombre o teléfono…" value="${esc(ui.q)}"></div>
      <div class="tbl-wrap"><table><thead><tr><th>Cliente</th><th>WhatsApp</th>${!scopeSuc()?'<th>Sucursal</th>':''}<th>Último corte</th></tr></thead><tbody>
      ${vis.length ? vis.map(({c,ult})=>`<tr class="click" data-cliente="${c.id}">
        <td><b>${esc(c.nombre)}</b>${tagGratis(c)}<div class="tiny">${age(c.nacimiento)} años · cumple ${fmtShort(c.nacimiento)}${lealtadOn() && !tieneGratis(c) && sellosDe(c.id)? ` · ${sellosDe(c.id)}/${tarjeta(c.sucursal_id).n} sellos`:''}</div></td>
        <td class="small">${fmtPhone(c.telefono)}</td>
        ${!scopeSuc()?`<td><span class="tag gray">${esc(sucName(c.sucursal_id))}</span></td>`:''}
        <td class="small">${ult?`${esc(ult.descripcion).slice(0,52)}${ult.descripcion.length>52?'…':''}<div class="tiny">hace ${diffDays(hoy, ult.fecha)} días · ${esc(pelName(ult.peluquero_id))}</div>`:'<span class="tiny">Sin cortes recientes</span>'}</td></tr>`).join('') : `<tr><td colspan="4" class="empty">${S.db.clientes.filter(inScope).length?'No hay clientes que coincidan.':'Aún no hay clientes. Da de alta el primero.'}</td></tr>`}
      </tbody></table></div>
      ${lista.length>vis.length?`<p class="tiny">Mostrando ${vis.length} de ${lista.length}. Usa el buscador para encontrar a los demás.</p>`:''}
    </div>`;
}
function clienteView(){
  const c = cliById(ui.clienteId); if (!c){ ui.clienteId=null; return clientesView(); }
  const hist = cortesDe(c.id); const ult = hist[0]; const hoy = hoyKey(); const cargando = !ui.hist[c.id];
  const gasto = hist.reduce((a,x)=>a+x.precio,0);
  const op = puedeOperar();
  // Sello de cada corte, contando en orden desde el más antiguo
  const marcas = {};
  if (lealtadOn()){
    const n = tarjeta(c.sucursal_id).n; let run = Number(c.sellos_iniciales)||0;
    hist.slice().reverse().forEach(h=>{
      if (h.gratis){ run -= (h.sellos_usados||n); marcas[h.id] = '<span class="tag ok">🎁 Corte gratis</span>'; }
      else if (h.sello){ run++; marcas[h.id] = `<span class="tag gray">✂ sello ${run<=n?run+'/'+n:'(acumulado '+run+')'}</span>`; }
    });
  }
  return `<div class="topbar"><button class="btn ghost" data-act="volver">← Clientes</button></div>
  <div class="card">
    <div class="cl-head">
      <div style="display:flex;gap:14px;align-items:center">
        <div class="avatar">${initials(c.nombre)}</div>
        <div><h2>${esc(c.nombre)}</h2>
          <div class="small muted">📱 ${fmtPhone(c.telefono)} · 🎂 ${fmtDate(c.nacimiento)} (${age(c.nacimiento)} años) · Sucursal ${esc(sucName(c.sucursal_id))}</div>
          ${c.notas?`<div class="small" style="margin-top:4px">📝 ${esc(c.notas)}</div>`:''}
        </div>
      </div>
      ${op?`<div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn" data-act="editar-cliente">Editar</button>
        <a class="btn wa" href="${waLink(c.telefono)}" target="_blank" rel="noopener">WhatsApp</a>
        <button class="btn primary" data-act="nuevo-corte" data-cid="${c.id}">+ Nuevo corte</button>
      </div>`:''}
    </div>
    ${ult ? `<div class="last-cut">
      <div class="tiny" style="color:var(--accent);font-weight:700;text-transform:uppercase;letter-spacing:.06em">Último corte · “lo mismo de siempre”</div>
      <div class="desc">${esc(ult.descripcion)}</div>
      <div class="small muted">${esc(ult.servicio)} · ${ult.gratis?'🎁 Gratis (tarjeta)':money(ult.precio)} · con ${esc(pelName(ult.peluquero_id))} · ${fmtDate(ult.fecha)} (hace ${diffDays(hoy, ult.fecha)} días)</div>
      ${op?`<button class="btn primary sm" style="margin-top:10px" data-act="repetir" data-cid="${c.id}">↻ Repetir este corte</button>`:''}
    </div>` : `<div class="info" style="margin-top:14px">${cargando?'Cargando historial…':'Este cliente aún no tiene cortes registrados.'}</div>`}
    ${tarjetaHtml(c)}
    <div class="grid g4" style="margin-top:14px">
      ${kpi('Visitas', hist.length, hist.length?`desde ${fmtShort(hist[hist.length-1].fecha)}`:'')}
      ${kpi('Total gastado', money(gasto), hist.length?`promedio ${money(gasto/hist.length)}`:'')}
      ${kpi('Frecuencia', hist.length>1? Math.round(diffDays(hist[0].fecha, hist[hist.length-1].fecha)/(hist.length-1))+' días':'—', 'entre visitas')}
    </div>
  </div>
  <div class="card section"><h3>Historial de cortes ${cargando?'<span class="tiny">(actualizando…)</span>':''}</h3>
    ${hist.length? `<ul class="timeline">${hist.map(h=>`<li>
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>${fmtDate(h.fecha)} ${marcas[h.id]||''}</b><span class="small">${esc(h.servicio)} · ${h.gratis?'<b>Gratis</b>':money(h.precio)}</span></div>
      <div>${esc(h.descripcion)}</div>
      <div class="tiny">${esc(pelName(h.peluquero_id))} · ${h.hora}${h.gratis?'':' · '+metName(h.metodo)}${h.propina?' · propina '+money(h.propina):''} ${op?`<button class="btn ghost sm" data-act="borrar-corte" data-id="${h.id}" style="padding:0 6px;font-size:12px">eliminar</button>`:''}</div>
    </li>`).join('')}</ul>` : '<div class="empty">Sin historial.</div>'}
  </div>`;
}
function tarjetaHtml(c){
  if (!lealtadOn()) return '';
  const {n} = tarjeta(c.sucursal_id); const s = sellosDe(c.id); const llenos = Math.min(s, n);
  const espacios = [...Array(n)].map((_,i)=>`<span class="sello ${i<llenos?'on':''}">${i<llenos?'✂':i+1}</span>`).join('')
    + `<span class="sello regalo ${s>=n?'on':''}" title="Corte gratis">🎁</span>`;
  const faltan = n - s;
  const txt = s>=n ? `<b>¡Su próximo corte es GRATIS!</b> Se aplica solo al registrarlo.${s-n>0?` Además lleva ${s-n} sello${s-n===1?'':'s'} para la siguiente tarjeta.`:''}`
                   : `Le falta${faltan===1?'':'n'} <b>${faltan}</b> corte${faltan===1?'':'s'} para su corte gratis.`;
  return `<div class="tarjeta ${s>=n?'completa':''}"><div class="tiny" style="font-weight:700;text-transform:uppercase;letter-spacing:.06em">Tarjeta de lealtad</div>
    <div class="sellos">${espacios}</div><div class="small">${txt}${c.sellos_iniciales && !cortesDe(c.id).some(h=>h.gratis)?` <span class="tiny">(incluye ${c.sellos_iniciales} sello${c.sellos_iniciales===1?'':'s'} de su tarjeta de papel)</span>`:''}</div></div>`;
}
async function abrirCliente(id){
  ui.view='clientes'; ui.clienteId=id; render(); window.scrollTo(0,0);
  try { ui.hist[id] = await api.historial(id); if (ui.clienteId===id) render(); } catch(e){ toast(api.traducirError(e)); }
}

// ---------- cortes ----------
function cortesView(){
  const rg = rango(ui.cortesPeriodo);
  let cs = S.db.cortes.filter(inScope).filter(c=>enRango(c, rg));
  if (ui.cortesPel) cs = cs.filter(c=>c.peluquero_id===ui.cortesPel);
  cs.sort(ordenCortes);
  const st = stats(cs);
  const pels = S.db.peluqueros.filter(inScope);
  return header('Cortes', `${rg[2]} · ${fmtShort(rg[0])} al ${fmtShort(rg[1])}`, `<button class="btn primary" data-act="nuevo-corte">+ Registrar corte</button>`) + `
  <div class="card">
    <div class="row" style="margin-bottom:12px">
      <div class="field" style="margin:0"><label>Periodo</label><select id="cortes-periodo">${[['hoy','Hoy'],['semana','Esta semana'],['semana_ant','Semana pasada'],['quincena','Esta quincena'],['mes','Este mes'],['mes_ant','Mes pasado']].map(([k,l])=>`<option value="${k}" ${ui.cortesPeriodo===k?'selected':''}>${l}</option>`).join('')}</select></div>
      <div class="field" style="margin:0"><label>Peluquero</label><select id="cortes-pel"><option value="">Todos</option>${pels.map(p=>`<option value="${p.id}" ${ui.cortesPel===p.id?'selected':''}>${esc(p.nombre)}${!scopeSuc()?' · '+esc(sucName(p.sucursal_id)):''}</option>`).join('')}</select></div>
    </div>
    ${cajaCard(cs, ui.cortesPeriodo==='hoy' ? 'Corte de caja · hoy' : 'Cobrado por forma de pago')}
    <div class="grid g4" style="margin-bottom:12px">${kpi('Cortes', st.n, '')}${kpi('Ingresos (sin propinas)', money(st.ing), '')}${kpi('Ticket promedio', money(st.ticket), '')}</div>
    <div class="tbl-wrap"><table><thead><tr><th>Fecha</th><th>Cliente</th><th>Servicio / corte</th><th>Peluquero</th><th class="num">Precio</th><th class="num">Al peluquero</th></tr></thead><tbody>
      ${cs.length? cs.map(c=>`<tr class="click" data-cliente="${c.cliente_id}"><td class="small">${fmtShort(c.fecha)}<div class="tiny">${c.hora}</div></td><td><b>${esc(cliById(c.cliente_id)?.nombre||'—')}</b></td><td class="small">${esc(c.servicio)}<div class="tiny">${esc(c.descripcion)}</div></td><td class="small">${esc(pelName(c.peluquero_id))}${!scopeSuc()?`<div class="tiny">${esc(sucName(c.sucursal_id))}</div>`:''}</td><td class="num">${c.gratis?'<span class="tag ok">🎁 Gratis</span>':money(c.precio)}<div class="tiny">${c.gratis?'':metName(c.metodo)}${c.propina?' · +'+money(c.propina)+' prop.':''}</div></td><td class="num">${money(c.comision+(c.propina||0))}<div class="tiny">${esc(c.esquema)}</div></td></tr>`).join('') : '<tr><td colspan="6" class="empty">No hay cortes en este periodo.</td></tr>'}
    </tbody></table></div>
  </div>`;
}
function cajaCard(cs, titulo){
  const por = METODOS.map(([k,l])=>{ const x = cs.filter(c=>(c.metodo||'efectivo')===k); return {l, n:x.length, monto:x.reduce((a,c)=>a+c.precio+(c.propina||0),0)}; });
  const prop = cs.reduce((a,c)=>a+(c.propina||0),0); const total = por.reduce((a,x)=>a+x.monto,0);
  return `<div class="card" style="margin-bottom:14px"><div class="section-h"><h3 style="margin:0">${titulo}</h3><span class="small muted">Incluye propinas: ${money(prop)}</span></div>
    <div class="grid g4">${por.map(x=>kpi(x.l, money(x.monto), `${x.n} cobro${x.n===1?'':'s'}`)).join('')}${kpi('Total cobrado', money(total), `${cs.length} cortes`)}</div>
    <p class="tiny" style="margin:10px 0 0">El efectivo es lo que debe haber en caja al cerrar, antes de entregar propinas.</p></div>`;
}

// ---------- pagos ----------
const tipoAj = t => ({adelanto:'Adelanto', descuento:'Descuento', bono:'Bono'})[t] || t;
function resumenPago(p, rg){
  const c = S.db.cortes.filter(x=>x.peluquero_id===p.id && enRango(x, rg));
  const ajustes = S.db.ajustes.filter(a=>a.peluquero_id===p.id && a.fecha>=rg[0] && a.fecha<=rg[1]);
  const com = c.reduce((a,x)=>a+x.comision,0), prop = c.reduce((a,x)=>a+(x.propina||0),0), aj = ajustes.reduce((a,x)=>a+x.monto,0);
  const pagado = S.db.pagos.find(x=>x.peluquero_id===p.id && x.desde===rg[0] && x.hasta===rg[1]);
  return {p, c, ajustes, n:c.length, ing:c.reduce((a,x)=>a+x.precio,0), com, prop, aj, total:com+prop+aj, pagado};
}
function pagosView(){
  const rg = rango(ui.periodo); const op = puedeOperar();
  const filas = S.db.peluqueros.filter(inScope).map(p=>resumenPago(p, rg)).filter(f=>f.p.activo || f.n || f.ajustes.length);
  const tot = filas.reduce((a,f)=>({n:a.n+f.n, ing:a.ing+f.ing, total:a.total+f.total, pendiente:a.pendiente+(f.pagado?Math.max(0,f.total-f.pagado.monto):f.total)}), {n:0,ing:0,total:0,pendiente:0});
  const periodos = [['semana','Esta semana'],['semana_ant','Semana pasada'],['quincena','Esta quincena'],['mes','Este mes'],['mes_ant','Mes pasado']];
  const estado = f => {
    if (!f.pagado) return f.total>0 ? (op ? `<button class="btn primary sm" data-act="pagar" data-id="${f.p.id}">Marcar pagado</button>` : '<span class="tag gray">Pendiente</span>') : '<span class="tiny">Nada que pagar</span>';
    const dif = f.total - f.pagado.monto;
    return `<span class="status-paid"><span class="tag ok">✓ Pagado ${fmtShort(f.pagado.fecha)}</span>${dif>0?`<span class="tag warn">Faltan ${money(dif)}</span>`:''}</span>`;
  };
  return header('Pagos a peluqueros', `${rg[2]} · ${fmtDate(rg[0])} al ${fmtDate(rg[1])}`) + `
  <div class="card">
    <div class="section-h"><div class="seg" style="flex-wrap:wrap">${periodos.map(([k,l])=>`<button class="${ui.periodo===k?'on':''}" data-periodo="${k}">${l}</button>`).join('')}</div>
      <button class="btn" data-act="copiar-pagos">Copiar resumen</button></div>
    <div class="grid g4" style="margin-bottom:14px">${kpi('Cortes', tot.n,'')}${kpi('Vendido', money(tot.ing),'sin propinas')}${kpi('Total a peluqueros', money(tot.total),'comisión + propinas + ajustes')}${kpi('Pendiente de pagar', money(tot.pendiente), tot.pendiente? 'falta liquidar':'todo pagado ✓')}</div>
    <div class="tbl-wrap"><table><thead><tr><th>Peluquero</th><th class="num">Cortes</th><th class="num">Comisión</th><th class="num">Propinas</th><th class="num">Ajustes</th><th class="num">Total</th><th class="num">Estado</th><th></th></tr></thead><tbody>
    ${filas.length ? filas.map(f=>`<tr><td><b>${esc(f.p.nombre)}</b><div class="tiny">${esqTxt(f.p)}${!scopeSuc()?' · '+esc(sucName(f.p.sucursal_id)):''}</div></td>
      <td class="num">${f.n}<div class="tiny">${money(f.ing)}</div></td><td class="num">${money(f.com)}</td><td class="num">${money(f.prop)}</td>
      <td class="num" style="color:${f.aj<0?'var(--accent)':'inherit'}">${f.aj?money(f.aj):'—'}</td><td class="num"><b>${money(f.total)}</b></td>
      <td class="num">${estado(f)}</td><td class="num"><button class="btn sm" data-act="detalle-pago" data-id="${f.p.id}">${ui.pagoAbierto===f.p.id?'Cerrar':'Detalle'}</button></td></tr>
      ${ui.pagoAbierto===f.p.id ? `<tr><td colspan="8" style="background:#faf5ec;padding:14px">
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
          ${op?`<button class="btn sm" data-act="ajuste" data-id="${f.p.id}">+ Adelanto / descuento / bono</button>`:''}
          <button class="btn sm" data-act="recibo" data-id="${f.p.id}">Ver recibo</button>
          ${op && f.pagado?`<button class="btn ghost sm" data-act="despagar" data-id="${f.pagado.id}">Deshacer pago</button>`:''}
        </div>
        ${f.ajustes.length?`<div class="small" style="font-weight:700;margin-bottom:4px">Ajustes</div><table style="margin-bottom:10px"><tbody>${f.ajustes.map(a=>`<tr><td class="small">${fmtShort(a.fecha)}</td><td class="small">${esc(tipoAj(a.tipo))} · ${esc(a.concepto||'')}</td><td class="num small" style="color:${a.monto<0?'var(--accent)':'var(--ok)'}">${money(a.monto)}</td><td class="num">${op?`<button class="btn ghost sm" data-act="borrar-ajuste" data-id="${a.id}">quitar</button>`:''}</td></tr>`).join('')}</tbody></table>`:''}
        <div class="small" style="font-weight:700;margin-bottom:4px">Cortes (${f.n})</div>
        <table><tbody>${f.c.slice().sort((a,b)=>(a.fecha+a.hora).localeCompare(b.fecha+b.hora)).map(x=>`<tr><td class="small">${fmtShort(x.fecha)} ${x.hora}</td><td class="small">${esc(cliById(x.cliente_id)?.nombre||'')}</td><td class="small">${esc(x.servicio)}</td><td class="num small">${money(x.precio)}</td><td class="num small">${money(x.comision)} <span class="tiny">(${esc(x.esquema)})</span>${x.propina?`<div class="tiny">+ ${money(x.propina)} propina</div>`:''}</td></tr>`).join('') || '<tr><td class="empty">Sin cortes</td></tr>'}</tbody></table>
      </td></tr>`:''}`).join('') : '<tr><td colspan="8" class="empty">No hay peluqueros registrados.</td></tr>'}
    </tbody></table></div>
    <p class="tiny" style="margin-top:12px">La comisión de cada corte se calcula con el esquema que tenía el peluquero ese día. Las propinas van completas al peluquero. Adelantos y descuentos se restan; los bonos se suman.</p>
  </div>`;
}
function textoRecibo(f, rg){
  return `RECIBO DE PAGO · ${cfgDe(f.p.sucursal_id).negocio} ${sucName(f.p.sucursal_id)}
Peluquero: ${f.p.nombre}
Periodo: ${fmtDate(rg[0])} al ${fmtDate(rg[1])}
----------------------------------
Cortes realizados: ${f.n} (vendido ${money(f.ing)})
Comisión (${esqTxt(f.p)}): ${money(f.com)}${f.c.some(x=>x.gratis)?`
  · incluye ${f.c.filter(x=>x.gratis).length} corte(s) gratis de tarjeta: ${money(f.c.filter(x=>x.gratis).reduce((a,x)=>a+x.comision,0))}`:''}
Propinas: ${money(f.prop)}
${f.ajustes.map(a=>`${tipoAj(a.tipo)} ${fmtShort(a.fecha)}${a.concepto?' ('+a.concepto+')':''}: ${money(a.monto)}`).join('\n')}${f.ajustes.length?'\n':''}----------------------------------
TOTAL A PAGAR: ${money(f.total)}
${f.pagado?`Pagado el ${fmtDate(f.pagado.fecha)}: ${money(f.pagado.monto)}`:'Pendiente de pago'}`;
}

// ---------- WhatsApp (solo encargados) ----------
function mensajesView(){
  const cs = cumpleanos(); const rs = recordatorios(); const cfg = cfgDe(S.perfil.sucursal_id);
  const recPend = rs.filter(x=>!x.proximo && !x.enviado && x.dias<120), recProx = rs.filter(x=>x.proximo && !x.enviado), recEnv = rs.filter(x=>x.enviado), inactivos = rs.filter(x=>!x.proximo && !x.enviado && x.dias>=120);
  const av = avisosGratis(); const avPend = av.filter(x=>!x.enviado);
  const tabs = [['cumple',`🎂 Cumpleaños (${cs.length})`],['recordatorio',`💈 Recordatorios (${recPend.length})`], ...(lealtadOn()?[['gratis',`🎁 Corte gratis (${avPend.length})`]]:[]), ...(agendaOn()?[['citas',`📅 Citas (${(a=>a.antes.length+a.hoy.length)(avisosCitas())})`]]:[]), ['plantillas','⚙️ Mensajes']];
  const item = (x, tipo, fecha) => `<div class="msg">
      <div><b>${esc(x.cliente.nombre)}</b>${tagGratis(x.cliente)} <span class="small muted">· ${fmtPhone(x.cliente.telefono)}</span>
        <div class="small">${tipo==='gratis' ? `<span class="tag ok">Completó su tarjeta</span>${x.ult?` último corte ${fmtShort(x.ult.fecha)} con ${esc(pelName(x.ult.peluquero_id))}`:''}` : tipo==='cumple' ? (x.en===0?'<span class="tag red">Hoy</span>':`<span class="tag gray">en ${x.en} día${x.en>1?'s':''} · ${fmtShort(x.fecha)}</span>`)+` cumple ${x.cumple} años` : `<span class="tag ${x.proximo?'gray':'warn'}">${x.dias} días sin venir</span> último: ${esc(x.ult.servicio)} con ${esc(pelName(x.ult.peluquero_id))}`}</div>
        <div class="bubble">${esc(x.texto)}</div></div>
      <div class="msg-actions">${x.enviado ? `<span class="tag ok">✓ Enviado</span>` : `<a class="btn wa sm" href="${waLink(x.cliente.telefono, x.texto)}" target="_blank" rel="noopener" data-send="${x.cliente.id}" data-tipo="${tipo}" data-fecha="${fecha||''}">Enviar por WhatsApp</a><button class="btn sm" data-mark="${x.cliente.id}" data-tipo="${tipo}" data-fecha="${fecha||''}">Marcar enviado</button>`}</div>
    </div>`;
  let body;
  if (ui.msgTab==='citas' && agendaOn()){
    body = avisosCitasHtml();
  } else if (ui.msgTab==='gratis' && lealtadOn()){
    body = `<div class="card"><h3>Avisarles que su próximo corte es gratis</h3>${avPend.length? avPend.map(x=>item(x,'gratis')).join('') : '<div class="empty">No hay avisos pendientes 👌</div>'}</div>
      ${av.length-avPend.length?`<div class="card section"><h3>Ya avisados (aún no usan su corte gratis)</h3>${av.filter(x=>x.enviado).map(x=>`<div class="msg"><div><b>${esc(x.cliente.nombre)}</b> <span class="small muted">· avisado ${fmtShort(x.enviado.fecha)}</span></div><div class="msg-actions"><span class="tag ok">✓ Enviado</span></div></div>`).join('')}</div>`:''}`;
  } else if (ui.msgTab==='cumple'){
    body = `<div class="card">${cs.length? cs.map(x=>item(x,'cumple',x.fecha)).join('') : '<div class="empty">Nadie cumple años en los próximos 7 días.</div>'}</div>`;
  } else if (ui.msgTab==='recordatorio'){
    body = `<div class="card"><h3>Por enviar · ${cfg.dias_recordatorio}+ días sin corte</h3>${recPend.length? recPend.map(x=>item(x,'recordatorio')).join('') : '<div class="empty">Todo al día 👌</div>'}</div>
      ${recProx.length?`<div class="card section"><h3>Próximos (les toca en 1 a 3 días)</h3>${recProx.map(x=>item(x,'recordatorio')).join('')}</div>`:''}
      ${recEnv.length?`<div class="card section"><h3>Ya se les envió recordatorio (no han regresado)</h3>${recEnv.map(x=>`<div class="msg"><div><b>${esc(x.cliente.nombre)}</b> <span class="small muted">· ${x.dias} días sin venir · enviado ${fmtShort(x.enviado.fecha)}</span></div><div class="msg-actions"><span class="tag ok">✓ Enviado</span></div></div>`).join('')}</div>`:''}
      ${inactivos.length?`<div class="card section"><h3>Clientes inactivos (+120 días)</h3><p class="small muted">No aparecen como pendientes. Puedes escribirles a mano si quieres recuperarlos.</p>${inactivos.map(x=>`<div class="small" style="padding:4px 0">${esc(x.cliente.nombre)} · ${x.dias} días · <a href="${waLink(x.cliente.telefono)}" target="_blank" rel="noopener">WhatsApp</a></div>`).join('')}</div>`:''}`;
  } else {
    body = `<div class="card">
      <div class="field"><label>Nombre del negocio</label><input type="text" id="cfg-negocio" value="${esc(cfg.negocio)}"></div>
      <div class="field"><label>Mensaje de cumpleaños</label><textarea id="cfg-cumple" rows="4">${esc(cfg.plantilla_cumple)}</textarea></div>
      <div class="field"><label>Mensaje de recordatorio</label><textarea id="cfg-rec" rows="4">${esc(cfg.plantilla_recordatorio)}</textarea></div>
      ${'plantilla_gratis' in cfg ? `<div class="field"><label>Aviso de corte gratis (cuando completa su tarjeta)</label><textarea id="cfg-gratis" rows="3">${esc(cfg.plantilla_gratis)}</textarea></div>` : ''}
      ${'plantilla_cita_antes' in cfg ? `<div class="field"><label>Recordatorio de cita · un día antes</label><textarea id="cfg-cita-antes" rows="3">${esc(cfg.plantilla_cita_antes)}</textarea></div>
        <div class="field"><label>Recordatorio de cita · el mismo día</label><textarea id="cfg-cita-hoy" rows="3">${esc(cfg.plantilla_cita_hoy)}</textarea></div>` : ''}
      ${'plantilla_cita_confirmacion' in cfg ? `<div class="field"><label>Confirmación al apartar una cita</label><textarea id="cfg-cita-conf" rows="3">${esc(cfg.plantilla_cita_confirmacion)}</textarea></div>` : ''}
      <div class="field" style="max-width:280px"><label>Enviar recordatorio a los … días del último corte</label><input type="number" min="7" max="90" id="cfg-dias" value="${cfg.dias_recordatorio}"></div>
      <p class="tiny">Variables: {nombre} {nombre_completo} {sucursal} {negocio} {peluquero} {dias} {ultimo_corte}${lealtadOn()?' {sellos} {faltan} (sellos de su tarjeta y cuántos le faltan para el corte gratis)':''}${agendaOn()?' {agenda} (enlace para que aparte su cita). En los mensajes de citas: {fecha} {hora} {servicio} {peluquero}':''}</p>
      <div class="err" id="cfg-err"></div>
      <div class="modal-f"><button class="btn primary" data-act="guardar-cfg">Guardar</button></div>
    </div>`;
  }
  return header('WhatsApp', 'Felicitaciones de cumpleaños y recordatorios para volver') + `
    <div class="info" style="margin-bottom:14px">Toca <b>Enviar por WhatsApp</b>: se abre WhatsApp con el mensaje ya escrito, solo das enviar. Queda marcado para no repetirlo.</div>
    <div class="seg" style="margin-bottom:14px;flex-wrap:wrap">${tabs.map(([k,l])=>`<button class="${ui.msgTab===k?'on':''}" data-msgtab="${k}">${l}</button>`).join('')}</div>
    ${body}`;
}

// ---------- equipo y precios ----------
function equipoView(){
  const sucs = scopeSuc() ? [scopeSuc()] : S.db.sucursales.map(s=>s.id); const op = puedeOperar(); const mes = rango('mes');
  return header('Equipo y precios', op ? 'Tus peluqueros, su forma de pago y la lista de precios' : 'Consulta. Los cambios los hace cada encargado y quedan en la bitácora.') + `
  ${op?'<div class="readonly-note">Los cambios de comisiones y precios quedan registrados y el dueño los puede consultar.</div>':''}
  <div class="grid g2">
    ${sucs.map(s=>`<div class="card"><div class="section-h"><h3 style="margin:0">Peluqueros · ${esc(sucName(s))}</h3>${op?`<button class="btn sm" data-act="nuevo-pel">+ Peluquero</button>`:''}</div>
      ${S.db.peluqueros.filter(p=>p.sucursal_id===s).length ? `<table><tbody>${S.db.peluqueros.filter(p=>p.sucursal_id===s).map(p=>{ const n = S.db.cortes.filter(c=>c.peluquero_id===p.id && enRango(c,mes)).length; return `<tr><td><b>${esc(p.nombre)}</b> ${p.activo?'':'<span class="tag gray">inactivo</span>'}<div class="tiny">${n} cortes este mes${agendaOn() && (p.descanso||[]).length ? ' · descansa '+p.descanso.slice().sort((a,b)=>((a+6)%7)-((b+6)%7)).map(d=>DIAS_C[d]).join(', ') : ''}</div></td><td><span class="tag ${p.esquema==='fijo'?'warn':''}">${esqTxt(p)}</span></td><td class="num">${op?`<button class="btn sm" data-act="editar-pel" data-id="${p.id}">Editar</button>`:''}</td></tr>`;}).join('')}</tbody></table>` : '<div class="empty">Sin peluqueros todavía.</div>'}
    </div>
    <div class="card"><div class="section-h"><h3 style="margin:0">Precios · ${esc(sucName(s))}</h3>${op?'<button class="btn sm" data-act="nuevo-serv">+ Servicio</button>':''}</div>
      <table><tbody>${S.db.servicios.filter(x=>x.sucursal_id===s).map(x=>`<tr><td>${esc(x.nombre)} ${x.activo?'':'<span class="tag gray">oculto</span>'}${lealtadOn() && x.da_sello===false?' <span class="tag gray">sin sello</span>':''}${agendaOn()?`<div class="tiny">${x.duracion_min} min en la agenda</div>`:''}</td><td class="num"><b>${money(x.precio)}</b></td><td class="num">${op?`<button class="btn sm" data-act="editar-serv" data-id="${x.id}">Editar</button>`:''}</td></tr>`).join('')}</tbody></table>
    </div>
    ${agendaOn() ? horarioCard(s, op) : ''}
    ${lealtadOn()?(()=>{ const t = tarjeta(s); return `<div class="card"><div class="section-h"><h3 style="margin:0">Tarjeta de lealtad · ${esc(sucName(s))}</h3>${op?'<button class="btn sm" data-act="editar-tarjeta">Editar</button>':''}</div>
      <div class="sellos" style="margin:4px 0 10px">${[...Array(t.n)].map(()=>'<span class="sello on">✂</span>').join('')}<span class="sello regalo on">🎁</span></div>
      <div class="small">Con <b>${t.n}</b> cortes pagados que dan sello, el siguiente es <b>gratis</b>.</div>
      <div class="small">Por cada corte gratis se le pagan <b>${money(t.pago)}</b> al peluquero que lo hace.</div>
      <div class="tiny" style="margin-top:6px">Los servicios marcados "sin sello" no suman a la tarjeta.</div></div>`; })():''}`).join('')}
  </div>`;
}

// ---------- bitácora (dueño) ----------
function describir(b){
  const A = b.antes || {}, D = b.despues || {}; const pel = id => esc(pelName(id));
  const esq = x => x.esquema==='fijo' ? `${money(x.valor)} fijo` : `${Number(x.valor)}%`;
  switch(b.tabla){
    case 'peluqueros':
      if (b.accion==='insert') return [`Agregó al peluquero <b>${esc(D.nombre)}</b> con ${esq(D)}`, ''];
      if (b.accion==='delete') return [`Eliminó al peluquero ${esc(A.nombre)}`, 'red'];
      if (A.esquema!==D.esquema || Number(A.valor)!==Number(D.valor)) return [`Cambió el pago de <b>${esc(D.nombre)}</b>: ${esq(A)} → <b>${esq(D)}</b>`, 'red'];
      if (A.activo!==D.activo) return [`${D.activo?'Reactivó':'Desactivó'} a ${esc(D.nombre)}`, 'warn'];
      return [`Editó los datos de ${esc(D.nombre)}`, ''];
    case 'servicios':
      if (b.accion==='insert') return [`Agregó el servicio <b>${esc(D.nombre)}</b> a ${money(D.precio)}`, ''];
      if (b.accion==='delete') return [`Eliminó el servicio ${esc(A.nombre)}`, 'warn'];
      if (Number(A.precio)!==Number(D.precio)) return [`Cambió el precio de <b>${esc(D.nombre)}</b>: ${money(A.precio)} → <b>${money(D.precio)}</b>`, 'warn'];
      if (A.da_sello!==undefined && A.da_sello!==D.da_sello) return [`<b>${esc(D.nombre)}</b> ${D.da_sello?'ahora da sello':'ya no da sello'} en la tarjeta de lealtad`, 'warn'];
      return [`Editó el servicio ${esc(D.nombre)}${A.activo!==D.activo?(D.activo?' (visible)':' (oculto)'):''}`, ''];
    case 'pagos':
      if (b.accion==='insert') return [`Pagó <b>${money(D.monto)}</b> a ${pel(D.peluquero_id)} (${fmtShort(D.desde)} al ${fmtShort(D.hasta)})`, 'ok'];
      if (b.accion==='delete') return [`Deshizo el pago de ${money(A.monto)} a ${pel(A.peluquero_id)} (${fmtShort(A.desde)} al ${fmtShort(A.hasta)})`, 'red'];
      return ['Modificó un pago', 'warn'];
    case 'ajustes':
      if (b.accion==='insert') return [`${tipoAj(D.tipo)} de <b>${money(Math.abs(D.monto))}</b> a ${pel(D.peluquero_id)}${D.concepto?' · '+esc(D.concepto):''}`, D.tipo==='bono'?'warn':''];
      if (b.accion==='delete') return [`Quitó un ${tipoAj(A.tipo).toLowerCase()} de ${money(Math.abs(A.monto))} a ${pel(A.peluquero_id)}`, 'warn'];
      return ['Modificó un ajuste', 'warn'];
    case 'clientes':
      if (b.accion==='insert') return [`Registró a <b>${esc(D.nombre)}</b> con <b>${D.sellos_iniciales} sello${D.sellos_iniciales==1?'':'s'}</b> de su tarjeta de papel`, 'warn'];
      return [`Cambió los sellos de papel de <b>${esc(D.nombre)}</b>: ${Number(A.sellos_iniciales)||0} → <b>${Number(D.sellos_iniciales)||0}</b>`, 'red'];
    case 'config':
      if (A.sellos_para_gratis!==undefined && (Number(A.sellos_para_gratis)!==Number(D.sellos_para_gratis) || Number(A.pago_corte_gratis)!==Number(D.pago_corte_gratis)))
        return [`Cambió la tarjeta de lealtad: ${Number(A.sellos_para_gratis)} → <b>${Number(D.sellos_para_gratis)}</b> cortes para el gratis · pago por corte gratis ${money(A.pago_corte_gratis)} → <b>${money(D.pago_corte_gratis)}</b>`, 'red'];
      return [`Cambió ${Number(A.dias_recordatorio)!==Number(D.dias_recordatorio)?`los días del recordatorio (${A.dias_recordatorio} → ${D.dias_recordatorio})`:'los mensajes de WhatsApp'}`, ''];
    case 'cortes':
      if (b.accion==='insert') return [`🎁 Dio un <b>corte gratis</b> de tarjeta a ${esc(cliById(D.cliente_id)?.nombre||'un cliente')} con ${pel(D.peluquero_id)} (se le pagan ${money(D.comision)})`, ''];
      if (b.accion==='delete' && A.gratis) return [`Eliminó un <b>corte gratis</b> del ${fmtShort(A.fecha)} · ${esc(cliById(A.cliente_id)?.nombre||'cliente')} (los sellos regresan a su tarjeta)`, 'red'];
      if (b.accion==='delete') return [`Eliminó un corte de <b>${money(A.precio)}</b> del ${fmtShort(A.fecha)} · ${esc(cliById(A.cliente_id)?.nombre||'cliente')} con ${pel(A.peluquero_id)}`, 'red'];
      return [`Modificó un corte del ${fmtShort(D.fecha)} (${money(A.precio)} → ${money(D.precio)})`, 'red'];
  }
  return [`${b.accion} en ${b.tabla}`, ''];
}
function bitacoraView(){
  const head = header('Bitácora', 'Cambios hechos por los encargados: comisiones, precios, pagos, ajustes y cortes eliminados');
  if (!ui.bitacora) return head + `<div class="card">${cargandoView('Cargando bitácora…')}</div>`;
  let rows = ui.bitacora.filter(inScope).map(b=>({b, d:describir(b)}));
  if (ui.bitFiltro==='sensibles') rows = rows.filter(x=>x.d[1]==='red' || x.d[1]==='warn');
  return head + `<div class="card">
    <div class="section-h"><div class="seg">${[['todo','Todo'],['sensibles','Solo cambios sensibles']].map(([k,l])=>`<button class="${ui.bitFiltro===k?'on':''}" data-bitf="${k}">${l}</button>`).join('')}</div>
      <button class="btn sm" data-act="recargar-bitacora">Actualizar</button></div>
    ${rows.length? rows.map(({b,d})=>`<div class="log"><div class="when">${fmtTs(b.creado)}</div><div>${d[0]}<div class="tiny">${esc(b.usuario_nombre||'—')} · Sucursal ${esc(sucName(b.sucursal_id))}</div></div><div>${d[1]==='red'?'<span class="tag red">revisar</span>':d[1]==='warn'?'<span class="tag warn">cambio</span>':''}</div></div>`).join('') : '<div class="empty">Sin movimientos registrados.</div>'}
  </div>`;
}
async function cargarBitacora(){ try { ui.bitacora = await api.bitacora(); } catch(e){ ui.bitacora = []; toast(api.traducirError(e)); } if (ui.view==='bitacora') render(); }

// ---------- modales ----------
function openModal(title, body, onMount){
  $('#modal-root').innerHTML = `<div class="overlay" data-overlay><div class="modal" role="dialog" aria-modal="true"><div class="modal-h"><h2>${title}</h2><button class="btn ghost" data-act="cerrar">✕</button></div>${body}</div></div>`;
  onMount && onMount($('#modal-root .modal'));
  const f = $('#modal-root input:not([type=hidden]), #modal-root select, #modal-root textarea'); f && f.focus();
}
function closeModal(){ $('#modal-root').innerHTML=''; }
function toast(t){ const el = document.createElement('div'); el.className='toast'; el.textContent=t; document.body.appendChild(el); setTimeout(()=>el.remove(), 2800); }
function confirmar(html, onOk){
  openModal('¿Confirmas?', `<p>${html}</p><div class="err" id="cf-err"></div><div class="modal-f"><button class="btn" data-act="cerrar">Cancelar</button><button class="btn primary" id="ok">Sí, continuar</button></div>`,
    m=>{ $('#ok',m).onclick = () => guardarCon($('#ok',m), $('#cf-err',m), async()=>{ await onOk(); closeModal(); }); });
}
// Ejecuta una acción que guarda en la base de datos, mostrando errores en el modal
async function guardarCon(btn, errEl, fn, okMsg){
  btn && btn.classList.add('busy'); errEl && (errEl.textContent = '');
  try { await fn(); okMsg && toast(okMsg); render(); }
  catch(e){ const m = api.traducirError(e); if (errEl) errEl.textContent = m; else toast(m); }
  finally { btn && btn.classList.remove('busy'); }
}
const reemplazar = (tabla, fila, llave='id') => { const i = S.db[tabla].findIndex(x=>x[llave]===fila[llave]); if (i>=0) S.db[tabla][i] = fila; else S.db[tabla].push(fila); };

function modalCliente(c, opts={}){
  const edit = !!c; c = c || {nombre:'', nacimiento:'', telefono:'', notas:'', ...(opts.preset||{})};
  openModal(opts.titulo || (edit?'Editar cliente':'Nuevo cliente'), `${opts.aviso?`<div class="info" style="margin-bottom:12px">${opts.aviso}</div>`:''}
    <div class="field"><label>Nombre completo</label><input type="text" id="f-nombre" value="${esc(c.nombre)}" placeholder="Ej. Juan Pérez López"></div>
    <div class="row"><div class="field"><label>Fecha de nacimiento</label><input type="date" id="f-nac" value="${c.nacimiento}" max="${hoyKey()}"></div>
    <div class="field"><label>WhatsApp (10 dígitos)</label><input type="tel" id="f-tel" value="${esc(c.telefono)}" placeholder="55 1234 5678" inputmode="numeric"></div></div>
    <div class="field"><label>Notas (opcional)</label><input type="text" id="f-notas" value="${esc(c.notas)}" placeholder="Alergias, preferencias, remolinos…"></div>
    <div class="err" id="f-err"></div>
    <div class="modal-f"><button class="btn" data-act="cerrar">Cancelar</button><button class="btn primary" id="f-save">${edit?'Guardar':'Dar de alta'}</button></div>`,
  m=>{ $('#f-save',m).onclick=()=>{
      const nombre = $('#f-nombre').value.trim().replace(/\s+/g,' '); const nac = $('#f-nac').value; const tel = $('#f-tel').value.replace(/\D/g,'').replace(/^52(?=\d{10}$)/,'');
      const err = !nombre || nombre.split(' ').length<2 ? 'Escribe nombre y al menos un apellido.' : !nac ? 'Falta la fecha de nacimiento.' : nac>hoyKey() ? 'La fecha de nacimiento no puede ser futura.' : tel.length!==10 ? 'El WhatsApp debe tener 10 dígitos.' :
        S.db.clientes.some(x=>x.telefono===tel && x.id!==c.id) ? 'Ya hay un cliente con ese número.' : '';
      if (err){ $('#f-err').textContent = err; return; }
      const data = {nombre, nacimiento:nac, telefono:tel, notas:$('#f-notas').value.trim()};
      guardarCon($('#f-save'), $('#f-err'), async()=>{
        if (edit) reemplazar('clientes', await api.editar('clientes', c.id, data));
        else { const n = await api.crear('clientes', {...data, sucursal_id:S.perfil.sucursal_id}); S.db.clientes.push(n); ui.hist[n.id]=[];
          if (lealtadOn()) S.db.sellos[n.id] = 0;
          if (opts.onSaved){ closeModal(); opts.onSaved(n); return; }
          ui.view='clientes'; ui.clienteId=n.id; }
        closeModal();
      }, edit?'Cliente actualizado':'Cliente dado de alta');
  }; });
}

function modalCorte(clienteId, repetir, opts={}){
  let selected = clienteId ? cliById(clienteId) : null;
  const prev = repetir && selected ? cortesDe(selected.id)[0] : null;
  const misPel = S.db.peluqueros.filter(p=>p.activo && p.sucursal_id===S.perfil.sucursal_id);
  const misServ = S.db.servicios.filter(s=>s.activo && s.sucursal_id===S.perfil.sucursal_id);
  if (!misPel.length || !misServ.length){ toast('Primero da de alta peluqueros y precios en "Equipo y precios".'); ui.view='equipo'; render(); return; }
  const s0 = (opts.servicio_id && misServ.find(s=>s.id===opts.servicio_id)) || (prev && misServ.find(s=>s.id===prev.servicio_id)) || misServ[0];
  const pel0 = opts.peluquero_id || prev?.peluquero_id;
  openModal(opts.citaId ? 'Registrar corte de la cita' : repetir?'Repetir corte':'Registrar corte', `
    <div class="field"><label>Cliente</label><div id="cli-box"></div><div id="k-leal"></div></div>
    <div class="row"><div class="field"><label>Peluquero</label><select id="k-pel">${misPel.map(p=>`<option value="${p.id}" ${pel0===p.id?'selected':''}>${esc(p.nombre)}</option>`).join('')}</select></div>
      <div class="field"><label>Servicio</label><select id="k-serv">${misServ.map(s=>`<option value="${s.id}" ${s.id===s0.id?'selected':''}>${esc(s.nombre)} · ${money(s.precio)}</option>`).join('')}</select></div></div>
    <div class="field"><label>¿Qué corte se hizo? (para la próxima)</label>
      <div class="chips" id="k-chips">${CHIPS.map(c=>`<button type="button" class="chip">${esc(c)}</button>`).join('')}</div>
      <textarea id="k-desc" placeholder="Toca los botones de arriba o escribe. Ej. Fade bajo #0, tijera arriba 4 cm">${esc(prev?.descripcion||'')}</textarea></div>
    <div class="row"><div class="field"><label>Precio cobrado</label><input type="number" id="k-precio" min="0" value="${s0.precio}"></div>
      <div class="field"><label>Propina (completa al peluquero)</label><input type="number" id="k-prop" min="0" value="0"></div></div>
    <div class="row"><div class="field" style="flex:2"><label>Forma de pago</label><div class="seg" id="k-met" style="width:max-content;max-width:100%">${METODOS.map(([k,l],i)=>`<button type="button" data-m="${k}" class="${i===0?'on':''}">${l}</button>`).join('')}</div></div>
      <div class="field"><label>Fecha</label><input type="date" id="k-fecha" value="${hoyKey()}" max="${hoyKey()}"></div></div>
    <div class="small muted" id="k-com"></div>
    <div class="err" id="k-err"></div>
    <div class="modal-f"><button class="btn" data-act="cerrar">Cancelar</button><button class="btn primary" id="k-save">Guardar corte</button></div>`,
  m=>{
    const box = $('#cli-box', m); let metodo = 'efectivo'; let gratis = false; let autoGratis = null;
    const updCom = () => { const p = misPel.find(x=>x.id===$('#k-pel').value); const pr = Number($('#k-precio').value)||0; const pp = Number($('#k-prop').value)||0;
      if (p && gratis){ const pago = tarjeta(S.perfil.sucursal_id).pago;
        $('#k-com').innerHTML = `🎁 <b>Corte gratis.</b> Le toca a ${esc(firstName(p.nombre))}: <b>${money(pago+pp)}</b> (${money(pago)} por corte gratis${pp?' + propina':''}) · <b>Cobrar ${money(pp)}</b>`; return; }
      $('#k-com').innerHTML = p ? `Le toca a ${esc(firstName(p.nombre))}: <b>${money(comisionDe(p, pr)+pp)}</b> (${p.esquema==='fijo'? money(p.valor)+' fijo':Number(p.valor)+'%'}${pp?' + propina':''}) · Queda a la sucursal: <b>${money(pr-comisionDe(p,pr))}</b> · <b>Cobrar ${money(pr+pp)}</b>` : ''; };
    // Tarjeta de lealtad del cliente seleccionado
    const drawLeal = () => {
      const el = $('#k-leal'); if (!el) return;
      if (!lealtadOn() || !selected){ el.innerHTML=''; if (gratis){ gratis=false; setGratis(false); } return; }
      const {n} = tarjeta(selected.sucursal_id); const s = sellosDe(selected.id); const sv = misServ.find(x=>x.id===$('#k-serv').value);
      if (s >= n){
        // Se aplica solo la primera vez que se elige a este cliente
        if (autoGratis !== selected.id){ autoGratis = selected.id; if (!gratis) setGratis(true); }
        el.innerHTML = `<div class="gift-alert">🎁 <b>¡Este es su ${n+1}º corte: es GRATIS!</b><div class="tiny">Completó su tarjeta de ${n} cortes. El precio ya está en $0.</div></div>
          <div style="display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap"><input type="checkbox" id="k-gratis" ${gratis?'checked':''} style="width:16px;height:16px;margin:0">
            <span class="small" style="font-weight:600">Aplicar corte gratis</span><span class="tiny">· desmárcalo solo si el cliente prefiere usarlo en otra visita</span></div>`;
        $('#k-gratis').onchange = e => { setGratis(e.target.checked); $('#k-leal .gift-alert').style.opacity = e.target.checked ? 1 : .45; };
      } else {
        if (gratis) setGratis(false);
        el.innerHTML = `<div class="tiny" style="margin-top:6px">Tarjeta: <b>${s}/${n}</b> sellos · ${sv && sv.da_sello===false ? 'este servicio no da sello' : `con este corte llevará <b>${s+1}/${n}</b>${s+1>=n?' y la próxima vez su corte es gratis 🎁':''}`}</div>`;
      }
    };
    const setGratis = on => {
      gratis = on; const pr = $('#k-precio');
      if (on){ pr.dataset.antes = pr.value; pr.value = 0; pr.disabled = true; }
      else { pr.disabled = false; if (pr.dataset.antes !== undefined){ pr.value = pr.dataset.antes; delete pr.dataset.antes; } }
      updCom();
    };
    const drawCli = () => {
      if (selected){
        const u = cortesDe(selected.id)[0];
        box.innerHTML = `<div class="picked"><div><b>${esc(selected.nombre)}</b><div class="tiny">${u?'Último: '+esc(u.descripcion):'Cliente sin cortes previos'}</div></div><button type="button" class="btn ghost sm" id="cli-x">Cambiar</button></div>
          ${u && !repetir ? `<button type="button" class="btn sm" style="margin-top:6px" id="cli-same">↻ Lo mismo que la última vez</button>`:''}`;
        $('#cli-x',box).onclick = ()=>{ selected=null; drawCli(); };
        drawLeal();
        const same = $('#cli-same',box); if (same) same.onclick = ()=>{ $('#k-desc').value=u.descripcion; const sv = misServ.find(s=>s.id===u.servicio_id); if (sv){ $('#k-serv').value=sv.id; if (gratis) $('#k-precio').dataset.antes=sv.precio; else $('#k-precio').value=sv.precio; } if (misPel.some(p=>p.id===u.peluquero_id)) $('#k-pel').value=u.peluquero_id; drawLeal(); updCom(); toast('Copiado del último corte'); };
      } else {
        box.innerHTML = `<input type="search" id="cli-q" placeholder="Busca por nombre o teléfono…"><div class="pick-list" id="cli-list"></div><button type="button" class="btn ghost sm" style="margin-top:4px" id="cli-new">+ Cliente nuevo</button>`;
        const list = $('#cli-list',box);
        const draw = q => { q=q.toLowerCase(); const qd = q.replace(/\D/g,''); const r = S.db.clientes.filter(inScope).filter(c=>!q || c.nombre.toLowerCase().includes(q) || (qd.length>=3 && c.telefono.includes(qd))).slice(0,30);
          list.innerHTML = r.map(c=>`<button type="button" data-pick="${c.id}"><span>${esc(c.nombre)}</span><span class="tiny">${fmtPhone(c.telefono)}</span></button>`).join('') || '<div class="empty small">Sin resultados</div>'; };
        draw(''); $('#cli-q',box).oninput = e=>draw(e.target.value);
        list.onclick = e=>{ const b=e.target.closest('[data-pick]'); if(!b) return; selected=cliById(b.dataset.pick); drawCli(); };
        $('#cli-new',box).onclick = ()=>{ closeModal(); modalCliente(); };
        drawLeal();
      }
    };
    $('#k-serv',m).onchange = e=>{ const p = misServ.find(s=>s.id===e.target.value).precio; if (gratis) $('#k-precio').dataset.antes = p; else $('#k-precio').value = p; drawLeal(); updCom(); };
    $('#k-pel',m).onchange = updCom; $('#k-precio',m).oninput = updCom; $('#k-prop',m).oninput = updCom;
    $('#k-met',m).onclick = e=>{ const b=e.target.closest('[data-m]'); if(!b) return; metodo=b.dataset.m; [...$('#k-met').children].forEach(x=>x.classList.toggle('on', x===b)); };
    $('#k-chips',m).onclick = e=>{ const b=e.target.closest('.chip'); if(!b) return; const ta=$('#k-desc'); const v=ta.value.trim(); ta.value = v ? `${v}${/^#/.test(b.textContent)?' ':', '}${b.textContent}` : b.textContent; ta.focus(); };
    drawCli(); updCom();
    $('#k-save',m).onclick = ()=>{
      const p = misPel.find(x=>x.id===$('#k-pel').value); const s = misServ.find(x=>x.id===$('#k-serv').value);
      const desc = $('#k-desc').value.trim(); const precio = Number($('#k-precio').value); const propina = Number($('#k-prop').value)||0; const fecha = $('#k-fecha').value;
      const err = !selected ? 'Selecciona al cliente.' : !p ? 'Selecciona al peluquero.' : !desc ? 'Describe el corte para que la próxima vez sepan qué hacer.' : !gratis && (!(precio>=0) || $('#k-precio').value==='') ? 'Revisa el precio.' : propina<0 ? 'Revisa la propina.' : !fecha || fecha>hoyKey() ? 'Revisa la fecha.' : '';
      if (err){ $('#k-err').textContent = err; return; }
      const now = new Date();
      guardarCon($('#k-save'), $('#k-err'), async()=>{
        const fila = {sucursal_id:S.perfil.sucursal_id, cliente_id:selected.id, peluquero_id:p.id, servicio_id:s.id, servicio:s.nombre, descripcion:desc, precio: gratis?0:precio, propina, metodo, fecha, hora:`${pad(now.getHours())}:${pad(now.getMinutes())}`};
        if (gratis) fila.gratis = true;
        const n = await api.crear('cortes', fila);
        S.db.cortes.push(n); if (ui.hist[selected.id]) ui.hist[selected.id].unshift(n);
        if (lealtadOn()) S.db.sellos[selected.id] = sellosDe(selected.id) + (n.sello?1:0) - (Number(n.sellos_usados)||0);
        if (opts.citaId){ try { reemplazar('citas', await api.editar('citas', opts.citaId, {estado:'atendida', corte_id:n.id, cliente_id:selected.id})); } catch(e){ toast(api.traducirError(e)); } }
        closeModal();
        if (!gratis && n.sello && tieneGratis(selected)) setTimeout(()=>modalAvisoGratis(selected), 250);
      }, gratis ? 'Corte gratis registrado 🎁' : 'Corte registrado');
    };
  });
}

function modalPeluquero(p){
  const edit = !!p; p = p || {nombre:'', esquema:'porcentaje', valor:50, activo:true};
  openModal(edit?'Editar peluquero':'Nuevo peluquero', `
    <div class="field"><label>Nombre</label><input type="text" id="p-nombre" value="${esc(p.nombre)}"></div>
    <div class="row"><div class="field"><label>¿Cómo se le paga?</label><select id="p-esq"><option value="porcentaje" ${p.esquema==='porcentaje'?'selected':''}>Porcentaje de cada corte</option><option value="fijo" ${p.esquema==='fijo'?'selected':''}>Monto fijo por corte</option></select></div>
    <div class="field"><label id="p-vl">${p.esquema==='fijo'?'Monto por corte ($)':'Porcentaje (%)'}</label><input type="number" id="p-val" min="0" value="${Number(p.valor)}"></div></div>
    ${edit?`<div class="field"><label>Estado</label><select id="p-act"><option value="1" ${p.activo?'selected':''}>Activo</option><option value="0" ${!p.activo?'selected':''}>Inactivo (ya no trabaja aquí)</option></select></div>`:''}
    ${agendaOn()?`<div class="field"><label>Días de descanso (no se le agendan citas)</label><div class="dias-chk" id="p-desc">${[1,2,3,4,5,6,0].map(d=>`<label><input type="checkbox" value="${d}" ${(p.descanso||[]).includes(d)?'checked':''}> ${DIAS_C[d]}</label>`).join('')}</div></div>`:''}
    <p class="tiny">El cambio aplica a los cortes nuevos. Los cortes ya registrados conservan su comisión.</p>
    <div class="err" id="p-err"></div>
    <div class="modal-f"><button class="btn" data-act="cerrar">Cancelar</button><button class="btn primary" id="p-save">Guardar</button></div>`,
  m=>{ $('#p-esq',m).onchange = e=>{ $('#p-vl').textContent = e.target.value==='fijo'?'Monto por corte ($)':'Porcentaje (%)'; };
    $('#p-save',m).onclick=()=>{ const nombre=$('#p-nombre').value.trim(); const esquema=$('#p-esq').value; const valor=Number($('#p-val').value);
      const err = !nombre ? 'Falta el nombre.' : !(valor>0) ? 'Indica el valor del pago.' : esquema==='porcentaje' && valor>100 ? 'El porcentaje no puede pasar de 100.' : '';
      if (err){ $('#p-err').textContent=err; return; }
      const data = {nombre, esquema, valor, activo: edit ? $('#p-act').value==='1' : true};
      if (agendaOn()) data.descanso = [...document.querySelectorAll('#p-desc input:checked')].map(x=>Number(x.value));
      guardarCon($('#p-save'), $('#p-err'), async()=>{
        if (edit) reemplazar('peluqueros', await api.editar('peluqueros', p.id, data)); else S.db.peluqueros.push(await api.crear('peluqueros', {...data, sucursal_id:S.perfil.sucursal_id}));
        closeModal();
      }, 'Peluquero guardado'); }; });
}
function modalServicio(s){
  const edit = !!s; s = s || {nombre:'', precio:'', activo:true};
  openModal(edit?'Editar servicio':'Nuevo servicio', `
    <div class="field"><label>Servicio</label><input type="text" id="s-nombre" value="${esc(s.nombre)}"></div>
    <div class="row"><div class="field"><label>Precio</label><input type="number" id="s-precio" min="0" value="${s.precio}"></div>
    ${edit?`<div class="field"><label>Mostrar al registrar cortes</label><select id="s-act"><option value="1" ${s.activo?'selected':''}>Sí</option><option value="0" ${!s.activo?'selected':''}>No (ocultar)</option></select></div>`:''}</div>
    ${agendaOn()?`<div class="field" style="max-width:260px"><label>Duración en la agenda (minutos)</label><input type="number" id="s-dur" min="5" max="240" step="5" value="${s.duracion_min||30}"></div>`:''}
    ${lealtadOn()?`<div class="field"><label>¿Da sello en la tarjeta de lealtad?</label><select id="s-sello"><option value="1" ${s.da_sello!==false?'selected':''}>Sí, suma un sello</option><option value="0" ${s.da_sello===false?'selected':''}>No da sello</option></select></div>`:''}
    <div class="err" id="s-err"></div>
    <div class="modal-f"><button class="btn" data-act="cerrar">Cancelar</button><button class="btn primary" id="s-save">Guardar</button></div>`,
  m=>{ $('#s-save',m).onclick=()=>{ const nombre=$('#s-nombre').value.trim(), precio=Number($('#s-precio').value);
    if(!nombre||!(precio>0)){ $('#s-err').textContent='Completa nombre y precio.'; return; }
    const dur = agendaOn() ? Number($('#s-dur').value) : null;
    if (agendaOn() && !(Number.isInteger(dur) && dur>=5 && dur<=240)){ $('#s-err').textContent='La duración debe ser entre 5 y 240 minutos.'; return; }
    const data = {nombre, precio, activo: edit ? $('#s-act').value==='1' : true};
    if (lealtadOn()) data.da_sello = $('#s-sello').value==='1';
    if (agendaOn()) data.duracion_min = dur;
    guardarCon($('#s-save'), $('#s-err'), async()=>{
      if (edit) reemplazar('servicios', await api.editar('servicios', s.id, data));
      else S.db.servicios.push(await api.crear('servicios', {...data, sucursal_id:S.perfil.sucursal_id, orden:S.db.servicios.length+1}));
      closeModal();
    }, 'Precio guardado'); }; });
}
function modalAvisoGratis(c){
  const x = avisosGratis(k=>k.id===c.id)[0]; if (!x || x.enviado) return;
  openModal('🎁 ¡Completó su tarjeta!', `
    <p style="margin-top:0"><b>${esc(c.nombre)}</b> ya juntó sus ${tarjeta(c.sucursal_id).n} cortes: <b>su próximo corte es gratis</b>.</p>
    <div class="bubble" style="max-width:none">${esc(x.texto)}</div>
    <div class="modal-f" style="margin-top:14px"><button class="btn" data-act="cerrar">Después</button>
      <a class="btn wa" href="${waLink(c.telefono, x.texto)}" target="_blank" rel="noopener" data-send="${c.id}" data-tipo="gratis">Avisarle por WhatsApp</a></div>
    <p class="tiny" style="margin-bottom:0">Si eliges "Después", queda pendiente en WhatsApp → 🎁 Corte gratis.</p>`);
}
function modalTarjeta(){
  const t = tarjeta(S.perfil.sucursal_id);
  openModal('Tarjeta de lealtad', `
    <div class="row"><div class="field"><label>Cortes pagados para ganar uno gratis</label><input type="number" id="t-n" min="1" max="20" value="${t.n}"></div>
    <div class="field"><label>Pago al peluquero por corte gratis ($)</label><input type="number" id="t-pago" min="0" value="${t.pago}"></div></div>
    <p class="tiny">Ejemplo con 5: el cliente paga 5 cortes y el 6º es gratis. El cambio aplica desde ahora y queda registrado en la bitácora del dueño.</p>
    <div class="err" id="t-err"></div>
    <div class="modal-f"><button class="btn" data-act="cerrar">Cancelar</button><button class="btn primary" id="t-save">Guardar</button></div>`,
  m=>{ $('#t-save',m).onclick=()=>{ const n = Number($('#t-n').value), pago = Number($('#t-pago').value);
    if (!(Number.isInteger(n) && n>=1 && n<=20)){ $('#t-err').textContent='Los cortes deben ser entre 1 y 20.'; return; }
    if (!(pago>=0) || $('#t-pago').value===''){ $('#t-err').textContent='Revisa el pago al peluquero.'; return; }
    guardarCon($('#t-save'), $('#t-err'), async()=>{ reemplazar('config', await api.editar('config', S.perfil.sucursal_id, {sellos_para_gratis:n, pago_corte_gratis:pago}, 'sucursal_id'), 'sucursal_id'); closeModal(); }, 'Tarjeta actualizada'); }; });
}
function modalRecibo(p){
  const rg = rango(ui.periodo); const txt = textoRecibo(resumenPago(p, rg), rg);
  openModal('Recibo', `<div class="recibo">${esc(txt)}</div><div class="modal-f"><button class="btn" id="r-copy">Copiar</button><button class="btn primary" data-act="cerrar">Listo</button></div>`,
  m=>{ $('#r-copy',m).onclick=()=>navigator.clipboard.writeText(txt).then(()=>toast('Recibo copiado'),()=>toast('Selecciona el texto y cópialo')); });
}
function modalAjuste(p){
  const rg = rango(ui.periodo); const hoy = hoyKey(); const def = hoy>=rg[0] && hoy<=rg[1] ? hoy : rg[1];
  openModal(`Ajuste · ${esc(firstName(p.nombre))}`, `
    <div class="row"><div class="field"><label>Tipo</label><select id="a-tipo"><option value="adelanto">Adelanto (se resta)</option><option value="descuento">Descuento (se resta)</option><option value="bono">Bono (se suma)</option></select></div>
    <div class="field"><label>Monto</label><input type="number" id="a-monto" min="1" placeholder="0"></div></div>
    <div class="row"><div class="field"><label>Concepto</label><input type="text" id="a-con" placeholder="Ej. Adelanto de nómina"></div>
    <div class="field"><label>Fecha</label><input type="date" id="a-fecha" value="${def}" min="${rg[0]}" max="${rg[1] < hoy ? rg[1] : hoy}"></div></div>
    <div class="err" id="a-err"></div>
    <div class="modal-f"><button class="btn" data-act="cerrar">Cancelar</button><button class="btn primary" id="a-save">Guardar</button></div>`,
  m=>{ $('#a-save',m).onclick=()=>{ const tipo=$('#a-tipo').value, monto=Number($('#a-monto').value), fecha=$('#a-fecha').value;
      if(!(monto>0)){ $('#a-err').textContent='Indica el monto.'; return; }
      if(!fecha || fecha<rg[0] || fecha>rg[1]){ $('#a-err').textContent='La fecha debe estar dentro del periodo.'; return; }
      guardarCon($('#a-save'), $('#a-err'), async()=>{
        S.db.ajustes.push(await api.crear('ajustes', {sucursal_id:S.perfil.sucursal_id, peluquero_id:p.id, tipo, monto: tipo==='bono'? monto : -monto, concepto:$('#a-con').value.trim(), fecha}));
        closeModal();
      }, 'Ajuste guardado'); }; });
}

// =====================================================================
//  AGENDA DE CITAS
//  Encargado: agenda por día y peluquero.  Dueño: consulta.
//  Clientes: página pública #agendar (sin cuenta).
// =====================================================================
const agendaOn = () => !!(S.db && Array.isArray(S.db.citas) && Array.isArray(S.db.horarios));
const DIAS_L = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const DIAS_C = ['dom','lun','mar','mié','jue','vie','sáb'];
const MESES_L = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const minDe = h => { const [a,b] = String(h||'0:0').split(':').map(Number); return a*60 + (b||0); };
const hhmm = m => `${pad(Math.floor(m/60))}:${pad(m%60)}`;
const nowMin = () => { const d = new Date(); return d.getHours()*60 + d.getMinutes(); };
const dowKey = k => parseKey(k).getDay();
const fmtLargo = k => { const d = parseKey(k); return `${DIAS_L[d.getDay()]} ${d.getDate()} de ${MESES_L[d.getMonth()]}`; };
const fmtCorto = k => { const d = parseKey(k); return `${DIAS_C[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`; };
const horarioDe = (s, k) => S.db.horarios.find(h=>h.sucursal_id===s && h.dia===dowKey(k));
const linkAgenda = s => `${location.origin}${location.pathname}#agendar-${s}`;
const ESTADOS = { agendada:['Por confirmar','warn'], confirmada:['Confirmada','ok'], atendida:['Atendida','gray'], no_vino:['No vino','red'], cancelada:['Cancelada','gray'] };
const tagEstado = e => `<span class="tag ${ESTADOS[e][1]}">${ESTADOS[e][0]}</span>`;
const OCUPA = c => ['agendada','confirmada','atendida'].includes(c.estado);
const porHora = (a,b) => (a.fecha+a.hora).localeCompare(b.fecha+b.hora);
const nuevasEnLinea = (filtro=inScope) => agendaOn() ? S.db.citas.filter(filtro).filter(c=>c.origen==='cliente' && c.estado==='agendada' && c.fecha>=hoyKey()).length : 0;
const negocioDe = s => cfgDe(s).negocio || 'Barbería';

// ---------- Vista de agenda ----------
function agendaView(){
  if (!ui.agFecha) ui.agFecha = hoyKey();
  const k = ui.agFecha; const op = puedeOperar();
  const sucs = scopeSuc() ? [scopeSuc()] : S.db.sucursales.map(s=>s.id);
  const delDia = S.db.citas.filter(inScope).filter(c=>c.fecha===k);
  const cuenta = e => delDia.filter(c=>c.estado===e).length;
  const activas = delDia.filter(OCUPA);
  const nuevas = op ? S.db.citas.filter(inScope).filter(c=>c.origen==='cliente' && c.estado==='agendada' && c.fecha>=hoyKey()).sort(porHora) : [];
  const modo = ui.agModo || (window.innerWidth < 700 ? 'lista' : 'grid');
  const controles = `<div class="ag-nav">
      <button class="btn sm" data-ag="dia" data-d="-1" aria-label="Día anterior">‹</button>
      <button class="btn sm ${k===hoyKey()?'dark':''}" data-ag="dia" data-d="0">Hoy</button>
      <button class="btn sm" data-ag="dia" data-d="1" aria-label="Día siguiente">›</button>
      <input type="date" id="ag-fecha" value="${k}" style="width:auto">
      <div class="seg" style="margin-left:auto">${[['grid','Por peluquero'],['lista','Lista']].map(([m,l])=>`<button class="${modo===m?'on':''}" data-ag="modo" data-m="${m}">${l}</button>`).join('')}</div>
    </div>`;
  const resumen = `<div class="ag-resumen">
      <span><b>${activas.length}</b> citas</span><span>${cuenta('confirmada')} confirmadas</span><span>${cuenta('agendada')} por confirmar</span>
      <span>${cuenta('atendida')} atendidas</span><span>${cuenta('no_vino')} no vinieron</span><span>🌐 ${delDia.filter(c=>c.origen==='cliente' && c.estado!=='cancelada').length} en línea</span></div>`;
  const avisoNuevas = nuevas.length ? `<div class="info" style="margin-bottom:12px">🌐 <b>${nuevas.length} cita${nuevas.length===1?'':'s'} nueva${nuevas.length===1?'':'s'} apartada${nuevas.length===1?'':'s'} en línea</b> por confirmar:
      ${nuevas.slice(0,6).map(c=>`<a href="#" class="ag-link" data-ag="ver" data-id="${c.id}">${fmtCorto(c.fecha)} ${c.hora} · ${esc(c.nombre)}</a>`).join(' · ')}${nuevas.length>6?' …':''}</div>` : '';
  const cuerpo = sucs.map(s => {
    const h = horarioDe(s, k); const cerrado = !h || !h.abierto;
    const titulo = sucs.length > 1 ? `<h3 style="margin:0 0 10px">Sucursal ${esc(sucName(s))}</h3>` : '';
    const nota = cerrado ? `<div class="readonly-note">La sucursal está cerrada este día${op?' (el horario se cambia en Equipo y precios)':''}.${delDia.some(c=>c.sucursal_id===s && OCUPA(c))?' Aun así hay citas registradas.':''}</div>` : '';
    return `<div class="card section">${titulo}${nota}${modo==='grid' ? gridHtml(s, k) : listaHtml(delDia.filter(c=>c.sucursal_id===s))}</div>`;
  }).join('');
  const otras = delDia.filter(c=>!OCUPA(c));
  const canceladas = modo==='grid' && otras.length ? `<div class="card section"><h3>No vinieron o canceladas</h3>${otras.sort(porHora).map(c=>`<div class="msg" style="padding:8px 0"><div><a href="#" class="ag-link" data-ag="ver" data-id="${c.id}"><b>${c.hora}</b> ${esc(c.nombre)}</a> <span class="small muted">· ${esc(c.servicio)} con ${esc(firstName(pelName(c.peluquero_id)))}</span></div><div>${tagEstado(c.estado)}</div></div>`).join('')}</div>` : '';
  return header('Agenda', `${fmtLargo(k)}${k===hoyKey()?' · hoy':''}`,
      `<button class="btn" data-ag="enlace">🔗 Enlace para clientes</button><button class="btn primary" data-ag="nueva">+ Nueva cita</button>`)
    + avisoNuevas + controles + resumen + cuerpo + canceladas
    + (op ? `<p class="tiny" style="margin-top:10px">${modo==='grid' ? 'Toca un espacio vacío para apartar una cita en ese horario, o una cita para confirmarla, moverla o registrar el corte.' : 'Toca una cita para confirmarla, moverla o registrar el corte.'}</p>` : '');
}

function gridHtml(s, k){
  const op = puedeOperar(); const h = horarioDe(s, k); const dow = dowKey(k);
  const cs = S.db.citas.filter(c=>c.sucursal_id===s && c.fecha===k && OCUPA(c));
  const pels = S.db.peluqueros.filter(p=>p.sucursal_id===s && (p.activo || cs.some(c=>c.peluquero_id===p.id)));
  if (!pels.length) return '<div class="empty">Sin peluqueros. Dalos de alta en Equipo y precios.</div>';
  let ini = h && h.abierto ? minDe(h.abre) : 600, fin = h && h.abierto ? minDe(h.cierra) : 1200;
  cs.forEach(c=>{ ini = Math.min(ini, minDe(c.hora)); fin = Math.max(fin, minDe(c.fin)); });
  ini = Math.floor(ini/60)*60; fin = Math.min(24*60, Math.ceil(fin/60)*60);
  const R = (fin - ini) / 15, FILA = 22, CAB = 42;
  const ahora = nowMin(); const esHoy = k===hoyKey(); const pasado = k < hoyKey();
  let html = `<div class="ag-wrap"><div class="ag-grid" style="grid-template-columns:54px repeat(${pels.length}, minmax(128px,1fr));grid-template-rows:${CAB}px repeat(${R}, ${FILA}px)">`;
  html += `<div class="ag-head ag-corner"></div>` + pels.map((p,i)=>`<div class="ag-head" style="grid-column:${i+2}"><b>${esc(firstName(p.nombre))}</b>${(p.descanso||[]).includes(dow)?'<span class="tiny">descansa hoy</span>':!p.activo?'<span class="tiny">inactivo</span>':''}</div>`).join('');
  for (let r=0; r<R; r++){
    const m = ini + r*15;
    if (m % 30 === 0) html += `<div class="ag-time ${m%60?'media':''} ${r===0?'primera':''}" style="grid-row:${r+2}">${hhmm(m)}</div>`;
    pels.forEach((p,i)=>{
      const fuera = !h || !h.abierto || m < minDe(h.abre) || m >= minDe(h.cierra) || (p.descanso||[]).includes(dow) || !p.activo;
      const ya = pasado || (esHoy && m + 15 <= ahora);
      html += `<div class="ag-cell ${m%60===0?'hr':''} ${fuera?'off':''} ${ya?'past':''}" style="grid-row:${r+2};grid-column:${i+2}"${op && !ya ? ` data-ag="slot" data-pel="${p.id}" data-h="${hhmm(m)}" title="Apartar ${hhmm(m)} con ${esc(firstName(p.nombre))}"` : ''}></div>`;
    });
  }
  cs.forEach(c=>{
    const i = pels.findIndex(p=>p.id===c.peluquero_id); if (i < 0) return;
    const r0 = Math.floor((minDe(c.hora) - ini) / 15), span = Math.max(1, Math.ceil(c.duracion_min / 15));
    const cli = c.cliente_id ? cliById(c.cliente_id) : null;
    html += `<div class="ag-cita st-${c.estado}" style="grid-row:${r0+2} / span ${span};grid-column:${i+2}" data-ag="ver" data-id="${c.id}" title="${c.hora}–${c.fin} · ${esc(c.nombre)} · ${esc(c.servicio)}">
      <div class="ag-c1"><b>${c.hora}</b> ${esc(c.nombre)}${c.origen==='cliente'?' <span title="Apartada en línea">🌐</span>':''}${cli && tieneGratis(cli)?' 🎁':''}</div>
      ${span>1?`<div class="ag-c2">${esc(c.servicio)} · ${ESTADOS[c.estado][0]}</div>`:''}</div>`;
  });
  if (esHoy && ahora >= ini && ahora <= fin) html += `<div class="ag-now" style="top:${CAB + (ahora-ini)/15*FILA}px"><span>${hhmm(ahora)}</span></div>`;
  return html + '</div></div>';
}

function listaHtml(cs){
  if (!cs.length) return '<div class="empty">No hay citas este día.</div>';
  return `<div class="tbl-wrap ag-lista"><table><thead><tr><th>Hora</th><th>Cliente</th><th>Servicio</th><th>Peluquero</th><th class="num">Estado</th></tr></thead><tbody>
    ${cs.slice().sort(porHora).map(c=>{ const cli = c.cliente_id ? cliById(c.cliente_id) : null; return `<tr class="click ${OCUPA(c)?'':'apagada'}" data-ag="ver" data-id="${c.id}">
      <td><b>${c.hora}</b><div class="tiny">a ${c.fin}</div></td>
      <td><b>${esc(c.nombre)}</b>${c.origen==='cliente'?' <span title="Apartada en línea">🌐</span>':''}${cli?tagGratis(cli):''}<div class="tiny">${fmtPhone(c.telefono)}</div></td>
      <td class="small">${esc(c.servicio)}<div class="tiny">${c.duracion_min} min</div></td>
      <td class="small">${esc(pelName(c.peluquero_id))}${c.cualquiera?'<div class="tiny">pidió el que esté libre</div>':''}</td>
      <td class="num">${tagEstado(c.estado)}</td></tr>`; }).join('')}
  </tbody></table></div>`;
}

// ---------- Detalle de una cita ----------
function clienteDeCita(c){ return c.cliente_id ? cliById(c.cliente_id) : S.db.clientes.find(x=>x.sucursal_id===c.sucursal_id && x.telefono===c.telefono); }
function modalVerCita(id){
  const c = S.db.citas.find(x=>x.id===id); if (!c) return;
  const op = puedeOperar(); const cli = clienteDeCita(c);
  const viva = ['agendada','confirmada'].includes(c.estado);
  const yaLlego = c.fecha <= hoyKey();
  let acciones = '';
  if (op && viva){
    acciones = `<div class="cita-acciones">
      ${yaLlego ? `<button class="btn primary" data-ag="llego" data-id="${c.id}">✅ Llegó · registrar corte</button>` : ''}
      ${c.estado==='agendada' ? `<button class="btn" data-ag="estado" data-e="confirmada" data-id="${c.id}">Confirmar</button>` : ''}
      <button class="btn" data-ag="mover" data-id="${c.id}">Mover / editar</button>
      <a class="btn wa" href="${waLink(c.telefono, textoCita(c,'confirmacion'))}" target="_blank" rel="noopener" title="Abre WhatsApp con la confirmación de la cita ya escrita">Enviar confirmación por WhatsApp</a>
      ${yaLlego ? `<button class="btn ghost" data-ag="estado" data-e="no_vino" data-id="${c.id}">No vino</button>` : ''}
      <button class="btn ghost" data-ag="cancelar" data-id="${c.id}">Cancelar cita</button></div>`;
  } else if (op && !viva && c.estado!=='atendida' && c.fecha >= hoyKey()){
    acciones = `<div class="cita-acciones"><button class="btn" data-ag="estado" data-e="agendada" data-id="${c.id}">Reactivar cita</button></div>`;
  }
  openModal('Cita', `
    <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start">
      <div><h3 style="margin:0">${esc(c.nombre)}</h3><div class="small muted">📱 ${fmtPhone(c.telefono)}</div></div>${tagEstado(c.estado)}</div>
    <div class="cita-info">
      <div>📅 <b>${fmtLargo(c.fecha)}</b> · ${c.hora} a ${c.fin}</div>
      <div>✂️ ${esc(c.servicio)} (${c.duracion_min} min) con <b>${esc(pelName(c.peluquero_id))}</b>${c.cualquiera?' <span class="tiny">· pidió "el que esté libre"</span>':''}</div>
      <div>${c.origen==='cliente' ? '🌐 Apartada en línea por el cliente' : '📞 Apartada por el encargado'}${!scopeSuc()?` · Sucursal ${esc(sucName(c.sucursal_id))}`:''}</div>
      ${c.notas ? `<div>📝 ${esc(c.notas)}</div>` : ''}
      ${cli ? `<div>👤 Cliente registrado${tagGratis(cli)} · <a href="#" class="ag-link" data-ag="historial" data-cid="${cli.id}">ver historial</a></div>`
            : `<div class="tiny">Todavía no está registrado como cliente. Al llegar se le piden sus datos.</div>`}
      ${c.estado==='atendida' && c.corte_id ? '<div>✅ Corte registrado</div>' : ''}
    </div>
    <div class="err" id="cv-err"></div>${acciones}`);
}
async function cambiarEstadoCita(id, estado, btn){
  const msg = {confirmada:'Cita confirmada', no_vino:'Marcada como "no vino"', cancelada:'Cita cancelada', agendada:'Cita reactivada'}[estado];
  const antes = S.db.citas.find(x=>x.id===id);
  guardarCon(btn, $('#cv-err'), async()=>{
    const c = await api.editar('citas', id, {estado}); reemplazar('citas', c); closeModal();
    if (estado==='confirmada' && antes?.origen==='cliente') setTimeout(()=>modalConfirmacionCita(c, 'Cita confirmada'), 250);
  }, msg);
}
function llegoCita(id){
  const c = S.db.citas.find(x=>x.id===id); if (!c) return;
  const seguir = async cliente => {
    if (c.cliente_id !== cliente.id){
      try { reemplazar('citas', await api.editar('citas', c.id, {cliente_id: cliente.id})); }
      catch(e){ toast(api.traducirError(e)); return; }
    }
    closeModal();
    modalCorte(cliente.id, false, {peluquero_id:c.peluquero_id, servicio_id:c.servicio_id, citaId:c.id});
  };
  const cli = clienteDeCita(c);
  if (cli) { seguir(cli); return; }
  closeModal();
  modalCliente(null, { preset:{nombre:c.nombre, telefono:c.telefono}, titulo:'Registrar al cliente',
    aviso:'Es su primera visita: completa sus datos para guardar su historial y felicitarlo en su cumpleaños.', onSaved: n => seguir(n) });
}

// ---------- Nueva cita / mover ----------
function modalCita(cita, preset={}){
  const edit = !!cita; const s = S.perfil.sucursal_id;
  const misPel = S.db.peluqueros.filter(p=>p.activo && p.sucursal_id===s);
  const misServ = S.db.servicios.filter(x=>x.activo && x.sucursal_id===s);
  if (!misPel.length || !misServ.length){ toast('Primero da de alta peluqueros y precios en "Equipo y precios".'); ui.view='equipo'; render(); return; }
  let cli = edit && cita.cliente_id ? cliById(cita.cliente_id) : null;
  let manual = edit && !cli ? {nombre:cita.nombre, telefono:cita.telefono} : null;
  const st = {
    fecha: edit ? cita.fecha : (preset.fecha || (ui.agFecha && ui.agFecha >= hoyKey() ? ui.agFecha : hoyKey())),
    serv: edit ? cita.servicio_id : misServ[0].id,
    pel: edit ? cita.peluquero_id : (preset.pel || ''),
    hora: edit ? cita.hora : (preset.hora || ''), autoPel: null, libres: [],
  };
  openModal(edit ? 'Mover o editar cita' : 'Nueva cita', `
    <div class="field"><label>Cliente</label><div id="ci-cli"></div></div>
    <div class="row">
      <div class="field"><label>Servicio</label><select id="ci-serv">${misServ.map(x=>`<option value="${x.id}" ${x.id===st.serv?'selected':''}>${esc(x.nombre)} · ${x.duracion_min} min · ${money(x.precio)}</option>`).join('')}</select></div>
      <div class="field"><label>Peluquero</label><select id="ci-pel"><option value="">El que esté libre</option>${misPel.map(p=>`<option value="${p.id}" ${p.id===st.pel?'selected':''}>${esc(p.nombre)}</option>`).join('')}</select></div>
    </div>
    <div class="field" style="max-width:220px"><label>Día</label><input type="date" id="ci-fecha" value="${st.fecha}" min="${hoyKey()}"></div>
    <div class="field"><label>Horario</label><div id="ci-horas" class="horas"></div>
      <div class="tiny" style="margin-top:6px">¿Otra hora fuera de la lista? <input type="time" id="ci-otra" step="300" style="width:auto;padding:4px 8px;display:inline-block"></div>
      <div class="small" id="ci-sel" style="margin-top:6px"></div></div>
    <div class="field"><label>Notas (opcional)</label><input type="text" id="ci-notas" value="${esc(edit?cita.notas:'')}" placeholder="Ej. viene con su hijo, quiere diseño…"></div>
    <div class="err" id="ci-err"></div>
    <div class="modal-f"><button class="btn" data-act="cerrar">Cancelar</button><button class="btn primary" id="ci-save">${edit?'Guardar cambios':'Apartar cita'}</button></div>`,
  m => {
    const box = $('#ci-cli', m);
    const drawCli = () => {
      if (cli){
        box.innerHTML = `<div class="picked"><div><b>${esc(cli.nombre)}</b>${tagGratis(cli)}<div class="tiny">${fmtPhone(cli.telefono)}</div></div><button type="button" class="btn ghost sm" id="ci-x">Cambiar</button></div>`;
        $('#ci-x', box).onclick = () => { cli = null; drawCli(); };
      } else if (manual){
        box.innerHTML = `<div class="row" style="margin:0"><div class="field" style="margin:0"><input type="text" id="ci-nom" placeholder="Nombre del cliente" value="${esc(manual.nombre)}"></div>
          <div class="field" style="margin:0"><input type="tel" id="ci-tel" placeholder="WhatsApp (10 dígitos)" inputmode="numeric" value="${esc(manual.telefono)}"></div></div>
          <button type="button" class="btn ghost sm" style="margin-top:4px" id="ci-buscar">Buscar entre los clientes registrados</button>`;
        $('#ci-nom', box).oninput = e => manual.nombre = e.target.value; $('#ci-tel', box).oninput = e => manual.telefono = e.target.value;
        $('#ci-buscar', box).onclick = () => { manual = null; drawCli(); };
      } else {
        box.innerHTML = `<input type="search" id="ci-q" placeholder="Busca por nombre o teléfono…"><div class="pick-list" id="ci-list"></div>
          <button type="button" class="btn ghost sm" style="margin-top:4px" id="ci-nuevo">+ No está registrado (solo nombre y WhatsApp)</button>`;
        const list = $('#ci-list', box);
        const draw = q => { q = q.toLowerCase(); const qd = q.replace(/\D/g,''); const r = S.db.clientes.filter(c=>c.sucursal_id===s).filter(c=>!q || c.nombre.toLowerCase().includes(q) || (qd.length>=3 && c.telefono.includes(qd))).slice(0,30);
          list.innerHTML = r.map(c=>`<button type="button" data-pick="${c.id}"><span>${esc(c.nombre)}</span><span class="tiny">${fmtPhone(c.telefono)}</span></button>`).join('') || '<div class="empty small">Sin resultados</div>'; };
        draw(''); $('#ci-q', box).oninput = e => draw(e.target.value);
        list.onclick = e => { const b = e.target.closest('[data-pick]'); if (!b) return; cli = cliById(b.dataset.pick); drawCli(); };
        $('#ci-nuevo', box).onclick = () => { const q = $('#ci-q', box).value.trim(); manual = /\d{6,}/.test(q) ? {nombre:'', telefono:q.replace(/\D/g,'')} : {nombre:q, telefono:''}; drawCli(); };
      }
    };
    const pintarSel = () => {
      const pelFinal = st.pel || st.autoPel;
      $('#ci-sel').innerHTML = st.hora ? `Horario elegido: <b>${fmtCorto(st.fecha)} a las ${st.hora}</b>${pelFinal?` con <b>${esc(pelName(pelFinal))}</b>`:''}` : '';
      [...document.querySelectorAll('#ci-horas .hora')].forEach(b=>b.classList.toggle('on', b.dataset.h===st.hora));
    };
    const elegirAuto = libres => { // "el que esté libre": el que tenga menos citas ese día
      const n = id => S.db.citas.filter(c=>c.peluquero_id===id && c.fecha===st.fecha && OCUPA(c)).length;
      return libres.slice().sort((a,b)=>n(a)-n(b))[0] || null;
    };
    let pedido = 0;
    const cargarHoras = async () => {
      const yo = ++pedido; const cont = $('#ci-horas'); cont.innerHTML = '<span class="tiny">Buscando horarios libres…</span>';
      try {
        const filas = await api.rpc('agenda_disponibilidad', {p_sucursal:s, p_fecha:st.fecha, p_servicio:st.serv, p_peluquero:st.pel || null});
        if (yo !== pedido) return;
        st.libres = filas;
        const actual = edit && st.fecha===cita.fecha && (!st.pel || st.pel===cita.peluquero_id) && !filas.some(f=>f.hora===cita.hora) ? [{hora:cita.hora, peluqueros:[cita.peluquero_id], actual:true}] : [];
        const todas = actual.concat(filas).sort((a,b)=>a.hora.localeCompare(b.hora));
        const h = horarioDe(s, st.fecha);
        cont.innerHTML = todas.length ? todas.map(f=>`<button type="button" class="hora ${f.actual?'actual':''}" data-h="${f.hora}">${f.hora}${f.actual?' (actual)':''}</button>`).join('')
          : `<span class="tiny">${!h || !h.abierto ? 'La sucursal está cerrada ese día.' : 'No hay horarios libres ese día para este servicio. Prueba otro día, otro peluquero o escribe otra hora.'}</span>`;
        cont.onclick = e => { const b = e.target.closest('.hora'); if (!b) return; st.hora = b.dataset.h; $('#ci-otra').value='';
          const f = todas.find(x=>x.hora===st.hora); st.autoPel = st.pel ? null : (f.actual ? cita.peluquero_id : elegirAuto(f.peluqueros)); pintarSel(); };
        if (st.hora && !todas.some(f=>f.hora===st.hora) && !$('#ci-otra').value){ if (!(edit && st.hora===cita.hora)) st.hora = ''; }
        if (st.hora && !st.pel){ const f = todas.find(x=>x.hora===st.hora); st.autoPel = f ? (f.actual ? cita.peluquero_id : elegirAuto(f.peluqueros)) : null; }
        pintarSel();
      } catch(e){ if (yo===pedido) cont.innerHTML = `<span class="err">${esc(api.traducirError(e))}</span>`; }
    };
    $('#ci-serv', m).onchange = e => { st.serv = e.target.value; cargarHoras(); };
    $('#ci-pel', m).onchange = e => { st.pel = e.target.value; st.autoPel = null; cargarHoras(); };
    $('#ci-fecha', m).onchange = e => { st.fecha = e.target.value; st.hora = ''; cargarHoras(); };
    $('#ci-otra', m).oninput = e => { st.hora = e.target.value; st.autoPel = null; pintarSel(); };
    drawCli(); cargarHoras();
    $('#ci-save', m).onclick = () => {
      let nombre, telefono, cliente_id = null;
      if (cli){ nombre = cli.nombre; telefono = cli.telefono; cliente_id = cli.id; }
      else if (manual){ nombre = String(manual.nombre||'').trim().replace(/\s+/g,' '); telefono = String(manual.telefono||'').replace(/\D/g,'').replace(/^52(?=\d{10}$)/,'');
        const existe = S.db.clientes.find(c=>c.sucursal_id===s && c.telefono===telefono); if (existe) cliente_id = existe.id; }
      const pelFinal = st.pel || st.autoPel;
      const err = !cli && !manual ? 'Elige al cliente o captura su nombre y WhatsApp.'
        : nombre.length < 2 ? 'Escribe el nombre del cliente.' : !/^\d{10}$/.test(telefono) ? 'El WhatsApp debe tener 10 dígitos.'
        : !st.fecha || st.fecha < hoyKey() ? 'Elige un día de hoy en adelante.' : !st.hora ? 'Elige un horario.'
        : !pelFinal ? 'Para una hora fuera de la lista, elige el peluquero.' : '';
      if (err){ $('#ci-err').textContent = err; return; }
      const fila = {nombre, telefono, cliente_id, peluquero_id:pelFinal, servicio_id:st.serv, fecha:st.fecha, hora:st.hora, notas:$('#ci-notas').value.trim()};
      guardarCon($('#ci-save'), $('#ci-err'), async () => {
        let n;
        if (edit){ n = await api.editar('citas', cita.id, fila); reemplazar('citas', n); }
        else { n = await api.crear('citas', {...fila, sucursal_id:s}); S.db.citas.push(n); }
        ui.view = 'agenda'; ui.agFecha = st.fecha; closeModal();
        const cambio = !edit || n.fecha!==cita.fecha || n.hora!==cita.hora || n.peluquero_id!==cita.peluquero_id;
        if (cambio) setTimeout(()=>modalConfirmacionCita(n, edit ? 'Cita movida' : 'Cita apartada'), 250);
      }, edit ? 'Cita actualizada' : 'Cita apartada');
    };
  });
}

function modalConfirmacionCita(c, titulo){
  const t = textoCita(c, 'confirmacion');
  openModal(`✅ ${titulo}`, `
    <p style="margin-top:0"><b>${esc(c.nombre)}</b> · ${fmtLargo(c.fecha)} a las ${c.hora} con ${esc(firstName(pelName(c.peluquero_id)))}.</p>
    <div class="small muted" style="margin-bottom:4px">Mensaje para el cliente:</div>
    <div class="bubble" style="max-width:none">${esc(t)}</div>
    <div class="modal-f" style="margin-top:14px"><button class="btn" data-act="cerrar">Ahora no</button>
      <a class="btn wa" href="${waLink(c.telefono, t)}" target="_blank" rel="noopener" data-ag="cerrar-envio">Enviar por WhatsApp</a></div>
    <p class="tiny" style="margin-bottom:0">El texto se cambia en WhatsApp → ⚙️ Mensajes. Un día antes también aparecerá el recordatorio en WhatsApp → 📅 Citas.</p>`);
}

// ---------- Enlace para que los clientes agenden ----------
function modalEnlace(){
  const sucs = scopeSuc() ? [scopeSuc()] : S.db.sucursales.map(s=>s.id);
  openModal('Enlace para agendar', `
    <p style="margin-top:0">Los clientes abren este enlace, eligen servicio, peluquero, día y hora, y su cita aparece aquí en la agenda. No necesitan cuenta.</p>
    ${sucs.map(s=>{ const url = linkAgenda(s); const txt = `¡Aparta tu cita en ${negocioDe(s)}, sucursal ${sucName(s)}! ✂️ Elige día y hora aquí: ${url}`; return `
      <div class="enlace"><div class="small" style="font-weight:700">Sucursal ${esc(sucName(s))}</div>
        <input type="text" readonly value="${esc(url)}" onclick="this.select()">
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
          <button class="btn sm" data-ag="copiar" data-url="${esc(url)}">Copiar enlace</button>
          <a class="btn wa sm" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">Compartir por WhatsApp</a>
          <a class="btn ghost sm" href="${esc(url)}" target="_blank" rel="noopener">Ver la página</a></div></div>`; }).join('')}
    <p class="tiny">Tip: ponlo en la biografía de Instagram o Facebook. También puedes usar <b>{agenda}</b> en el mensaje de recordatorio de WhatsApp para que se incluya solo.</p>
    <div class="modal-f"><button class="btn primary" data-act="cerrar">Listo</button></div>`);
}

// ---------- Horario de la sucursal (Equipo y precios) ----------
function horarioCard(s, op){
  const hs = S.db.horarios.filter(h=>h.sucursal_id===s).sort((a,b)=>((a.dia+6)%7)-((b.dia+6)%7));
  return `<div class="card"><div class="section-h"><h3 style="margin:0">Horario y citas · ${esc(sucName(s))}</h3>${op?'<button class="btn sm" data-ag="horario">Editar</button>':''}</div>
    <table><tbody>${hs.map(h=>`<tr><td>${DIAS_L[h.dia]}</td><td class="num">${h.abierto ? `${h.abre} a ${h.cierra}` : '<span class="tag gray">Cerrado</span>'}</td></tr>`).join('')}</tbody></table>
    <p class="tiny" style="margin-top:8px">La página para agendar solo ofrece horarios dentro de este horario, según la duración de cada servicio y los descansos de cada peluquero.</p>
    ${op?'<button class="btn sm" data-ag="enlace">🔗 Enlace para clientes</button>':''}</div>`;
}
function modalHorario(){
  const s = S.perfil.sucursal_id;
  const hs = S.db.horarios.filter(h=>h.sucursal_id===s).sort((a,b)=>((a.dia+6)%7)-((b.dia+6)%7));
  openModal('Horario de la sucursal', `
    <table class="horario-edit"><tbody>${hs.map(h=>`<tr data-dia="${h.dia}">
      <td><label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" class="h-ab" ${h.abierto?'checked':''}> ${DIAS_L[h.dia]}</label></td>
      <td><input type="time" class="h-de" value="${h.abre}" step="900"></td><td class="tiny">a</td><td><input type="time" class="h-a" value="${h.cierra}" step="900"></td></tr>`).join('')}</tbody></table>
    <p class="tiny">Desmarca los días que no abren. Las citas ya apartadas no se borran si cambias el horario.</p>
    <div class="err" id="h-err"></div>
    <div class="modal-f"><button class="btn" data-act="cerrar">Cancelar</button><button class="btn primary" id="h-save">Guardar horario</button></div>`,
  m => { $('#h-save', m).onclick = () => {
    const filas = [...m.querySelectorAll('tr[data-dia]')].map(tr=>({dia:Number(tr.dataset.dia), abierto:tr.querySelector('.h-ab').checked, abre:tr.querySelector('.h-de').value, cierra:tr.querySelector('.h-a').value}));
    const mal = filas.find(f=>f.abierto && (!f.abre || !f.cierra || f.cierra <= f.abre));
    if (mal){ $('#h-err').textContent = `Revisa el ${DIAS_L[mal.dia].toLowerCase()}: la hora de cierre debe ser después de la de apertura.`; return; }
    guardarCon($('#h-save'), $('#h-err'), async () => {
      for (const f of filas){
        const a = S.db.horarios.find(h=>h.sucursal_id===s && h.dia===f.dia);
        if (a && a.abierto===f.abierto && a.abre===f.abre && a.cierra===f.cierra) continue;
        reemplazarHorario(await api.editarDonde('horarios', {sucursal_id:s, dia:f.dia}, {abierto:f.abierto, abre:f.abre, cierra:f.cierra}));
      }
      closeModal();
    }, 'Horario guardado');
  }; });
}
function reemplazarHorario(h){ const i = S.db.horarios.findIndex(x=>x.sucursal_id===h.sucursal_id && x.dia===h.dia); if (i>=0) S.db.horarios[i] = h; else S.db.horarios.push(h); }

// ---------- WhatsApp: recordatorios de citas ----------
function avisosCitas(filtro=inScope){
  if (!agendaOn()) return {antes:[], hoy:[]};
  const hoy = hoyKey(), manana = dkey(addDays(todayDate(), 1)), ahora = nowMin();
  const vivas = S.db.citas.filter(filtro).filter(c=>['agendada','confirmada'].includes(c.estado));
  return { antes: vivas.filter(c=>c.fecha===manana && !c.avisado_antes).sort(porHora),
           hoy:   vivas.filter(c=>c.fecha===hoy && !c.avisado_hoy && minDe(c.hora) > ahora).sort(porHora) };
}
const DEF_CITA_CONF = '¡Hola {nombre}! ✂️ Tu cita en {negocio}, sucursal {sucursal}, quedó apartada para el {fecha} a las {hora} con {peluquero} ({servicio}). ¡Te esperamos! Si necesitas cambiarla, responde este mensaje.';
function textoCita(c, cual){
  const cfg = cfgDe(c.sucursal_id);
  const tpl = cual==='confirmacion' ? (cfg.plantilla_cita_confirmacion || DEF_CITA_CONF) : cual==='antes' ? (cfg.plantilla_cita_antes || '¡Hola {nombre}! ✂️ Te recordamos tu cita mañana {fecha} a las {hora} con {peluquero} en {negocio}, sucursal {sucursal}. ¿Nos confirmas tu asistencia?') : (cfg.plantilla_cita_hoy || '¡Hola {nombre}! ✂️ Hoy te esperamos a las {hora} con {peluquero} en {negocio}, sucursal {sucursal}. Si no puedes venir, avísanos por aquí.');
  const vars = {nombre:firstName(c.nombre), nombre_completo:c.nombre, fecha: cual==='confirmacion' ? fmtLargo(c.fecha).toLowerCase() : fmtCorto(c.fecha), hora:c.hora, peluquero:firstName(pelName(c.peluquero_id)), servicio:c.servicio,
                sucursal:sucName(c.sucursal_id), negocio:negocioDe(c.sucursal_id), agenda:linkAgenda(c.sucursal_id)};
  return String(tpl).replace(/\{(\w+)\}/g, (m,k)=> vars[k] ?? m);
}
function avisosCitasHtml(){
  const a = avisosCitas(); const manana = dkey(addDays(todayDate(), 1));
  const item = (c, cual) => { const t = textoCita(c, cual); return `<div class="msg">
      <div><b>${esc(c.nombre)}</b> <span class="small muted">· ${fmtPhone(c.telefono)}</span>
        <div class="small"><span class="tag ${c.estado==='confirmada'?'ok':'warn'}">${c.hora}</span> ${esc(c.servicio)} con ${esc(firstName(pelName(c.peluquero_id)))} · ${ESTADOS[c.estado][0].toLowerCase()}${c.origen==='cliente'?' · 🌐 en línea':''}</div>
        <div class="bubble">${esc(t)}</div></div>
      <div class="msg-actions"><a class="btn wa sm" href="${waLink(c.telefono, t)}" target="_blank" rel="noopener" data-ag="aviso" data-id="${c.id}" data-cual="${cual}">Enviar por WhatsApp</a>
        <button class="btn sm" data-ag="aviso" data-id="${c.id}" data-cual="${cual}">Marcar enviado</button>
        ${c.estado==='agendada'?`<button class="btn ghost sm" data-ag="estado" data-e="confirmada" data-id="${c.id}">Ya confirmó</button>`:''}</div></div>`; };
  return `<div class="card"><h3>Mañana · ${fmtLargo(manana)}</h3><p class="small muted" style="margin-top:-6px">Recordatorio un día antes, para que confirmen.</p>
      ${a.antes.length ? a.antes.map(c=>item(c,'antes')).join('') : '<div class="empty">Sin recordatorios pendientes para mañana 👌</div>'}</div>
    <div class="card section"><h3>Hoy</h3><p class="small muted" style="margin-top:-6px">Aviso del mismo día para las citas que faltan.</p>
      ${a.hoy.length ? a.hoy.map(c=>item(c,'hoy')).join('') : '<div class="empty">Sin avisos pendientes para hoy 👌</div>'}</div>`;
}

// ---------- Eventos de la agenda ----------
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-ag]'); if (!t) return;
  const a = t.dataset.ag; const id = t.dataset.id;
  if (t.tagName === 'A' && t.getAttribute('href') === '#') e.preventDefault();
  if (a==='dia'){ const d = Number(t.dataset.d); ui.agFecha = d===0 ? hoyKey() : dkey(addDays(parseKey(ui.agFecha || hoyKey()), d)); render(); }
  else if (a==='modo'){ ui.agModo = t.dataset.m; render(); }
  else if (a==='nueva') modalCita(null, {});
  else if (a==='slot') modalCita(null, {pel:t.dataset.pel, hora:t.dataset.h, fecha:ui.agFecha});
  else if (a==='ver'){ if (t.closest('#modal-root')) closeModal(); const c = S.db.citas.find(x=>x.id===id); if (c && ui.view!=='agenda'){ ui.view='agenda'; } if (c){ ui.agFecha = c.fecha; render(); } modalVerCita(id); }
  else if (a==='estado') cambiarEstadoCita(id, t.dataset.e, t);
  else if (a==='cancelar'){ const c = S.db.citas.find(x=>x.id===id); confirmar(`¿Cancelar la cita de <b>${esc(c.nombre)}</b> del ${fmtCorto(c.fecha)} a las ${c.hora}? El horario queda libre.`, async()=>{ reemplazar('citas', await api.editar('citas', id, {estado:'cancelada'})); toast('Cita cancelada'); }); }
  else if (a==='mover'){ const c = S.db.citas.find(x=>x.id===id); closeModal(); modalCita(c); }
  else if (a==='llego') llegoCita(id);
  else if (a==='historial'){ closeModal(); abrirCliente(t.dataset.cid); }
  else if (a==='enlace') modalEnlace();
  else if (a==='copiar'){ navigator.clipboard.writeText(t.dataset.url).then(()=>toast('Enlace copiado'), ()=>toast('Selecciona el enlace y cópialo')); }
  else if (a==='horario') modalHorario();
  else if (a==='cerrar-envio') setTimeout(closeModal, 50);
  else if (a==='aviso'){
    const campo = t.dataset.cual==='antes' ? 'avisado_antes' : 'avisado_hoy';
    try { reemplazar('citas', await api.editar('citas', id, {[campo]: true})); if (t.tagName!=='A') toast('Marcado como enviado'); render(); }
    catch(err){ toast(api.traducirError(err)); }
  }
});
document.addEventListener('change', e => {
  if (e.target.id==='ag-fecha' && e.target.value){ ui.agFecha = e.target.value; render(); }
});

// =====================================================================
//  PÁGINA PÚBLICA PARA AGENDAR  (#agendar  o  #agendar-<sucursal>)
// =====================================================================
const PUB = { sucs:null, suc:null, info:null, serv:null, pel:null, fecha:null, hora:null, horas:null, nombre:'', tel:'', hecho:null, err:'', enviando:false, pedido:0 };
const esPublica = () => /^#agendar/.test(location.hash);
async function iniciarPublica(){
  closeModal();
  $('#root').innerHTML = cargandoView('Cargando agenda…');
  Object.assign(PUB, {suc:null, info:null, serv:null, pel:null, fecha:null, hora:null, horas:null, hecho:null, err:''});
  try {
    const lic = await api.licencia();
    if (lic?.estado === 'suspendida'){
      $('#root').innerHTML = `${demoBar()}<div class="pub"><div class="pole"></div><header class="pub-head"><h1>${esc(lic.negocio || 'Barbería')}</h1></header>
        <main class="pub-main"><div class="card lic-susp"><div style="font-size:42px">📅</div><h2>Agenda en línea no disponible</h2>
        <p class="muted">Por el momento no es posible apartar citas en línea. Para agendar, comunícate directamente con la barbería.</p></div></main></div>`;
      return;
    }
    PUB.sucs = await api.rpc('agenda_publica_sucursales');
    const m = location.hash.match(/^#agendar-([\w-]+)/);
    const elegida = m && PUB.sucs.find(s=>s.id===m[1]) ? m[1] : (PUB.sucs.length===1 ? PUB.sucs[0].id : null);
    if (elegida) await pubSucursal(elegida);
    renderPublica();
  } catch(e){
    $('#root').innerHTML = `<div class="pub"><div class="pole"></div><div class="pub-main"><div class="card"><h2>No se pudo cargar la agenda</h2>
      <p class="muted">${esc(api.traducirError(e))}</p><button class="btn primary" data-pub="reintentar">Reintentar</button></div></div></div>`;
  }
}
async function pubSucursal(id){
  PUB.suc = id; PUB.info = await api.rpc('agenda_publica_info', {p_sucursal:id});
  PUB.serv = PUB.info.servicios.length===1 ? PUB.info.servicios[0].id : null; PUB.pel = null; PUB.fecha = null; PUB.hora = null; PUB.horas = null;
}
function pubDias(){
  const dias = []; const max = Math.min(14, PUB.info?.dias_max || 14);
  for (let i=0; i<=max; i++){
    const d = addDays(todayDate(), i); const k = dkey(d); const h = PUB.info.horarios.find(x=>x.dia===d.getDay());
    const pel = PUB.pel ? PUB.info.peluqueros.find(p=>p.id===PUB.pel) : null;
    const cerrado = !h || !h.abierto || (pel && (pel.descanso||[]).includes(d.getDay())) || (i===0 && h && minDe(h.cierra) - 30 <= nowMin());
    dias.push({k, d, cerrado, etiqueta: i===0 ? 'Hoy' : i===1 ? 'Mañana' : DIAS_C[d.getDay()], num: `${d.getDate()} ${MESES[d.getMonth()]}`});
  }
  return dias;
}
async function pubCargarHoras(){
  const yo = ++PUB.pedido; PUB.horas = null; PUB.hora = null; renderPublica();
  try { const r = await api.rpc('agenda_disponibilidad', {p_sucursal:PUB.suc, p_fecha:PUB.fecha, p_servicio:PUB.serv, p_peluquero:PUB.pel || null});
    if (yo !== PUB.pedido) return; PUB.horas = r; }
  catch(e){ if (yo !== PUB.pedido) return; PUB.horas = []; PUB.err = api.traducirError(e); }
  renderPublica(); document.getElementById('pub-horas')?.scrollIntoView({behavior:'smooth', block:'start'});
}
function renderPublica(){
  const negocio = PUB.info?.negocio || PUB.sucs?.[0]?.negocio || 'Barbería';
  document.title = `Agenda tu cita · ${negocio}`;
  const paso = (n, titulo, contenido, listo, elegido) => `<section class="pub-paso ${listo?'listo':''}" id="pub-paso-${n}"><div class="pub-num">${listo?'✓':n}</div><div style="flex:1;min-width:0">
      ${listo && elegido ? `<div class="pub-elegido"><div><div class="tiny">${titulo}</div><b>${elegido}</b></div><button class="btn ghost sm" data-pub="cambiar" data-v="${n}">Cambiar</button></div>` : `<h3>${titulo}</h3>${contenido}`}</div></section>`;
  let html = '';
  if (PUB.hecho){
    const h = PUB.hecho;
    html = `<div class="card pub-ok"><div style="font-size:42px">✅</div><h2>¡Listo, ${esc(firstName(PUB.nombre))}! Tu cita quedó apartada</h2>
      <div class="pub-resumen"><div>📅 <b>${fmtLargo(h.fecha)}</b> a las <b>${h.hora}</b></div><div>✂️ ${esc(h.servicio)} con <b>${esc(h.peluquero)}</b></div><div>📍 ${esc(h.negocio||negocio)} · Sucursal ${esc(h.sucursal)}</div></div>
      <p class="muted">Te enviaremos un recordatorio por WhatsApp. Si necesitas cambiarla o cancelarla, escríbenos por WhatsApp.</p>
      <button class="btn primary" data-pub="otra">Apartar otra cita</button></div>`;
  } else {
    const sucOk = !!PUB.suc;
    if (PUB.sucs && PUB.sucs.length > 1)
      html += paso(1, 'Sucursal', `<div class="pub-opciones">${PUB.sucs.map(s=>`<button class="pub-op ${PUB.suc===s.id?'on':''}" data-pub="suc" data-v="${s.id}"><b>${esc(s.nombre)}</b></button>`).join('')}</div>`, sucOk, sucOk && esc(PUB.info.sucursal));
    if (sucOk){
      const sv = PUB.info.servicios.find(x=>x.id===PUB.serv);
      html += paso(2, 'Servicio', PUB.info.servicios.length ? `<div class="pub-opciones">${PUB.info.servicios.map(x=>`<button class="pub-op ${PUB.serv===x.id?'on':''}" data-pub="serv" data-v="${x.id}"><b>${esc(x.nombre)}</b><span>${x.duracion_min} min · ${money(x.precio)}</span></button>`).join('')}</div>` : '<p class="muted">Por ahora no hay servicios disponibles en línea.</p>', !!sv, sv && `${esc(sv.nombre)} <span class="tiny">· ${sv.duracion_min} min · ${money(sv.precio)}</span>`);
      if (sv){
        html += paso(3, 'Peluquero', `<div class="pub-opciones">
          <button class="pub-op ${PUB.pel===''?'on':''}" data-pub="pel" data-v=""><b>El que esté libre</b><span>Más horarios disponibles</span></button>
          ${PUB.info.peluqueros.map(p=>`<button class="pub-op ${PUB.pel===p.id?'on':''}" data-pub="pel" data-v="${p.id}"><b>${esc(p.nombre)}</b></button>`).join('')}</div>`, PUB.pel!==null, PUB.pel===null ? '' : PUB.pel==='' ? 'El que esté libre' : esc(PUB.info.peluqueros.find(p=>p.id===PUB.pel)?.nombre||''));
      }
      if (sv && PUB.pel!==null){
        html += paso(4, 'Día', `<div class="pub-dias">${pubDias().map(d=>`<button class="pub-dia ${PUB.fecha===d.k?'on':''}" data-pub="dia" data-v="${d.k}" ${d.cerrado?'disabled':''}><span>${d.etiqueta}</span><b>${d.num}</b>${d.cerrado?'<small>cerrado</small>':''}</button>`).join('')}</div>`, !!PUB.fecha, PUB.fecha && fmtLargo(PUB.fecha));
      }
      if (PUB.fecha){
        let horas;
        if (PUB.horas === null) horas = '<p class="muted">Buscando horarios libres…</p>';
        else if (!PUB.horas.length) horas = `<p class="muted">${PUB.err ? esc(PUB.err) : 'No quedan horarios libres este día. Prueba con otro día'+(PUB.pel?' o con "El que esté libre"':'')+'.'}</p>`;
        else {
          const grupo = (t, f) => { const hs = PUB.horas.filter(f); return hs.length ? `<div class="tiny" style="margin:8px 0 4px;font-weight:700">${t}</div><div class="horas">${hs.map(x=>`<button class="hora ${PUB.hora===x.hora?'on':''}" data-pub="hora" data-v="${x.hora}">${x.hora}</button>`).join('')}</div>` : ''; };
          horas = grupo('Mañana', x=>minDe(x.hora) < 13*60) + grupo('Tarde', x=>minDe(x.hora) >= 13*60 && minDe(x.hora) < 18*60) + grupo('Noche', x=>minDe(x.hora) >= 18*60);
        }
        html += `<div id="pub-horas"></div>` + paso(5, 'Hora', horas, !!PUB.hora, PUB.hora && `${PUB.hora} hrs`);
      }
      if (PUB.hora){
        const pelTxt = PUB.pel ? PUB.info.peluqueros.find(p=>p.id===PUB.pel)?.nombre : 'el que esté libre';
        html += paso(6, 'Tus datos', `
          <div class="pub-resumen" style="margin-bottom:12px"><div>📅 <b>${fmtLargo(PUB.fecha)}</b> a las <b>${PUB.hora}</b></div><div>✂️ ${esc(sv.nombre)} con <b>${esc(pelTxt)}</b></div></div>
          <div class="field"><label>Nombre completo</label><input type="text" id="pub-nombre" autocomplete="name" value="${esc(PUB.nombre)}" placeholder="Ej. Juan Pérez"></div>
          <div class="field"><label>WhatsApp (10 dígitos)</label><input type="tel" id="pub-tel" autocomplete="tel" inputmode="numeric" value="${esc(PUB.tel)}" placeholder="55 1234 5678"></div>
          <div class="err" id="pub-err">${esc(PUB.err)}</div>
          <button class="btn primary pub-confirmar ${PUB.enviando?'busy':''}" data-pub="confirmar">Confirmar cita</button>
          <p class="tiny">Usaremos tu WhatsApp solo para recordarte tu cita.</p>`, false);
      }
    }
  }
  $('#root').innerHTML = `${demoBar()}<div class="pub"><div class="pole"></div>
    <header class="pub-head"><h1>${esc(negocio)}</h1><div class="muted">${PUB.suc && PUB.info ? 'Sucursal '+esc(PUB.info.sucursal)+' · ' : ''}Aparta tu cita en línea</div></header>
    <main class="pub-main">${html}</main></div>`;
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-pub]'); if (!t || t.disabled) return;
  const a = t.dataset.pub, v = t.dataset.v; PUB.err = '';
  const ir = n => setTimeout(()=>document.getElementById('pub-paso-'+n)?.scrollIntoView({behavior:'smooth', block:'start'}), 30);
  try {
    if (a==='reintentar') return iniciarPublica();
    if (a==='suc'){ $('#root').classList.add('cargando'); await pubSucursal(v); $('#root').classList.remove('cargando'); renderPublica(); ir(2); }
    else if (a==='serv'){ PUB.serv = v; PUB.fecha = null; PUB.hora = null; renderPublica(); ir(3); }
    else if (a==='pel'){ PUB.pel = v; if (PUB.fecha && pubDias().find(d=>d.k===PUB.fecha)?.cerrado) PUB.fecha = null; PUB.hora = null; if (PUB.fecha) pubCargarHoras(); else { renderPublica(); ir(4); } }
    else if (a==='dia'){ PUB.fecha = v; pubCargarHoras(); }
    else if (a==='hora'){ PUB.hora = v; renderPublica(); ir(6); setTimeout(()=>$('#pub-nombre')?.focus(), 350); }
    else if (a==='otra'){ Object.assign(PUB, {hecho:null, fecha:null, hora:null, horas:null}); renderPublica(); }
    else if (a==='cambiar'){
      const n = Number(v);
      if (n===1){ Object.assign(PUB, {suc:null, info:null, serv:null, pel:null, fecha:null, hora:null, horas:null}); }
      if (n===2){ Object.assign(PUB, {serv:null, fecha:null, hora:null, horas:null}); }
      if (n===3){ Object.assign(PUB, {pel:null, fecha:null, hora:null, horas:null}); }
      if (n===4){ Object.assign(PUB, {fecha:null, hora:null, horas:null}); }
      if (n===5){ PUB.hora = null; }
      renderPublica(); ir(n);
    }
    else if (a==='confirmar'){
      PUB.nombre = $('#pub-nombre').value; PUB.tel = $('#pub-tel').value;
      const nombre = PUB.nombre.trim().replace(/\s+/g,' '); const tel = PUB.tel.replace(/\D/g,'').replace(/^52(?=\d{10}$)/,'');
      if (nombre.length < 3) { $('#pub-err').textContent = 'Escribe tu nombre completo.'; return; }
      if (!/^\d{10}$/.test(tel)) { $('#pub-err').textContent = 'El WhatsApp debe tener 10 dígitos.'; return; }
      t.classList.add('busy');
      try {
        PUB.hecho = await api.rpc('agendar_cita_publica', {p_sucursal:PUB.suc, p_fecha:PUB.fecha, p_hora:PUB.hora, p_servicio:PUB.serv, p_peluquero:PUB.pel || null, p_nombre:nombre, p_telefono:tel});
        renderPublica(); window.scrollTo({top:0, behavior:'smooth'});
      } catch(err){
        const msg = api.traducirError(err); t.classList.remove('busy');
        if (/ya no está disponible|se acaba de ocupar/i.test(msg)){ PUB.err = msg; const f = PUB.fecha; PUB.fecha = f; await pubCargarHoras(); PUB.err = ''; toast(msg); }
        else $('#pub-err').textContent = msg;
      }
    }
  } catch(err){ toast(api.traducirError(err)); }
});
window.addEventListener('hashchange', () => { if (esPublica()) iniciarPublica(); else if (!S.perfil) iniciar(); });


// ---------- Avisos en vivo: revisa citas nuevas cada 30 segundos ----------
let revisandoCitas = false;
const firmaCitas = arr => arr.map(c=>[c.id,c.estado,c.fecha,c.hora,c.peluquero_id,c.servicio_id,c.avisado_antes,c.avisado_hoy,c.cliente_id].join('|')).sort().join(';');
function sonarAviso(){
  try { const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [[880,0],[1320,.16]].forEach(([f,t])=>{ const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.type = 'sine';
      g.gain.setValueAtTime(.0001, ctx.currentTime+t); g.gain.exponentialRampToValueAtTime(.25, ctx.currentTime+t+.02); g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime+t+.35);
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime+t); o.stop(ctx.currentTime+t+.4); });
    setTimeout(()=>ctx.close(), 1200);
  } catch(e){}
}
function escribiendo(){ const a = document.activeElement; return !!(a && a.closest && a.closest('#root') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); }
async function revisarCitas(){
  if (revisandoCitas || !S.perfil || !S.db || !agendaOn() || esPublica()) return;
  revisandoCitas = true;
  try {
    const desde = dkey(addDays(todayDate(), -1));
    const filas = await api.citasDesde(desde);
    if (!S.db) return;
    const conocidas = new Set(S.db.citas.map(c=>c.id));
    const llegaron = filas.filter(c=>!conocidas.has(c.id) && c.origen==='cliente' && inScope(c));
    if (firmaCitas(S.db.citas.filter(c=>c.fecha>=desde)) !== firmaCitas(filas)){
      S.db.citas = S.db.citas.filter(c=>c.fecha < desde).concat(filas);
      if (escribiendo()) actualizarMenu(); else render();
    }
    if (puedeOperar() && llegaron.length){
      const c = llegaron.sort(porHora)[0];
      toast(llegaron.length===1 ? `🌐 Nueva cita en línea: ${firstName(c.nombre)} · ${fmtCorto(c.fecha)} ${c.hora}` : `🌐 ${llegaron.length} citas nuevas en línea`);
      sonarAviso();
    }
  } catch(e){ /* sin conexión: se vuelve a intentar en la siguiente revisión */ }
  finally { revisandoCitas = false; }
}
setInterval(revisarCitas, 30000);
window.addEventListener('focus', revisarCitas);
document.addEventListener('visibilitychange', ()=>{ if (!document.hidden) revisarCitas(); });

// ---------- licencia (renta anual) ----------
// La fecha de vencimiento solo la cambia el administrador en Supabase (tabla licencia).
const fmtLic = k => { const d = parseKey(k); return `${d.getDate()} de ${MESES_L[d.getMonth()]} de ${d.getFullYear()}`; };
function licBoton(cls=''){
  const l = S.lic || {};
  return l.telefono ? `<a class="btn wa ${cls}" href="${waLink(l.telefono, `Hola, quiero renovar el servicio del sistema de ${l.negocio || 'la barbería'}.`)}" target="_blank" rel="noopener">Renovar por WhatsApp</a>` : '';
}
function licAviso(){
  const l = S.lic; if (!l) return '';
  const quien = esc(l.contacto || 'tu proveedor');
  if (l.estado === 'por_vencer'){
    if (ui.licOculto === hoyKey()) return '';
    const cuando = l.dias <= 0 ? 'hoy' : l.dias === 1 ? 'mañana' : `en ${l.dias} días`;
    return `<div class="lic-aviso"><div>⏳ <b>Tu servicio vence ${cuando}</b> (${fmtLic(l.vence)}). Para renovarlo, contacta a ${quien}.</div>
      <div class="lic-acc">${licBoton('sm')}<button class="btn ghost sm" data-act="lic-ocultar">Ocultar por hoy</button></div></div>`;
  }
  if (l.estado === 'gracia')
    return `<div class="lic-aviso rojo"><div>⚠️ <b>Tu servicio venció el ${fmtLic(l.vence)}.</b> El sistema seguirá funcionando hasta el ${fmtLic(l.fin_gracia)}; después se suspenderá hasta que se renueve. Contacta a ${quien}.</div>
      <div class="lic-acc">${licBoton('sm')}</div></div>`;
  return '';
}
function suspendidoView(){
  const l = S.lic || {};
  return `<div class="pub"><div class="pole"></div><main class="pub-main"><div class="card lic-susp">
    <div style="font-size:42px">🔒</div><h2>Servicio suspendido</h2>
    <p>El periodo de servicio de <b>${esc(l.negocio || 'la barbería')}</b> terminó el ${fmtLic(l.vence)}.</p>
    <p class="muted">Toda la información (clientes, cortes, citas y pagos) está guardada y segura. El sistema se reactiva en cuanto se renueve el servicio.</p>
    <p>Para renovarlo, contacta a <b>${esc(l.contacto || 'tu proveedor')}</b>${l.telefono ? ' · ' + fmtPhone(l.telefono) : ''}.</p>
    <div class="lic-acc" style="justify-content:center;margin-top:16px">${licBoton()}<button class="btn" data-act="recargar">Ya se renovó, volver a intentar</button><button class="btn ghost" data-act="logout">Cerrar sesión</button></div>
  </div></main></div>`;
}
// Revisa cada 10 minutos (y al volver a la pestaña) por si la licencia cambió
async function revisarLicencia(forzar){
  if (!S.perfil || esPublica() || (!forzar && Date.now() - S.licAt < 600000)) return;
  S.licAt = Date.now();
  try {
    const antes = S.lic?.estado || '', l = await api.licencia(); S.lic = l;
    const ahora = l?.estado || '';
    if (ahora === antes) return;
    if (ahora === 'suspendida'){ closeModal(); render(); }
    else if (antes === 'suspendida') entrar(S.perfil);
    else if (escribiendo()) actualizarMenu(); else render();
  } catch(e){ /* sin conexión: se revisa después */ }
}
setInterval(revisarLicencia, 60000);
window.addEventListener('focus', () => revisarLicencia());

// ---------- arranque y sesión ----------
async function entrar(perfil){
  S.perfil = perfil; S.db = null; ui.view='inicio'; ui.scope='todas'; ui.clienteId=null; ui.hist={}; ui.bitacora=null; render();
  try {
    S.lic = await api.licencia(); S.licAt = Date.now();
    if (S.lic?.estado === 'suspendida'){ render(); return; }
    S.db = await api.cargar(); render();
  }
  catch(e){ $('#root').innerHTML = `${demoBar()}<div class="loading"><b>No se pudieron cargar los datos.</b><div>${esc(api.traducirError(e))}</div><button class="btn" data-act="recargar">Reintentar</button> <button class="btn ghost" data-act="logout">Cerrar sesión</button></div>`; }
}
async function iniciar(){
  if (esPublica()) return iniciarPublica();
  $('#root').innerHTML = cargandoView('Conectando…');
  try { const p = await api.sesion(); if (p) return entrar(p); }
  catch(e){ toast(api.traducirError(e)); }
  render();
}

// ---------- eventos ----------
document.addEventListener('submit', async e=>{
  if (e.target.id!=='login') return; e.preventDefault();
  const btn = $('#l-btn'); btn.classList.add('busy'); $('#l-err').textContent='';
  try { const p = await api.login($('#l-email').value.trim(), $('#l-pass').value); await entrar(p); }
  catch(err){ $('#l-err') && ($('#l-err').textContent = api.traducirError(err)); }
  finally { btn.classList.remove('busy'); }
});
document.addEventListener('click', async e=>{
  const t = e.target.closest('[data-go],[data-act],[data-demo],[data-scope],[data-cliente],[data-periodo],[data-msgtab],[data-mark],[data-send],[data-bitf],[data-overlay]');
  if (!t) return;
  if (t.hasAttribute('data-overlay')){ if (e.target===t) closeModal(); return; }
  if (t.dataset.demo){ entrar(await api.login(t.dataset.demo)); return; }
  if (t.dataset.go){ ui.view=t.dataset.go; ui.clienteId=null; if (ui.view==='bitacora') cargarBitacora(); render(); window.scrollTo(0,0); return; }
  if (t.dataset.scope){ ui.scope=t.dataset.scope; ui.cortesPel=''; render(); return; }
  if (t.dataset.cliente){ abrirCliente(t.dataset.cliente); return; }
  if (t.dataset.periodo){ ui.periodo=t.dataset.periodo; ui.pagoAbierto=null; render(); return; }
  if (t.dataset.msgtab){ ui.msgTab=t.dataset.msgtab; render(); return; }
  if (t.dataset.bitf){ ui.bitFiltro=t.dataset.bitf; render(); return; }
  if (t.dataset.send || t.dataset.mark){
    const cid = t.dataset.send || t.dataset.mark; const tipo = t.dataset.tipo;
    try { S.db.mensajes.push(await api.crear('mensajes', {sucursal_id:S.perfil.sucursal_id, cliente_id:cid, tipo, fecha: tipo==='cumple' && t.dataset.fecha ? t.dataset.fecha : hoyKey()})); if (t.dataset.mark) toast('Marcado como enviado'); if (t.closest('#modal-root')) closeModal(); render(); }
    catch(err){ toast(api.traducirError(err)); }
    return;
  }
  const a = t.dataset.act; const id = t.dataset.id;
  if (a==='cerrar') closeModal();
  else if (a==='logout'){ await api.logout(); S.perfil=null; S.db=null; S.lic=null; render(); }
  else if (a==='lic-ocultar'){ ui.licOculto = hoyKey(); try { sessionStorage.setItem('lic-oculto', ui.licOculto); } catch(e){} render(); }
  else if (a==='recargar'){ entrar(S.perfil); }
  else if (a==='reset-demo') confirmar('Se borrarán los cambios hechos en la demostración.', async()=>{ api.reiniciar(); });
  else if (a==='nuevo-cliente') modalCliente();
  else if (a==='editar-cliente') modalCliente(cliById(ui.clienteId));
  else if (a==='nuevo-corte') modalCorte(t.dataset.cid || null, false);
  else if (a==='repetir') modalCorte(t.dataset.cid, true);
  else if (a==='volver'){ ui.clienteId=null; render(); }
  else if (a==='borrar-corte') confirmar('¿Eliminar este corte del historial? También se quita del cálculo de pagos. <b>El dueño verá en la bitácora que se eliminó.</b>', async()=>{
      await api.borrar('cortes', id); S.db.cortes = S.db.cortes.filter(c=>c.id!==id); for (const k in ui.hist) ui.hist[k] = ui.hist[k].filter(c=>c.id!==id); toast('Corte eliminado'); });
  else if (a==='detalle-pago'){ ui.pagoAbierto = ui.pagoAbierto===id ? null : id; render(); }
  else if (a==='pagar'){
    const p = S.db.peluqueros.find(x=>x.id===id); const rg = rango(ui.periodo); const f = resumenPago(p, rg);
    confirmar(`Registrar pago a <b>${esc(p.nombre)}</b> por <b>${money(f.total)}</b> (${fmtShort(rg[0])} al ${fmtShort(rg[1])}).`, async()=>{
      S.db.pagos.push(await api.crear('pagos', {sucursal_id:S.perfil.sucursal_id, peluquero_id:p.id, desde:rg[0], hasta:rg[1], monto:f.total, fecha:hoyKey()})); toast('Pago registrado'); });
  }
  else if (a==='despagar') confirmar('¿Deshacer este pago? Volverá a aparecer como pendiente.', async()=>{ await api.borrar('pagos', id); S.db.pagos = S.db.pagos.filter(x=>x.id!==id); });
  else if (a==='ajuste') modalAjuste(S.db.peluqueros.find(x=>x.id===id));
  else if (a==='recibo') modalRecibo(S.db.peluqueros.find(x=>x.id===id));
  else if (a==='borrar-ajuste') guardarCon(t, null, async()=>{ await api.borrar('ajustes', id); S.db.ajustes = S.db.ajustes.filter(x=>x.id!==id); }, 'Ajuste quitado');
  else if (a==='nuevo-pel') modalPeluquero();
  else if (a==='editar-pel') modalPeluquero(S.db.peluqueros.find(p=>p.id===id));
  else if (a==='nuevo-serv') modalServicio();
  else if (a==='editar-tarjeta') modalTarjeta();
  else if (a==='editar-serv') modalServicio(S.db.servicios.find(s=>s.id===id));
  else if (a==='recargar-bitacora'){ ui.bitacora=null; render(); cargarBitacora(); }
  else if (a==='guardar-cfg'){
    const dias = Number($('#cfg-dias').value);
    if (!(dias>=7 && dias<=90)){ $('#cfg-err').textContent='Los días deben estar entre 7 y 90.'; return; }
    const cambios = {negocio:$('#cfg-negocio').value.trim()||'Barbería', plantilla_cumple:$('#cfg-cumple').value, plantilla_recordatorio:$('#cfg-rec').value, dias_recordatorio:dias};
    if ($('#cfg-gratis')) cambios.plantilla_gratis = $('#cfg-gratis').value;
    if ($('#cfg-cita-antes')){ cambios.plantilla_cita_antes = $('#cfg-cita-antes').value; cambios.plantilla_cita_hoy = $('#cfg-cita-hoy').value; }
    if ($('#cfg-cita-conf')) cambios.plantilla_cita_confirmacion = $('#cfg-cita-conf').value;
    guardarCon(t, $('#cfg-err'), async()=>{ reemplazar('config', await api.editar('config', S.perfil.sucursal_id, cambios, 'sucursal_id'), 'sucursal_id'); }, 'Mensajes guardados');
  }
  else if (a==='copiar-pagos'){
    const rg = rango(ui.periodo);
    const txt = `Pagos ${rg[2].toLowerCase()} (${fmtShort(rg[0])} al ${fmtShort(rg[1])})${scopeSuc()?' · Sucursal '+sucName(scopeSuc()):''}\n` + S.db.peluqueros.filter(inScope).map(p=>resumenPago(p, rg)).filter(f=>f.n||f.ajustes.length).map(f=>`• ${f.p.nombre}: ${f.n} cortes → ${money(f.total)}${f.pagado?' ✓ pagado':' (pendiente)'}`).join('\n');
    navigator.clipboard.writeText(txt).then(()=>toast('Resumen copiado'), ()=>openModal('Resumen de pagos', `<textarea rows="8" readonly>${esc(txt)}</textarea>`));
  }
});
document.addEventListener('input', e=>{
  if (e.target.id==='q'){ ui.q=e.target.value; const pos=e.target.selectionStart; render(); const q=$('#q'); q.focus(); q.setSelectionRange(pos,pos); }
});
document.addEventListener('change', e=>{
  if (e.target.id==='cortes-periodo'){ ui.cortesPeriodo=e.target.value; render(); }
  if (e.target.id==='cortes-pel'){ ui.cortesPel=e.target.value; render(); }
});
document.addEventListener('keydown', e=>{ if (e.key==='Escape') closeModal(); });

iniciar();
