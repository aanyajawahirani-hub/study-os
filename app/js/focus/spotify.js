(function(){
  const $=id=>document.getElementById(id);
  const button=$("openSpotifyLink"),input=$("spotifyLink");
  if(input)input.value=state.focusSpotifyUrl||"";
  button?.addEventListener("click",()=>{
    const value=input?.value.trim();
    if(!value||!/^https?:\/\/(open\.)?spotify\.com\//i.test(value))return alert("Paste a Spotify track, album, or playlist link.");
    state.focusSpotifyUrl=value;saveState();
    window.open(value,"_blank","noopener,noreferrer");
  });
})();