/* Auvryz Desk: archivio dati.
   Stessa interfaccia per due modalità:
   - LOCALE: tutto nel browser (localStorage), per provare e per le demo.
   - CLOUD: Supabase (config.js con supabaseUrl e supabaseAnonKey), con accesso via email e aggiornamenti in tempo reale.
   Tabelle: tenants, resources, services, customers, bookings, orders, calls */
(function(){
'use strict';
const CFG=window.AUVRYZ||{};
const TABLES=['resources','services','customers','bookings','orders','calls'];
const uid=()=>(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
const listeners=new Set();
const emit=(table,kind,row)=>listeners.forEach(f=>{try{f(table,kind,row)}catch(e){console.error(e)}});

/* ---------------- LOCALE ---------------- */
const KEY='auvryz-desk-v1',SEL='auvryz-desk-locale';
const Local={
  mode:'locale',
  db:null,
  load(){try{this.db=JSON.parse(localStorage.getItem(KEY)||'null')}catch{this.db=null}
    if(!this.db)this.db={tenant:null};TABLES.forEach(t=>this.db[t]=this.db[t]||[]);return this.db},
  save(){try{localStorage.setItem(KEY,JSON.stringify(this.db))}catch(e){console.warn('Spazio locale pieno',e)}},
  async init(){this.load();
    try{this.bc=new BroadcastChannel('auvryz-desk');this.bc.onmessage=e=>{this.load();emit(e.data.t,e.data.k,e.data.r)}}catch{}
    return {user:{email:'locale'},tenant:this.db.tenant}},
  _sync(t,k,r){this.save();try{this.bc&&this.bc.postMessage({t,k,r})}catch{};emit(t,k,r)},
  async tenant(){return this.db.tenant},
  async saveTenant(t){this.db.tenant={...(this.db.tenant||{id:uid()}),...t};this._sync('tenants','update',this.db.tenant);return this.db.tenant},
  async list(t){return [...this.db[t]]},
  async insert(t,row){const r={id:uid(),created_at:new Date().toISOString(),...row};this.db[t].push(r);this._sync(t,'insert',r);return r},
  async update(t,id,patch){const r=this.db[t].find(x=>x.id===id);if(!r)return null;Object.assign(r,patch);this._sync(t,'update',r);return r},
  async remove(t,id){this.db[t]=this.db[t].filter(x=>x.id!==id);this._sync(t,'delete',{id})},
  async bulk(t,rows){rows.forEach(row=>this.db[t].push({id:uid(),created_at:new Date().toISOString(),...row}));this._sync(t,'bulk',null)},
  async wipe(){TABLES.forEach(t=>this.db[t]=[]);this._sync('*','wipe',null)},
  async signOut(){},
  tenants:[],isTeam:false,choose(){},async members(){return [{email:'tu (modalità prova)',role:'owner'}]}
};

/* ---------------- CLOUD (Supabase) ---------------- */
const Cloud={
  mode:'cloud',sb:null,tid:null,cache:{},
  async lib(){if(window.supabase)return window.supabase;
    await new Promise((ok,ko)=>{const s=document.createElement('script');s.src='../assets/vendor/supabase.js';s.onload=ok;s.onerror=ko;document.head.appendChild(s)});
    return window.supabase},
  async init(){
    // errori nel link dell'email (scaduto, già usato…): li leggo prima che il client pulisca l'indirizzo
    const hp=new URLSearchParams(location.hash.slice(1)),qp=new URLSearchParams(location.search);
    const linkErr=hp.get('error_description')||qp.get('error_description');
    const recovery=hp.get('type')==='recovery';
    const lib=await this.lib();
    this.sb=lib.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit'}});
    const {data:{session}}=await this.sb.auth.getSession();
    // tolgo token o errori dall'indirizzo, così non restano nella cronologia e non disturbano il menu
    if(/access_token|refresh_token|error=|type=/.test(location.hash)||qp.has('error')||qp.has('code'))history.replaceState(null,'',location.pathname+(qp.has('locale')?'?locale':''));
    if(!session)return {user:null,linkErr:linkErr?linkErr.replace(/\+/g,' '):null};
    this.mustChange=recovery||!!(session.user.user_metadata&&session.user.user_metadata.cambia_password);
    const [{data:mem,error},{data:team}]=await Promise.all([
      this.sb.from('desk_members').select('tenant_id,role,email,desk_tenants(id,name,type)').eq('email',(session.user.email||'').toLowerCase()),
      this.sb.rpc('desk_sono_team')]);
    if(error)throw error;
    this.isTeam=!!team;
    this.tenants=(mem||[]).filter(m=>m.desk_tenants).map(m=>({id:m.tenant_id,role:m.role,name:m.desk_tenants.name,type:m.desk_tenants.type})).sort((a,b)=>a.name.localeCompare(b.name));
    if(!this.tenants.length)return {user:session.user,tenant:null,noAccess:true,isTeam:this.isTeam};
    let pick=null;try{pick=localStorage.getItem(SEL)}catch{}
    const cur=this.tenants.find(t=>t.id===pick)||this.tenants[0];
    this.tid=cur.id;this.role=cur.role;
    this._realtime();
    return {user:session.user,tenant:await this.tenant(),isTeam:this.isTeam};
  },
  redirect(){return location.hostname.endsWith('github.io')?'https://auvryzstudio.github.io/desk/':location.origin+location.pathname},
  async signIn(email){const {error}=await this.sb.auth.signInWithOtp({email,options:{emailRedirectTo:this.redirect(),shouldCreateUser:false}});if(error)throw error},
  async signInPassword(email,password){const {error}=await this.sb.auth.signInWithPassword({email,password});if(error)throw error},
  async setPassword(password){const {error}=await this.sb.auth.updateUser({password,data:{cambia_password:false}});if(error)throw error;this.mustChange=false},
  async forgot(email){const {error}=await this.sb.auth.resetPasswordForEmail(email,{redirectTo:this.redirect()});if(error)throw error},
  async setAccess(email,password,role,tenant){const {data,error}=await this.sb.rpc('desk_imposta_accesso',{p_tenant:tenant||this.tid,p_email:email,p_password:password,p_role:role});if(error)throw error;return data},
  async teamLocali(){const {data,error}=await this.sb.rpc('desk_team_locali');if(error)throw error;return data||[]},
  choose(id){try{localStorage.setItem(SEL,id)}catch{}},
  async createTenant(name,type,owner){const {data,error}=await this.sb.rpc('desk_crea_locale',{p_name:name,p_type:type,p_owner_email:owner||null});if(error)throw error;this.choose(data);return data},
  async members(){const {data,error}=await this.sb.from('desk_members').select('email,role,created_at').eq('tenant_id',this.tid).order('created_at');if(error)throw error;return data},
  async addMember(email,role){const {error}=await this.sb.rpc('desk_aggiungi_membro',{p_tenant:this.tid,p_email:email,p_role:role});if(error)throw error},
  async removeMember(email){const {error}=await this.sb.rpc('desk_togli_membro',{p_tenant:this.tid,p_email:email});if(error)throw error},
  async signOut(){await this.sb.auth.signOut()},
  _realtime(){const ch=this.sb.channel('desk-'+this.tid);
    TABLES.forEach(t=>ch.on('postgres_changes',{event:'*',schema:'public',table:'desk_'+t,filter:'tenant_id=eq.'+this.tid},p=>{
      const k=p.eventType==='INSERT'?'insert':p.eventType==='DELETE'?'delete':'update';emit(t,k,p.new&&p.new.id?p.new:p.old)}));
    ch.subscribe()},
  async tenant(){const {data,error}=await this.sb.from('desk_tenants').select('id,name,type,phone,address,hours,print_width,auto_print,wa_template,ai_enabled,agent_id,created_at,slug,booking_enabled,cal_token,notify_customer,notify_owner,auto_print_bookings').eq('id',this.tid).single();if(error)throw error;return data},
  async saveTenant(t){const patch={...t};delete patch.id;delete patch.ai_secret;delete patch.cal_token;delete patch.ai_enabled;delete patch.agent_id;delete patch.created_at;
    const {data,error}=await this.sb.from('desk_tenants').update(patch).eq('id',this.tid).select('id,name,type,phone,address,hours,print_width,auto_print,wa_template,ai_enabled,agent_id,created_at,slug,booking_enabled,cal_token,notify_customer,notify_owner,auto_print_bookings').single();if(error)throw error;emit('tenants','update',data);return data},
  async list(t){const {data,error}=await this.sb.from('desk_'+t).select('*').eq('tenant_id',this.tid).order('created_at',{ascending:true}).limit(5000);if(error)throw error;return data},
  async insert(t,row){const {data,error}=await this.sb.from('desk_'+t).insert({...row,tenant_id:this.tid}).select().single();if(error)throw error;return data},
  async update(t,id,patch){const {data,error}=await this.sb.from('desk_'+t).update(patch).eq('id',id).eq('tenant_id',this.tid).select().single();if(error)throw error;return data},
  async remove(t,id){const {error}=await this.sb.from('desk_'+t).delete().eq('id',id).eq('tenant_id',this.tid);if(error)throw error},
  async bulk(t,rows){if(!rows.length)return;const {error}=await this.sb.from('desk_'+t).insert(rows.map(r=>({...r,tenant_id:this.tid})));if(error)throw error;emit(t,'bulk',null)},
  async wipe(){for(const t of ['calls','orders','bookings','customers','services','resources']){const {error}=await this.sb.from('desk_'+t).delete().eq('tenant_id',this.tid);if(error)throw error}emit('*','wipe',null)}
};

const online=!!(CFG.supabaseUrl&&CFG.supabaseAnonKey&&!new URLSearchParams(location.search).has('locale'));
window.DeskStore=Object.assign(online?Cloud:Local,{uid,TABLES,on(f){listeners.add(f);return()=>listeners.delete(f)}});
})();
if('serviceWorker' in navigator&&location.protocol==='https:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
