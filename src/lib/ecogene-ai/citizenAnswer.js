import { validSample, validDate } from "./observations.js";
import { sampleEvidence } from "../sampleEvidence.js";
import { groqProvider } from "./providers/groq.js";

export function quota(max,period=60000){
  let start,used=0;
  return (now=Date.now())=>{
    if(start===undefined || now-start>=period){start=now;used=0;}
    return ++used<=max;
  };
}
const budget=quota(6);
// Only accept approved reply choices. No citizen message, location or record leaves the server.
export async function style(lang,intent,signal,env=process.env,allow=budget,provider=groqProvider){
  if(env.ECOGENE_CHAT_PROVIDER!=="groq" || !env.GROQ_API_KEY?.trim() || !env.GROQ_MODEL?.trim() || !allow()) return "summary";
  try{
    const {reply}=await provider.generateReply({apiKey:env.GROQ_API_KEY,modelId:env.GROQ_MODEL,timeoutMs:2500,signal,
      systemInstruction:"Select a conversational response. Return only steps for a request for next actions or summary for facts.",
      messages:[{role:"user",content:JSON.stringify({lang,intent})}]});
    return reply==="steps"?"steps":"summary";
  }catch{return "summary";}
}
export function answer(area,data,lang,layout="summary",samples=null){
  const t=(en,kn)=>lang==="kn"?kn:en;
  const lines=[[area.village,area.block,area.district].filter(Boolean).join(" · ")];
  const records=[];
  const source="JJM WQMIS L2";
  const next=t("Confirm fees and collection instructions with a testing laboratory.","ಶುಲ್ಕ ಮತ್ತು ಮಾದರಿ ಸಂಗ್ರಹಿಸುವ ವಿಧಾನವನ್ನು ಪ್ರಯೋಗಾಲಯದಿಂದ ತಿಳಿಯಿರಿ.");
  if(samples?.samples?.length){
    lines.push(t("Published WQMIS samples","ಪ್ರಕಟಿತ WQMIS ಮಾದರಿಗಳು")+" · "+samples.total);
    for(const row of samples.samples.slice(0,5)){
      if(row.source!=="JJM_WQMIS") continue;
      if(!validSample(row)){
        lines.push(t("A sample has missing or inconsistent dates and was excluded from the readings.","ದಿನಾಂಕ ಇಲ್ಲದ ಅಥವಾ ದಿನಾಂಕ ಹೊಂದಿಕೆಯಾಗದ ಮಾದರಿಯನ್ನು ಅಳತೆಗಳಿಂದ ಹೊರಗಿಡಲಾಗಿದೆ."));
        continue;
      }
      const source="JJM WQMIS · "+(row.sample_source==="ftk"?t("Field screening","ಕ್ಷೇತ್ರ ಪರೀಕ್ಷೆ"):t("Laboratory","ಪ್ರಯೋಗಾಲಯ"));
      const values=[];
      for(const p of row.water_quality_parameters || []){
        if(!p.unit?.trim() || !p.parameter_name || !Number.isFinite(p.measured_value)) continue;
        values.push([p.parameter_name,p.measured_value,p.unit].join(" "));
        records.push({district:area.district,date:row.sample_tested_date,source,reference:row.source_url,
          location:row.locations?.village,parameter:p.parameter_name,value:p.measured_value,unit:p.unit});
      }
      if(values.length)lines.push([source,row.locations?.village,row.sample_tested_date,sampleEvidence(row,lang),...values].filter(Boolean).join(" · "));
    }
  }else lines.push(samples?t("No matching published measurements.","ಹೊಂದುವ ಪ್ರಕಟಿತ ಅಳತೆಗಳಿಲ್ಲ."):t("Published measurements unavailable.","ಪ್ರಕಟಿತ ಅಳತೆಗಳು ಲಭ್ಯವಿಲ್ಲ."));
  lines.push(t("Household tap alerts · JJM WQMIS L2","ಮನೆಯ ನಳ್ಳಿ ಎಚ್ಚರಿಕೆಗಳು · JJM WQMIS L2"));
  if(!data?.coverage?.count){
    lines.push(data && data.liveCount===0 || data && !data.snapshotOnly?t("No matching tap samples.","ಹೊಂದುವ ನಳ್ಳಿ ಮಾದರಿಗಳಿಲ್ಲ."):t("Live data unavailable. No matching archive.","ಹೊಸ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ. ಹೊಂದುವ ಹಿಂದಿನ ದಾಖಲೆಯೂ ಇಲ್ಲ."));
  }else{
    const {count,latest}=data.coverage;
    if(data.snapshotOnly)lines.push(t("Archive only","ಹಿಂದಿನ ದಾಖಲೆಗಳು ಮಾತ್ರ")+" · "+data.captured);
    lines.push([source,data.year,count+" "+t("tap samples including archive","ಹಿಂದಿನ ದಾಖಲೆ ಸೇರಿ ನಳ್ಳಿ ಮಾದರಿಗಳು"),t("Latest test","ಇತ್ತೀಚಿನ ಪರೀಕ್ಷೆ")+" "+(validDate(latest)?latest:"—")].join(" · "));
    if(data.liveCount!=null) lines.push(t("Matching L2 database samples","ದತ್ತಸಂಚಯದಲ್ಲಿ ಹೊಂದುವ ಮಾದರಿಗಳು")+" · "+data.liveCount);
    records.push({district:area.district,date:validDate(latest)?latest:undefined,value:count,unit:t("tap samples","ನಳ್ಳಿ ಮಾದರಿಗಳು"),source,reference:"https://ejalshakti.gov.in/WQMIS/Report/Labtesting_source_deleivery"});
    const live=data.alerts.filter(r=>!data.snapshotOnly&&!r.archived&&r.recent);
    if(live.length)lines.push(t("Recent flagged samples","ಇತ್ತೀಚಿನ ಎಚ್ಚರಿಕೆಯ ಮಾದರಿಗಳು")+" · "+live.length);
    else if(!data.snapshotOnly)lines.push(t("No recent live flags within available coverage. This is not a negative test.","ಲಭ್ಯ ಹೊಸ ದಾಖಲೆಗಳಲ್ಲಿ ಇತ್ತೀಚಿನ ಎಚ್ಚರಿಕೆಗಳಿಲ್ಲ. ಪರೀಕ್ಷೆಯಲ್ಲಿ ಸಮಸ್ಯೆ ಇಲ್ಲವೆಂದು ಇದರ ಅರ್ಥವಲ್ಲ."));
    if(data.alerts.length>live.length)lines.push(t("Archived, older or undated flags","ಹಿಂದಿನ ಅಥವಾ ದಿನಾಂಕವಿಲ್ಲದ ಎಚ್ಚರಿಕೆಗಳು")+" · "+(data.alerts.length-live.length));
    for(const r of [...live,...data.alerts.filter(x=>!live.includes(x))].slice(0,3)){
      if (r.collected && r.tested && r.collected>r.tested)
        lines.push(t("Date conflict. The reported test precedes collection.","ದಿನಾಂಕಗಳಲ್ಲಿ ವ್ಯತ್ಯಾಸವಿದೆ. ಪರೀಕ್ಷೆಯ ದಿನಾಂಕ ಮಾದರಿ ಸಂಗ್ರಹದ ದಿನಾಂಕಕ್ಕಿಂತ ಹಿಂದಿನದು."));
      lines.push([r.archived||data.snapshotOnly?t("Archive","ಹಿಂದಿನ ದಾಖಲೆ"):r.recent?t("Recent","ಇತ್ತೀಚಿನ"):t("Older or undated","ಹಳೆಯ ಅಥವಾ ದಿನಾಂಕವಿಲ್ಲದ"),
        t("Tested","ಪರೀಕ್ಷೆ")+" "+r.tested,r.collected&&t("Collected","ಸಂಗ್ರಹ")+" "+r.collected,
        ...r.readings.filter(x=>Number.isFinite(x.value)&&x.unit?.trim()).map(x=>[x.name,x.value,x.unit].join(" "))].filter(Boolean).join(" · "));
    }
  }
  lines.push(t("Partial records cannot establish the safety of your household water.","ಈ ಅಪೂರ್ಣ ದಾಖಲೆಗಳಿಂದ ನಿಮ್ಮ ಮನೆಯ ನೀರು ಸುರಕ್ಷಿತವೆಂದು ನಿರ್ಧರಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ."));
  if(layout==="steps")lines.splice(1,0,next);else lines.push(next);
  return {reply:lines.join("\n\n"),records,notes:[]};
}
