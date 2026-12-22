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
const KEY='auvryz-desk-v1';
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
  async signOut(){}
};

/* ---------------- CLOUD (Supabase) ---------------- */
const Cloud={
  mode:'cloud',sb:null,tid:null,cache:{},
  async lib(){if(window.supabase)return window.supabase;
    await new Promise((ok,ko)=>{const s=document.createElement('script');s.src='../assets/vendor/supabase.js';s.onload=ok;s.onerror=ko;document.head.appendChild(s)});
    return window.supabase},
  async init(){const lib=await this.lib();
    this.sb=lib.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:true,detectSessionInUrl:true}});
    const {data:{session}}=await this.sb.auth.getSession();
    if(!session)return {user:null};
    const {data:mem,error}=await this.sb.from('desk_members').select('tenant_id,role,desk_tenants(id,name,type,phone,address,hours,print_width,auto_print,wa_template,ai_enabled,agent_id,created_at,slug,booking_enabled,cal_token,notify_customer,notify_owner,auto_print_bookings)').limit(1);
    if(error)throw error;
    if(!mem||!mem.length)return {user:session.user,tenant:null,noAccess:true};
    this.tid=mem[0].tenant_id;this.role=mem[0].role;
    this._realtime();
    return {user:session.user,tenant:mem[0].desk_tenants};
  },
  async signIn(email){const {error}=await this.sb.auth.signInWithOtp({email,options:{emailRedirectTo:location.href.split('#')[0]}});if(error)throw error},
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
