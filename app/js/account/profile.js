
(function(){
  const $a=id=>document.getElementById(id);
  const fields=["accountFirstName","accountLastName","accountSchool","accountGrade","accountBoard","accountSubjects"];
  function profileFromUser(user){
    const meta=user?.user_metadata||user||{};
    const full=String(meta.full_name||meta.name||[meta.firstName,meta.lastName].filter(Boolean).join(" ")||"").trim();
    const parts=full.split(/\s+/).filter(Boolean);
    return {
      firstName:String(meta.first_name||parts[0]||""),
      lastName:String(meta.last_name||parts.slice(1).join(" ")||""),
      school:String(meta.school||""),
      grade:String(meta.grade||""),
      board:String(meta.board||""),
      subjects:Array.isArray(meta.subjects)?meta.subjects.join(", "):String(meta.subjects||""),
      avatarUrl:String(meta.avatar_url||meta.picture||meta.avatarUrl||"")
    };
  }
  function renderAccount(){
    const user=window.studyOSAuthUser;
    if(!user)return;
    const p=window.studyOSProfile||profileFromUser(user);
    window.studyOSProfile=p;
    $a("accountFirstName").value=p.firstName||"";
    $a("accountLastName").value=p.lastName||"";
    $a("accountEmail").value=user.email||"";
    $a("accountSchool").value=p.school||"";
    $a("accountGrade").value=p.grade||"";
    $a("accountBoard").value=p.board||"";
    $a("accountSubjects").value=p.subjects||"";
    $a("accountProvider").textContent=(user.provider||"Account")+" account connected";
    const avatar=$a("accountAvatar");
    if(avatar){
      const initial=(p.firstName||user.name||"S").trim().charAt(0).toUpperCase()||"S";
      avatar.innerHTML=p.avatarUrl?'<img src="'+String(p.avatarUrl).replace(/&/g,"&amp;").replace(/"/g,"&quot;")+'" alt="">':initial;
    }
  }
  window.renderStudyOSAccount=renderAccount;
  window.studyOSAuthReady.then(user=>{
    if(!user)return;
    const fullUser=window.studyOSAuthUser||user;
    const p=profileFromUser(fullUser);
    window.studyOSProfile=p;
    renderAccount();
    if(typeof updateClockAndGreeting==="function")updateClockAndGreeting();
  });
  $a("saveAccount")?.addEventListener("click",async()=>{
    const firstName=$a("accountFirstName").value.trim();
    if(!firstName){$a("accountStatus").textContent="Please enter your first name."; $a("accountFirstName").focus();return;}
    const save=$a("saveAccount"),status=$a("accountStatus");
    save.disabled=true;save.textContent="SAVING…";status.textContent="";
    const profile={
      firstName,
      lastName:$a("accountLastName").value.trim(),
      school:$a("accountSchool").value.trim(),
      grade:$a("accountGrade").value.trim(),
      board:$a("accountBoard").value.trim(),
      subjects:$a("accountSubjects").value.trim()
    };
    try{
      const client=window.studyOSSupabase;
      if(!client)throw new Error("Your account connection is not ready. Refresh and try again.");
      const fullName=[profile.firstName,profile.lastName].filter(Boolean).join(" ");
      const {data,error}=await client.auth.updateUser({data:{
        full_name:fullName,first_name:profile.firstName,last_name:profile.lastName,
        school:profile.school,grade:profile.grade,board:profile.board,subjects:profile.subjects
      }});
      if(error)throw error;
      window.studyOSProfile=profile;
      window.studyOSAuthUser={...window.studyOSAuthUser,name:fullName,firstName:profile.firstName,lastName:profile.lastName,school:profile.school,grade:profile.grade,board:profile.board,subjects:profile.subjects};
      status.textContent="Your account details have been saved.";
      if(typeof updateClockAndGreeting==="function")updateClockAndGreeting();
      renderAccount();
    }catch(error){
      status.textContent=error?.message||"We couldn't save your changes. Please try again.";
    }finally{
      save.disabled=false;save.textContent="SAVE CHANGES";
    }
  });
  $a("signOutAccount")?.addEventListener("click",async()=>{
    if(!window.confirm("Sign out of StudyOS?"))return;
    const button=$a("signOutAccount");button.disabled=true;button.textContent="SIGNING OUT…";
    try{
      const client=window.studyOSSupabase;
      if(!client)throw new Error("Your account connection is not ready.");
      const {error}=await client.auth.signOut();
      if(error)throw error;
      location.replace("/auth/");
    }catch(error){
      $a("accountStatus").textContent=error?.message||"Sign out failed. Please try again.";
      button.disabled=false;button.textContent="SIGN OUT";
    }
  });
})();
