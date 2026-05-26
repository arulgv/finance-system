"use strict";

/* STORAGE KEYS */
var EXPENSE_KEY   = "arul_expense_entries_v1";
var BUDGET_KEY    = "arul_category_budgets_v1";
var LOAN_KEY      = "arul_loans_v2";
var CHECKLIST_KEY = "arul_checklist_v1";
var TRIP_KEY      = "arul_trips_v1";

var CAT_ICON = {
  Grocery:"🛒", Petrol:"⛽", Travel:"🚌", Food:"🍽️",
  Alcohol:"🍺", Smoking:"🚬", Land:"🌾", "Employee Salary":"👷",
  Medical:"💊", School:"📚", Rent:"🏠", Misc:"📦"
};

var CHECKLIST_ITEMS = [
  { id:"salary",   label:"Arul salary credited" },
  { id:"wife_sal", label:"Wife salary credited" },
  { id:"emi_gold", label:"Gold EMI paid" },
  { id:"emi_hdfc", label:"HDFC Home EMI paid" },
  { id:"emi_car",  label:"Car EMI paid" },
  { id:"emi_ac",   label:"AC EMI paid" }
];

var PAGE_TITLES = { home:"Home", add:"Add Expense", insights:"Insights", loans:"Loans", more:"More" };

/* UTILITIES */
function ge(id) { return document.getElementById(id); }
function qa(sel) { return document.querySelectorAll(sel); }

var toastTimer;
function toast(msg, dur) {
  dur = dur || 2800;
  var el = ge("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function() { el.classList.remove("show"); }, dur);
}

function inr(n) {
  return "Rs." + new Intl.NumberFormat("en-IN", { maximumFractionDigits:0 }).format(Number(n)||0);
}

function todayIso() { return new Date().toISOString().slice(0,10); }
function monthKey() { return todayIso().slice(0,7); }

function parseLocalDate(s) {
  if (!s) return "";
  s = s.trim();
  var m1 = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (m1) return m1[3]+"-"+m1[2].padStart(2,"0")+"-"+m1[1].padStart(2,"0");
  var m2 = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m2) return s.slice(0,10);
  var months={jan:"01",feb:"02",mar:"03",apr:"04",may:"05",jun:"06",jul:"07",aug:"08",sep:"09",oct:"10",nov:"11",dec:"12"};
  var m3 = s.match(/(\d{1,2})[\s\-]([A-Za-z]{3})[\s\-](\d{2,4})/);
  if (m3) { var yr=m3[3].length===2?"20"+m3[3]:m3[3]; return yr+"-"+(months[m3[2].toLowerCase()]||"01")+"-"+m3[1].padStart(2,"0"); }
  return "";
}

function parseCsv(text) {
  var lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  var headers = lines[0].split(",").map(function(h){ return h.replace(/^"|"$/g,"").trim(); });
  return lines.slice(1).map(function(line) {
    var cols=[],cur="",inQ=false;
    for (var i=0;i<line.length+1;i++) {
      var ch=i<line.length?line[i]:","
      if(ch==='"'){inQ=!inQ;}else if(ch===","&&!inQ){cols.push(cur.trim());cur="";}else cur+=ch;
    }
    var row={};
    headers.forEach(function(h,i){ row[h]=(cols[i]||"").replace(/^"|"$/g,"").trim(); });
    return row;
  });
}

function csvEscape(v) {
  v = String(v||"");
  if (v.includes(",") || v.includes('"') || v.includes("\n")) return '"'+v.replace(/"/g,'""')+'"';
  return v;
}

/* NAVIGATION */
function navigateTo(page) {
  qa(".page").forEach(function(p){ p.classList.remove("active"); });
  qa(".nav-btn").forEach(function(b){ b.classList.remove("active"); });
  ge("page-"+page).classList.add("active");
  document.querySelector(".nav-btn[data-page='"+page+"']").classList.add("active");
  ge("pageTitle").textContent = PAGE_TITLES[page]||page;
  window.currentPage = page;
  onPageEnter(page);
}

function onPageEnter(page) {
  if (page==="home") renderHome();
  if (page==="add") { ge("expDate").value=todayIso(); renderTodayList(); }
  if (page==="insights") renderInsights();
  if (page==="loans") renderLoans();
  if (page==="more") { renderChecklist(); renderTripCounter(); renderSnapshot(); renderIncome(); }
}

/* EXPENSE DATA */
function loadExpenses() { try{ return JSON.parse(localStorage.getItem(EXPENSE_KEY))||[]; }catch(e){ return []; } }
function saveExpenses(r) { localStorage.setItem(EXPENSE_KEY,JSON.stringify(r)); }

function txnHtml(r) {
  var icon=CAT_ICON[r.category]||"📦";
  var note=r.notes?" · "+r.notes:"";
  return "<div class='txn-item'><div class='txn-icon'>"+icon+"</div><div class='txn-info'><div class='txn-name'>"+r.category+note+"</div><div class='txn-meta'>"+r.date+" · "+(r.city||"")+" · "+(r.payment_mode||"")+"</div></div><div class='txn-amt'>−"+inr(r.amount)+"</div></div>";
}

/* HOME PAGE */
function renderHome() {
  var rows=loadExpenses(), t=todayIso(), mon=monthKey();
  var todayAmt=rows.filter(function(r){return r.date===t;}).reduce(function(s,r){return s+Number(r.amount);},0);
  var monAmt=rows.filter(function(r){return String(r.date).startsWith(mon);}).reduce(function(s,r){return s+Number(r.amount);},0);
  var monthlyIncome=totalIncome()||83000; // uses dynamic income; falls back to 83000 if none added
  var surplus=monthlyIncome-monAmt;
  ge("kpiToday").textContent=inr(todayAmt);
  ge("kpiMonth").textContent=inr(monAmt);
  ge("kpiSurplus").textContent=inr(Math.abs(surplus));
  ge("kpiSurplus").className="kpi-val "+(surplus>=0?"good":"danger");
  ge("headerSub").textContent=new Date().toLocaleDateString("en-IN",{month:"short",year:"numeric"});
  var recent=rows.slice().sort(function(a,b){return b.date.localeCompare(a.date);}).slice(0,8);
  ge("recentList").innerHTML=recent.length?recent.map(txnHtml).join(""):"<div class='empty-state'>No expenses yet.<br>Tap <b>Add</b> below to get started.</div>";
}

/* ADD EXPENSE PAGE */
function renderTodayList() {
  var t=todayIso(), rows=loadExpenses().filter(function(r){return r.date===t;});
  ge("todayList").innerHTML=rows.length?rows.slice().reverse().map(txnHtml).join(""):"<div class='empty-state'>No entries today yet.</div>";
}

function initAddPage() {
  ge("expDate").value=todayIso();
  ge("smsPasteToggle").addEventListener("click",function(){
    var p=ge("smsPastePanel"); p.hidden=!p.hidden; if(!p.hidden) ge("smsInput").focus();
  });
  ge("smsParseBtn").addEventListener("click",function(){
    var txt=ge("smsInput").value.trim();
    if(!txt){toast("Paste a bank SMS first");return;}
    var p=parseBankSms(txt);
    if(!p.amount){toast("Could not read amount — fill manually");return;}
    ge("expDate").value=p.date||todayIso();
    ge("expAmt").value=p.amount;
    ge("expNote").value=p.notes;
    ge("expMode").value=p.paymentMode;
    var catOpt=Array.from(ge("expCat").options).find(function(o){return o.value===p.category;});
    if(catOpt) ge("expCat").value=p.category;
    ge("smsPastePanel").hidden=true; ge("smsInput").value="";
    toast("SMS parsed — "+inr(p.amount)+" as "+p.category+". Review and tap Add.");
    ge("expAmt").focus();
  });
  ge("expenseForm").addEventListener("submit",function(e){
    e.preventDefault();
    var entry={date:ge("expDate").value,city:ge("expCity").value,category:ge("expCat").value,amount:Number(ge("expAmt").value),payment_mode:ge("expMode").value,necessary_or_optional:ge("expNeed").value,trigger:"",notes:ge("expNote").value.trim()};
    var rows=loadExpenses(); rows.push(entry); saveExpenses(rows);
    ge("expAmt").value=""; ge("expNote").value="";
    renderTodayList();
    toast("Added: "+entry.category+" "+inr(entry.amount));
  });
}

/* INSIGHTS PAGE */
var insightState = { preset:"month", from:"", to:"", cat:"ALL", city:"ALL" };

function setDateRange(preset) {
  var t=todayIso(), d=new Date(t);
  if(preset==="today"){insightState.from=t;insightState.to=t;}
  else if(preset==="week"){var dow=d.getDay(),mon=new Date(d);mon.setDate(d.getDate()-dow+1);insightState.from=mon.toISOString().slice(0,10);insightState.to=t;}
  else if(preset==="month"){insightState.from=t.slice(0,7)+"-01";insightState.to=t;}
  else if(preset==="last30"){var f=new Date(d);f.setDate(d.getDate()-29);insightState.from=f.toISOString().slice(0,10);insightState.to=t;}
  insightState.preset=preset;
}

function getFilteredRows() {
  return loadExpenses().filter(function(r){
    if(insightState.from&&r.date<insightState.from)return false;
    if(insightState.to&&r.date>insightState.to)return false;
    if(insightState.cat!=="ALL"&&r.category!==insightState.cat)return false;
    if(insightState.city!=="ALL"&&r.city!==insightState.city)return false;
    return true;
  });
}

function renderInsights() {
  var rows=loadExpenses();
  var cats=["ALL"].concat([...new Set(rows.map(function(r){return r.category;}).filter(Boolean))].sort());
  var cities=["ALL"].concat([...new Set(rows.map(function(r){return r.city;}).filter(Boolean))].sort());
  var catSel=ge("filterCat"),citySel=ge("filterCity");
  var pc=catSel.value,pci=citySel.value;
  catSel.innerHTML=cats.map(function(c){return "<option value='"+c+"'>"+(c==="ALL"?"All Categories":c)+"</option>";}).join("");
  citySel.innerHTML=cities.map(function(c){return "<option value='"+c+"'>"+(c==="ALL"?"All Cities":c)+"</option>";}).join("");
  if(cats.includes(pc))catSel.value=pc;
  if(cities.includes(pci))citySel.value=pci;
  renderInsightsData();
}

function renderInsightsData() {
  var filtered=getFilteredRows();
  var total=filtered.reduce(function(s,r){return s+Number(r.amount);},0);
  var days=1;
  if(insightState.from&&insightState.to){var ms=new Date(insightState.to)-new Date(insightState.from);days=Math.max(1,Math.round(ms/86400000)+1);}
  var catTotals={};
  filtered.forEach(function(r){catTotals[r.category]=(catTotals[r.category]||0)+Number(r.amount);});
  var topCat=Object.keys(catTotals).sort(function(a,b){return catTotals[b]-catTotals[a];})[0]||"-";
  ge("insTotal").textContent=inr(total);
  ge("insAvg").textContent=inr(total/days);
  ge("insTop").textContent=topCat;
  renderCatBars(filtered,total,catTotals);
  renderTrendChart(filtered);
  renderBudgetCards();
}

function renderCatBars(filtered,total,catTotals) {
  var sorted=Object.keys(catTotals).sort(function(a,b){return catTotals[b]-catTotals[a];});
  ge("catBars").innerHTML=sorted.length?sorted.map(function(cat){
    var amt=catTotals[cat],pct=total>0?Math.round(amt/total*100):0;
    return "<div class='cat-item'><div class='cat-hdr'><span class='cat-name'>"+(CAT_ICON[cat]||"📦")+" "+cat+"</span><span class='cat-pct'>"+pct+"%</span></div><div class='cat-track'><div class='cat-fill' style='width:"+pct+"%'></div></div><div class='cat-amt'>"+inr(amt)+"</div></div>";
  }).join(""):"<div class='empty-state'>No data for selected range.</div>";
}

function renderTrendChart(filtered) {
  if(!filtered.length){ge("trendChart").innerHTML="<div class='empty-state'>No data.</div>";return;}
  var byDate={};
  filtered.forEach(function(r){byDate[r.date]=(byDate[r.date]||0)+Number(r.amount);});
  var dates=Object.keys(byDate).sort(),max=Math.max.apply(null,dates.map(function(d){return byDate[d];}))||1,t=todayIso();
  ge("trendChart").innerHTML=dates.map(function(d){
    var h=Math.round((byDate[d]/max)*96)+4;
    return "<div class='t-bar-wrap'><div class='t-bar"+(d===t?" today-bar":"")+"' style='height:"+h+"px' title='"+d+": "+inr(byDate[d])+"'></div><div class='t-lbl'>"+d.slice(5)+"</div></div>";
  }).join("");
}

function loadBudgets(){try{return JSON.parse(localStorage.getItem(BUDGET_KEY))||{};}catch(e){return {};}}
function saveBudgets(o){localStorage.setItem(BUDGET_KEY,JSON.stringify(o));}

function renderBudgetCards() {
  var budgets=loadBudgets(),mon=monthKey();
  var rows=loadExpenses().filter(function(r){return r.date.startsWith(mon);});
  var spent={};
  rows.forEach(function(r){spent[r.category]=(spent[r.category]||0)+Number(r.amount);});
  if(!Object.keys(budgets).length){ge("budgetCards").innerHTML="<div class='empty-state'>No budgets yet. Add one above.</div>";return;}
  ge("budgetCards").innerHTML=Object.keys(budgets).map(function(cat){
    var limit=budgets[cat],s=spent[cat]||0,pct=limit>0?Math.min(100,Math.round(s/limit*100)):0;
    var cls=pct>=100?"over":pct>=80?"warn":"ok",fill=cls==="over"?"var(--danger)":cls==="warn"?"var(--warn)":"var(--good)";
    return "<div class='b-card'><div class='b-hdr'><span class='b-name'>"+(CAT_ICON[cat]||"📦")+" "+cat+"</span><span class='b-badge "+cls+"'>"+pct+"%</span></div><div class='b-track'><div class='b-fill' style='width:"+pct+"%;background:"+fill+"'></div></div><div class='b-amts'><span>Spent: "+inr(s)+"</span><span>Limit: "+inr(limit)+"</span></div></div>";
  }).join("");
}

function initInsightsPage() {
  setDateRange("month");
  qa("#datePills .pill").forEach(function(btn){
    btn.addEventListener("click",function(){
      var preset=btn.dataset.preset;
      qa("#datePills .pill").forEach(function(b){b.classList.remove("active");});
      btn.classList.add("active");
      if(preset==="custom"){ge("customDateRow").hidden=false;}
      else{ge("customDateRow").hidden=true;setDateRange(preset);renderInsightsData();}
    });
  });
  ge("applyCustom").addEventListener("click",function(){
    var f=ge("filterFrom").value,t=ge("filterTo").value;
    if(!f||!t){toast("Select both dates");return;}
    if(f>t){toast("From must be before To");return;}
    insightState.from=f;insightState.to=t;insightState.preset="custom";renderInsightsData();
  });
  ge("filterCat").addEventListener("change",function(){insightState.cat=ge("filterCat").value;renderInsightsData();});
  ge("filterCity").addEventListener("change",function(){insightState.city=ge("filterCity").value;renderInsightsData();});
  ge("saveBudgetBtn").addEventListener("click",function(){
    var cat=ge("budgetCat").value,amt=Number(ge("budgetAmt").value);
    if(!cat){toast("Select a category");return;}
    if(!amt){toast("Enter a limit amount");return;}
    var b=loadBudgets();b[cat]=amt;saveBudgets(b);
    ge("budgetCat").value="";ge("budgetAmt").value="";
    toast("Budget set: "+cat+" = "+inr(amt)+"/month");
    renderBudgetCards();
  });
  /* Tabs — wire once for insights page only */
  ge("page-insights").querySelectorAll(".tab").forEach(function(btn){
    btn.addEventListener("click",function(){
      btn.closest(".tab-bar").querySelectorAll(".tab").forEach(function(b){b.classList.remove("active");});
      btn.classList.add("active");
      ge("page-insights").querySelectorAll(".tab-pane").forEach(function(p){p.classList.remove("active");});
      ge(btn.dataset.tab).classList.add("active");
    });
  });
}

/* LOANS PAGE */
function loadLoans(){
  try{var s=JSON.parse(localStorage.getItem(LOAN_KEY));if(s&&s.length)return s;}catch(e){}
  return [
    {id:"loan_gold",name:"Gold Loan",principal:2500000,emi:50000,months_remaining:43,bank:"SBI"},
    {id:"loan_hdfc",name:"HDFC Home",principal:1800000,emi:22000,months_remaining:43,bank:"HDFC"},
    {id:"loan_car", name:"Car Loan", principal:400000, emi:12500,months_remaining:43,bank:"-"},
    {id:"loan_ac",  name:"AC EMI",   principal:30000,  emi:3000, months_remaining:10,bank:"-"}
  ];
}
function saveLoans(l){localStorage.setItem(LOAN_KEY,JSON.stringify(l));}

function renderLoans() {
  var loans=loadLoans();
  var totalEmi=loans.reduce(function(s,l){return s+l.emi;},0);
  ge("loanList").innerHTML=(!loans.length?"<div class='empty-state'>No loans. Tap + Add Loan.</div>":loans.map(function(l){
    var out=l.emi*l.months_remaining,pct=l.principal>0?Math.min(100,Math.round((1-out/l.principal)*100)):0;
    return "<div class='loan-card'><div class='loan-hdr'><div><div class='loan-name'>"+l.name+"</div><div class='loan-bank'>"+(l.bank||"")+"</div></div><div class='loan-actions'><button class='loan-edit' data-lid='"+l.id+"'>Edit</button><button class='loan-del' data-lid='"+l.id+"'>Delete</button></div></div><div class='loan-stats'><div class='loan-stat'><div class='loan-sval'>"+inr(out)+"</div><div class='loan-slbl'>Outstanding</div></div><div class='loan-stat'><div class='loan-sval'>"+inr(l.emi)+"</div><div class='loan-slbl'>EMI/mo</div></div><div class='loan-stat'><div class='loan-sval'>"+l.months_remaining+"</div><div class='loan-slbl'>Months left</div></div></div><div class='loan-prog'><div class='loan-prog-fill' style='width:"+pct+"%'></div></div></div>";
  }).join(""))+"<div style='background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:12px 14px;display:flex;justify-content:space-between;font-size:.84rem;font-weight:700;margin-top:4px'><span>Total EMI/month</span><span style='color:var(--danger)'>"+inr(totalEmi)+"</span></div>";
  ge("loanList").querySelectorAll(".loan-edit").forEach(function(btn){btn.addEventListener("click",function(){openLoanForm(btn.dataset.lid);});});
  ge("loanList").querySelectorAll(".loan-del").forEach(function(btn){btn.addEventListener("click",function(){
    if(!confirm("Delete this loan?"))return;
    saveLoans(loadLoans().filter(function(l){return l.id!==btn.dataset.lid;}));
    renderLoans();toast("Loan deleted");
  });});
}

function openLoanForm(lid) {
  ge("loanFormWrap").hidden=false;
  if(lid){
    var loan=loadLoans().find(function(l){return l.id===lid;});
    if(!loan)return;
    ge("loanFormTitle").textContent="Edit Loan";
    ge("loanId").value=loan.id;ge("loanName").value=loan.name;ge("loanPrincipal").value=loan.principal;
    ge("loanEmi").value=loan.emi;ge("loanMonths").value=loan.months_remaining;ge("loanBank").value=loan.bank||"";
  } else {
    ge("loanFormTitle").textContent="Add Loan";ge("loanForm").reset();ge("loanId").value="";
  }
  ge("loanFormWrap").scrollIntoView({behavior:"smooth",block:"start"});
}

function initLoansPage() {
  ge("addLoanBtn").addEventListener("click",function(){openLoanForm(null);});
  ge("cancelLoanBtn").addEventListener("click",function(){ge("loanFormWrap").hidden=true;ge("loanForm").reset();});
  ge("loanForm").addEventListener("submit",function(e){
    e.preventDefault();
    var loans=loadLoans(),id=ge("loanId").value;
    var data={id:id||("loan_"+Date.now()),name:ge("loanName").value.trim(),principal:Number(ge("loanPrincipal").value),emi:Number(ge("loanEmi").value),months_remaining:Number(ge("loanMonths").value),bank:ge("loanBank").value.trim()};
    if(id){var idx=loans.findIndex(function(l){return l.id===id;});if(idx>=0)loans[idx]=data;else loans.push(data);}else{loans.push(data);}
    saveLoans(loans);ge("loanFormWrap").hidden=true;ge("loanForm").reset();renderLoans();toast("Loan saved: "+data.name);
  });
}

/* CHECKLIST & TRIPS */
function loadChecklist(){try{return JSON.parse(localStorage.getItem(CHECKLIST_KEY))||{};}catch(e){return {};}}
function saveChecklist(o){localStorage.setItem(CHECKLIST_KEY,JSON.stringify(o));}
function loadTrips(){try{var d=JSON.parse(localStorage.getItem(TRIP_KEY))||{};return{month:d.month||"",count:d.count||0};}catch(e){return{month:"",count:0};}}
function saveTrips(o){localStorage.setItem(TRIP_KEY,JSON.stringify(o));}

function renderChecklist() {
  var mon=monthKey(),data=loadChecklist();
  if(data.month!==mon){data={month:mon};saveChecklist(data);}
  ge("checklist").innerHTML=CHECKLIST_ITEMS.map(function(item){
    var done=!!data[item.id];
    return "<label class='cl-item"+(done?" done":"")+"'><input type='checkbox' data-cid='"+item.id+"'"+(done?" checked":"")+"/><span>"+item.label+"</span></label>";
  }).join("");
  ge("checklist").querySelectorAll("input[type='checkbox']").forEach(function(cb){
    cb.addEventListener("change",function(){var d=loadChecklist();d[cb.dataset.cid]=cb.checked;saveChecklist(d);renderChecklist();});
  });
}

function renderTripCounter() {
  var mon=monthKey(),trips=loadTrips();
  if(trips.month!==mon){trips={month:mon,count:0};saveTrips(trips);}
  ge("tripCount").textContent=trips.count;
  ge("tripSpend").textContent=inr(trips.count*5000)+" est.";
}

/* INCOME */
var INC_ICONS={"Salary":"💼","Wife Salary":"👩‍💼","Agri":"🌾","Export":"📦","Others":"➕"};
function loadIncome(){
  var mon=monthKey();
  try{var d=JSON.parse(localStorage.getItem("arul_income_v1")||"{}");return d[mon]||[];}catch(e){return[];}
}
function saveIncome(entries){
  var mon=monthKey();
  try{var d=JSON.parse(localStorage.getItem("arul_income_v1")||"{}");d[mon]=entries;localStorage.setItem("arul_income_v1",JSON.stringify(d));}catch(e){}
}
function totalIncome(){return loadIncome().reduce(function(s,r){return s+Number(r.amount);},0);}
function renderIncome(){
  var entries=loadIncome();
  var total=entries.reduce(function(s,r){return s+Number(r.amount);},0);
  if(ge("incomeTotalBadge"))ge("incomeTotalBadge").textContent=inr(total);
  ge("incomeList").innerHTML=entries.length?entries.map(function(r,i){
    var icon=INC_ICONS[r.source]||"➕";
    var desc=r.desc?"<span class='inc-desc'>"+r.desc+"</span>":"";
    var date=r.date?"<span class='inc-date'>"+r.date+"</span>":"";
    return "<div class='income-item'><span class='inc-icon'>"+icon+"</span><div class='inc-info'><span class='inc-src'>"+r.source+"</span>"+desc+date+"</div><span class='inc-amt'>"+inr(r.amount)+"</span><button class='btn xs outline inc-del' data-i='"+i+"'>×</button></div>";
  }).join(""):
  "<div class='empty-state'>No income added for this month yet.</div>";
  ge("incomeList").querySelectorAll(".inc-del").forEach(function(btn){
    btn.addEventListener("click",function(){
      var entries=loadIncome();entries.splice(Number(btn.dataset.i),1);saveIncome(entries);renderIncome();renderHome();
    });
  });
}

function initMorePage() {
  ge("incDate").value=todayIso();
  ge("incSrc").addEventListener("change",function(){
    var needsDesc=["Agri","Export","Others"].indexOf(ge("incSrc").value)>-1;
    ge("incDescRow").style.display=needsDesc?"flex":"none";
    ge("incAmtRow").style.display=needsDesc?"none":"flex";
    if(!needsDesc){ge("incDesc").value="";ge("incAmt").value="";}
    else ge("incAmtOnly").value="";
  });
  ge("incAddBtn").addEventListener("click",function(){
    var src=ge("incSrc").value;
    if(!src){toast("Select an income source");return;}
    var needsDesc=["Agri","Export","Others"].indexOf(src)>-1;
    var amt=Number(needsDesc?ge("incAmt").value:ge("incAmtOnly").value);
    if(!amt){toast("Enter amount");return;}
    var desc=needsDesc?ge("incDesc").value.trim():"", date=ge("incDate").value||todayIso();
    var entries=loadIncome();entries.push({source:src,amount:amt,desc:desc,date:date});saveIncome(entries);
    ge("incSrc").value="";ge("incAmt").value="";ge("incAmtOnly").value="";ge("incDesc").value="";
    ge("incDescRow").style.display="none";ge("incAmtRow").style.display="flex";ge("incDate").value=todayIso();
    renderIncome();renderHome();toast("Income added");
  });
  ge("tripAddBtn").addEventListener("click",function(){var t=loadTrips(),m=monthKey();if(t.month!==m)t={month:m,count:0};t.count++;saveTrips(t);renderTripCounter();toast("Trip added. Total: "+t.count+" this month");});
  ge("tripResetBtn").addEventListener("click",function(){var t=loadTrips();t.count=0;saveTrips(t);renderTripCounter();toast("Trip count reset");});
  ge("exportCsvBtn").addEventListener("click",function(){
    var rows=loadExpenses();if(!rows.length){toast("No expenses to export");return;}
    var h=["date","city","category","amount","payment_mode","necessary_or_optional","notes"];
    var csv=h.join(",")+"\n"+rows.map(function(r){return h.map(function(k){return csvEscape(r[k]||"");}).join(",");}).join("\n");
    var a=document.createElement("a");a.href="data:text/csv;charset=utf-8,"+encodeURIComponent(csv);a.download="expenses_"+todayIso()+".csv";a.click();toast("Exported "+rows.length+" rows");
  });
  ge("importCsvInput").addEventListener("change",async function(e){
    var file=e.target.files&&e.target.files[0];if(!file)return;
    var text=await file.text(),imported=parseCsv(text).filter(function(r){return r.date&&r.amount;});
    if(!imported.length){toast("No valid rows in CSV");return;}
    saveExpenses(imported);toast("Imported "+imported.length+" rows");e.target.value="";
  });
  ge("refreshSummaryBtn").addEventListener("click",renderSnapshot);
}

function renderSnapshot() {
  var rows=loadExpenses();if(!rows.length){ge("snapshotWrap").innerHTML="<div class='empty-state'>No data.</div>";return;}
  var months={};
  rows.forEach(function(r){var m=String(r.date).slice(0,7);if(!months[m])months[m]={m:m,total:0,count:0};months[m].total+=Number(r.amount);months[m].count++;});
  var sorted=Object.values(months).sort(function(a,b){return b.m.localeCompare(a.m);});
  ge("snapshotWrap").innerHTML="<table><thead><tr><th>Month</th><th>Entries</th><th>Total</th></tr></thead><tbody>"+sorted.map(function(m){return "<tr><td>"+m.m+"</td><td>"+m.count+"</td><td>"+inr(m.total)+"</td></tr>";}).join("")+"</tbody></table>";
}

/* SMS PARSER */
var CAT_KEYWORDS=[
  {kw:["grocery","groceries","provision","dmart","bigbasket","reliance","kirana","supermarket"],cat:"Grocery"},
  {kw:["petrol","fuel","diesel","hp pump","iocl","bpcl","hpcl","nayara"],cat:"Petrol"},
  {kw:["alcohol","beer","wine","liquor","whisky","rum","vodka","tasmac"],cat:"Alcohol"},
  {kw:["cigarette","cig","smok","tobacco","bidi"],cat:"Smoking"},
  {kw:["travel","bus","train","irctc","ksrtc","uber","ola","rapido","metro","auto fare","cab"],cat:"Travel"},
  {kw:["food","restaurant","zomato","swiggy","domino","pizza","cafe","coffee","canteen","biryani"],cat:"Food"},
  {kw:["school","fees","tuition","education"],cat:"School"},
  {kw:["land","farm","borewell","fertilizer","paddy"],cat:"Land"},
  {kw:["salary","wages","employee","worker","labour"],cat:"Employee Salary"},
  {kw:["rent","house rent"],cat:"Rent"},
  {kw:["medical","pharma","medicine","hospital","doctor","apollo"],cat:"Medical"}
];

function detectCategory(text,note){
  var combined=((text||"")+" "+(note||"")).toLowerCase();
  for(var i=0;i<CAT_KEYWORDS.length;i++){var rule=CAT_KEYWORDS[i];for(var j=0;j<rule.kw.length;j++){if(combined.includes(rule.kw[j]))return rule.cat;}}
  return "Misc";
}

function parseBankSms(txt){
  var text=txt.trim(),result={amount:0,date:"",notes:"",paymentMode:"UPI",category:"Misc"};
  var amtM=text.match(/(?:Rs\.?\s*|INR\s*)([\d,]+(?:\.\d{1,2})?)/i);
  if(amtM) result.amount=parseFloat(amtM[1].replace(/,/g,""));
  var dateM=text.match(/\bon\s+(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i)||text.match(/(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/);
  if(dateM) result.date=parseLocalDate(dateM[1]);
  if(!result.date) result.date=todayIso();
  var infoM=text.match(/\bInfo[:\-\s]+([^\.\n\r]{2,50})/i);
  if(infoM){result.notes=infoM[1].replace(/[\/\-]{2,}/g," ").trim();}
  else{var upiM=text.match(/UPI[\/\-]\d+[\/\-]([^\/\-@\n\r]{2,40})/i);if(upiM&&!/^\d+$/.test(upiM[1].trim()))result.notes=upiM[1].trim();}
  if(/\bUPI\b/i.test(text))result.paymentMode="UPI";
  else if(/\bPOS\b|\bcard\b|\bATM\b/i.test(text))result.paymentMode="Card";
  else result.paymentMode="Cash";
  result.category=detectCategory(text,result.notes);
  return result;
}

/* BANK STATEMENT IMPORT */
var BANK_FORMATS={
  hdfc:{detect:function(h){return h.some(function(c){return /narration/i.test(c);})&&h.some(function(c){return /withdrawal/i.test(c);});},dateIdx:function(h){return h.findIndex(function(c){return /^date$/i.test(c.trim());});},narIdx:function(h){return h.findIndex(function(c){return /narration/i.test(c);});},debIdx:function(h){return h.findIndex(function(c){return /withdrawal/i.test(c);});}},
  sbi:{detect:function(h){return h.some(function(c){return /txn date/i.test(c);});},dateIdx:function(h){return h.findIndex(function(c){return /txn date/i.test(c);});},narIdx:function(h){return h.findIndex(function(c){return /description/i.test(c);});},debIdx:function(h){return h.findIndex(function(c){return /debit/i.test(c)&&!/credit/i.test(c);});}},
  axis:{detect:function(h){return h.some(function(c){return /particulars/i.test(c);}&&h.some(function(c){return /^dr$/i.test(c.trim());}));},dateIdx:function(h){return h.findIndex(function(c){return /tran date/i.test(c);});},narIdx:function(h){return h.findIndex(function(c){return /particulars/i.test(c);});},debIdx:function(h){return h.findIndex(function(c){return /^dr$/i.test(c.trim());});}},
  icici:{detect:function(h){return h.some(function(c){return /transaction date/i.test(c);}&&h.some(function(c){return /debit amount/i.test(c);}));},dateIdx:function(h){return h.findIndex(function(c){return /transaction date/i.test(c);});},narIdx:function(h){return h.findIndex(function(c){return /description/i.test(c);});},debIdx:function(h){return h.findIndex(function(c){return /debit amount/i.test(c);});}},
  kotak:{detect:function(h){return h.some(function(c){return /transaction remarks/i.test(c);});},dateIdx:function(h){return h.findIndex(function(c){return /transaction date/i.test(c);});},narIdx:function(h){return h.findIndex(function(c){return /transaction remarks/i.test(c);});},debIdx:function(h){return h.findIndex(function(c){return /debit amount/i.test(c);}); }}
};

function parseStatementCsv(rawText,bankHint,defaultCity){
  var lines=rawText.trim().split(/\r?\n/),headerIdx=0;
  for(var i=0;i<Math.min(10,lines.length);i++){if(lines[i].split(",").length>=3){headerIdx=i;break;}}
  var headers=lines[headerIdx].split(",").map(function(h){return h.replace(/^"|"$/g,"").trim();});
  var fmt=null;
  if(bankHint!=="auto"&&BANK_FORMATS[bankHint]&&BANK_FORMATS[bankHint].detect(headers))fmt=BANK_FORMATS[bankHint];
  else{var keys=Object.keys(BANK_FORMATS);for(var k=0;k<keys.length;k++){if(BANK_FORMATS[keys[k]].detect(headers)){fmt=BANK_FORMATS[keys[k]];break;}}}
  if(!fmt)return{error:"Could not detect bank format."};
  var di=fmt.dateIdx(headers),ni=fmt.narIdx(headers),dbi=fmt.debIdx(headers);
  if(di<0||ni<0||dbi<0)return{error:"Required columns not found."};
  var entries=[];
  for(var r=headerIdx+1;r<lines.length;r++){
    var line=lines[r].trim();if(!line)continue;
    var cols=[],cur="",inQ=false;
    for(var ci=0;ci<line.length+1;ci++){var ch=ci<line.length?line[ci]:","
    if(ch==='"'){inQ=!inQ;}else if(ch===","&&!inQ){cols.push(cur.trim());cur="";}else cur+=ch;}
    var amt=parseFloat((cols[dbi]||"").replace(/,/g,"").replace(/"/g,""))||0;
    if(amt<=0)continue;
    var date=parseLocalDate(cols[di]||"");if(!date)continue;
    var nar=cols[ni]||"",noteM=nar.match(/UPI[\/\-]\d+[\/\-]([^\/\-@\n]{2,40})/i);
    var note=(noteM&&!/^\d+$/.test(noteM[1].trim()))?noteM[1].trim():"";
    entries.push({date:date,city:defaultCity,category:detectCategory(nar,note),amount:amt,payment_mode:"UPI",necessary_or_optional:"Necessary",trigger:"",notes:note||nar.slice(0,60),_nar:nar});
  }
  return{entries:entries};
}

var bsPending=[];

function renderBsPreview(entries){
  var allCats=Object.keys(CAT_ICON).filter(function(c,i,a){return a.indexOf(c)===i;}).sort();
  ge("bsPreviewBody").innerHTML=entries.map(function(e,idx){
    var opts=allCats.map(function(c){return "<option value='"+c+"'"+(c===e.category?" selected":"")+">"+c+"</option>";}).join("");
    return "<tr><td>"+e.date+"</td><td title='"+e._nar+"'>"+(e.notes||e._nar.slice(0,40))+"</td><td>"+inr(e.amount)+"</td><td><select class='bs-cat-sel' data-idx='"+idx+"'>"+opts+"</select></td></tr>";
  }).join("");
  ge("bsPreviewBody").querySelectorAll(".bs-cat-sel").forEach(function(sel){sel.addEventListener("change",function(){bsPending[Number(sel.dataset.idx)].category=sel.value;});});
  ge("bsPreviewCount").textContent=entries.length+" debit transactions found";
  ge("bsPreviewWrap").hidden=false;
}

function initBankImport(){
  ge("bsFileInput").addEventListener("change",async function(e){
    var file=e.target.files&&e.target.files[0];if(!file)return;
    var text=await file.text(),res=parseStatementCsv(text,ge("bsBankSelect").value,ge("bsDefaultCity").value);
    if(res.error){toast(res.error,4000);return;}
    if(!res.entries.length){toast("No debit transactions found");return;}
    bsPending=res.entries;renderBsPreview(res.entries);
    toast("Found "+res.entries.length+" transactions — review and confirm");e.target.value="";
  });
  ge("bsConfirmBtn").addEventListener("click",function(){
    if(!bsPending.length)return;
    var clean=bsPending.map(function(e){var c=Object.assign({},e);delete c._nar;return c;});
    saveExpenses(loadExpenses().concat(clean));ge("bsPreviewWrap").hidden=true;bsPending=[];
    toast("Imported "+clean.length+" transactions");renderHome();
  });
  ge("bsCancelBtn").addEventListener("click",function(){ge("bsPreviewWrap").hidden=true;bsPending=[];toast("Import cancelled");});
}

/* INIT */
document.addEventListener("DOMContentLoaded",function(){
  qa(".nav-btn").forEach(function(btn){btn.addEventListener("click",function(){navigateTo(btn.dataset.page);});});
  ge("viewAllBtn").addEventListener("click",function(){navigateTo("insights");});
  initAddPage();
  initInsightsPage();
  initLoansPage();
  initMorePage();
  initBankImport();
  renderHome();
  window.currentPage="home";
});
