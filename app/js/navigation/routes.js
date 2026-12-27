const PLANNER_PAGE_MAP={plan:null,ai:null,deadlines:"deadlines",availability:"availability",activities:"activities",extras:"extras",exams:"exams",exceptions:"exceptions"};
function showSection(name){
  const plannerPages=Object.prototype.hasOwnProperty.call(PLANNER_PAGE_MAP,name);
  const sectionName=plannerPages?"planner":name;
  document.body.dataset.section=sectionName;
  document.body.dataset.page=name;
  document.querySelectorAll(".section").forEach(s=>s.classList.remove("active"));
  const target=$("section-"+sectionName);
  if(target)target.classList.add("active");
  document.querySelectorAll("button[data-section]").forEach(b=>b.classList.toggle("active",b.dataset.section===name));
  document.querySelectorAll(".planner-window").forEach(w=>w.classList.remove("active"));
  if(plannerPages&&PLANNER_PAGE_MAP[name]){
    const w=document.querySelector('[data-window-panel="'+PLANNER_PAGE_MAP[name]+'"]');
    if(w)w.classList.add("active");
  }
  if(name==="reminders")renderReminderSection();
  if(name==="progress")renderProgress();
  if(name==="account")window.renderStudyOSAccount?.();
  if(plannerPages)renderPlanner();
  if(name==="focus")renderFocusPage();if(name==="pomodoro")syncPomodoro();
  if(name==="ai"){$("plannerPageTitle").textContent="Academic Weapon";$("plannerPageLede").textContent="Ask the AI assistant to update your plan."}
  else if(name==="plan"){$("plannerPageTitle").textContent="Your study plan";$("plannerPageLede").textContent="Review your upcoming study sessions."}
}
document.querySelectorAll("button[data-section]").forEach(b=>b.addEventListener("click",()=>showSection(b.dataset.section)));document.getElementById("sidebarToggle")?.addEventListener("click",()=>{
  document.body.classList.toggle("sidebar-collapsed");
  const collapsed=document.body.classList.contains("sidebar-collapsed");
  const btn=document.getElementById("sidebarToggle");
  if(btn){btn.querySelector("b").textContent=collapsed?"OPEN SIDEBAR":"CLOSE SIDEBAR";btn.querySelector("span").textContent=collapsed?"→":"←";btn.setAttribute("aria-label",collapsed?"Open sidebar":"Collapse sidebar")}
});
document.getElementById("contentMenuToggle")?.addEventListener("click",()=>document.body.classList.remove("sidebar-collapsed"));


