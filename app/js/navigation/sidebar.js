
(async function(){
  await window.studyOSAccountDataReady;
  const sidebarKey=window.studyOSAccountCacheKey+":sidebar-collapsed";
  document.querySelectorAll("#appSidebar .navlink").forEach(link=>{
    const label=link.querySelector(".nav-label")?.textContent?.trim();
    if(label){link.setAttribute("aria-label",label);link.setAttribute("title",label);}
  });
  const sidebar=document.getElementById("sidebarToggle");
  if(sidebar){
    const collapsed=localStorage.getItem(sidebarKey)==="true";
    document.body.classList.toggle("sidebar-collapsed",collapsed);
    sidebar.querySelector("b").textContent=collapsed?"OPEN SIDEBAR":"CLOSE SIDEBAR";
    sidebar.querySelector("span").textContent=collapsed?"→":"←";
    sidebar.setAttribute("aria-label",collapsed?"Open sidebar":"Collapse sidebar");
    sidebar.title=collapsed?"Expand sidebar":"Collapse sidebar";
    sidebar.addEventListener("click",()=>{
      const isCollapsed=document.body.classList.contains("sidebar-collapsed");
      try{localStorage.setItem(sidebarKey,String(isCollapsed))}catch(_){}
    });
  }
})();
