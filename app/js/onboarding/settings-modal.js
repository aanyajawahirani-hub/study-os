function openSetup(){
  const modal=$("setupModal"),countryEl=$("setupCountry"),timezoneEl=$("setupTimezone"),formatEl=$("setupDateFormat");
  if(!modal||!countryEl||!timezoneEl||!formatEl)return;
  modal.classList.add("open");
  const country=userSettings?.country||"India";
  const selected=userSettings?.timezone||COUNTRY_ZONES[country]||"Asia/Kolkata";
  countryEl.value=COUNTRY_ZONES[country]?country:"India";
  countryEl.dataset.validValue=countryEl.value;
  timezoneEl.value=selected;
  timezoneEl.dataset.validValue=selected;
  formatEl.value=userSettings?.dateFormat||COUNTRY_DATE_FORMAT[country]||"DD/MM/YYYY";
}
$("openClockSettings")?.addEventListener("click",openSetup);
$("setupCountry")?.addEventListener("change",()=>{
  const countryEl=$("setupCountry"),timezoneEl=$("setupTimezone"),formatEl=$("setupDateFormat"),country=countryEl.value;
  if(!COUNTRY_ZONES[country])return;
  countryEl.dataset.validValue=country;
  timezoneEl.value=COUNTRY_ZONES[country];
  timezoneEl.dataset.validValue=timezoneEl.value;
  formatEl.value=COUNTRY_DATE_FORMAT[country]||"DD/MM/YYYY";
});
$("setupTimezone")?.addEventListener("change",()=>{
  const timezoneEl=$("setupTimezone");
  const timezone=timezoneEl.value.trim();
  if(TIMEZONE_LIST.includes(timezone)){
    timezoneEl.dataset.validValue=timezone;
    timezoneEl.setCustomValidity("");
  }
});
// Clock settings are saved by the isolated handler beside the modal so this control remains functional even if another StudyOS module fails.
/* Clock setup is intentionally not a startup gate. The guided tutorial opens it when the user clicks the highlighted settings control. */ $("setupModal")?.classList.remove("open"); document.body.classList.remove("setup-first","setup-gate");
