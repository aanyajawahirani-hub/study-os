
      (function(){
        const country=document.getElementById("setupCountry"), countryList=document.getElementById("countryOptions");
        const timezone=document.getElementById("setupTimezone"), timezoneList=document.getElementById("timezoneOptions");
        if(!country||!countryList||!timezone||!timezoneList)return;
        const countries=["India","United States","United Kingdom","Australia","Singapore","United Arab Emirates","Canada","Japan","Germany","France","Brazil","China","South Korea","New Zealand","South Africa","Nepal","Bangladesh","Sri Lanka","Malaysia","Indonesia","Thailand"];
        const zones=(()=>{
          try{
            const raw=Intl.supportedValuesOf("timeZone").filter(z=>!z.startsWith("Etc/")&&!z.startsWith("Indian/")&&z!=="Asia/Calcutta");
            return Array.from(new Set(["Asia/Kolkata",...raw])).sort();
          }catch(e){
            return ["Asia/Kolkata","Asia/Dubai","Asia/Singapore","Asia/Tokyo","Australia/Sydney","Europe/London","Europe/Paris","Europe/Berlin","America/New_York","America/Chicago","America/Denver","America/Los_Angeles","Pacific/Auckland"];
          }
        })();
        function setupSearch(input,list,items){
          const render=()=>{
            const q=input.value.trim().toLowerCase();
            const ranked=items.map(item=>{
              const label=(item.label||item).toLowerCase(), value=(item.value||item).toLowerCase();
              let score=999;
              if(!q)score=0;
              else if(label===q||value===q)score=0;
              else if(label.startsWith(q)||value.startsWith(q))score=1;
              else if(label.split(/[\\s·/,-]+/).some(part=>part.startsWith(q)))score=2;
              else if(label.includes(q)||value.includes(q))score=3;
              return {item,score};
            }).filter(x=>x.score<999).sort((a,b)=>a.score-b.score||String(a.item.label||a.item).localeCompare(String(b.item.label||b.item))).slice(0,12);
            list.innerHTML=ranked.map(({item})=>{
              const value=item.value||item, label=item.label||item;
              const sub=item.sub?'<small>'+item.sub+'</small>':"";
              return '<button type="button" class="search-option" role="option" data-value="'+value.replace(/"/g,"&quot;")+'"><span>'+label+'</span>'+sub+'</button>';
            }).join("");
            list.hidden=!ranked.length;
            input.setAttribute("aria-expanded",String(!list.hidden));
          };
          input.addEventListener("focus",render);
          input.addEventListener("input",()=>{input.dataset.validValue="";render()});
          list.addEventListener("click",e=>{
            const option=e.target.closest(".search-option"); if(!option)return;
            input.value=option.dataset.value; input.dataset.validValue=option.dataset.value; list.hidden=true; input.setAttribute("aria-expanded","false");
            input.dispatchEvent(new Event("change",{bubbles:true}));
          });
          document.addEventListener("click",e=>{if(!input.parentElement.contains(e.target)){list.hidden=true;input.setAttribute("aria-expanded","false")}});
        }
        setupSearch(country,countryList,countries.map(x=>({value:x,label:x})));
        const zoneLabels=zones.map(z=>{
          const parts=z.split("/");
          const region=parts[0], place=parts.slice(1).join(" · ").replace(/_/g," ");
          const countryName=region==="Asia"&&place.includes("Kolkata")?"India Standard Time":region==="America"&&place.includes("New York")?"Eastern Time (New York)":region==="Europe"&&place.includes("London")?"United Kingdom Time":place;
          return {value:z,label:countryName,sub:z};
        });
        setupSearch(timezone,timezoneList,zoneLabels);
      })();
      