
document.documentElement.classList.add("auth-pending");
window.studyOSAuthReady=(async()=>{
  try{
    const transitionStarted=Date.now();
    const client=window.supabase.createClient(
      "https://oepeyvbtbjpvkmvsdxbw.supabase.co",
      "sb_publishable_GHWEOy9U2v48gJhhjXbWIQ_ZHJo3NtF"
    );
    window.studyOSSupabase=client;
    const {data,error}=await client.auth.getSession();
    if(error||!data.session){location.replace("/auth/");return null;}
    const user=data.session.user;
    window.studyOSAuthUser={
      id:user.id,
      email:user.email||"",
      name:user.user_metadata?.full_name||user.email||"StudyOS user",
      firstName:user.user_metadata?.first_name||String(user.user_metadata?.full_name||"").trim().split(/\s+/)[0]||"",
      lastName:user.user_metadata?.last_name||String(user.user_metadata?.full_name||"").trim().split(/\s+/).slice(1).join(" ")||"",
      avatarUrl:user.user_metadata?.avatar_url||user.user_metadata?.picture||"",
      school:user.user_metadata?.school||"",
      grade:user.user_metadata?.grade||"",
      board:user.user_metadata?.board||"",
      subjects:user.user_metadata?.subjects||"",
      provider:user.app_metadata?.provider||user.app_metadata?.providers?.[0]||"account"
    };
    // If another tab signs out or switches accounts, immediately hide this
    // workspace. Never leave the previous account's data on a shared screen.
    client.auth.onAuthStateChange((event,session)=>{
      const nextUserId=session?.user?.id||null;
      if(event==="SIGNED_OUT"||!nextUserId||nextUserId!==user.id){
        document.documentElement.classList.add("auth-pending");
        window.studyOSAuthUser=null;
        window.studyOSProfile=null;
        window.studyOSInitialState=null;
        window.studyOSInitialSettings=null;
        if(document.body)document.body.replaceChildren();
        location.replace("/auth/");
      }
    });
    const remaining=Math.max(0,3000-(Date.now()-transitionStarted));
    if(remaining)await new Promise(resolve=>setTimeout(resolve,remaining));
    document.documentElement.classList.remove("auth-pending");
    const transition=document.getElementById("authTransition");
    if(transition){transition.classList.add("is-leaving");setTimeout(()=>transition.remove(),350)}
    return window.studyOSAuthUser;
  }catch(error){
    location.replace("/auth/");
    return null;
  }
})();
