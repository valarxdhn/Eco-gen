import {Label} from "@/context/LanguageContext";
import { reversed } from "@/lib/sampleQuality";

export function DateWarning({row,kn}) {
  if (!reversed(row)) return null;
  return <strong className="block text-amber-950 bg-amber-50 p-2">
    {kn?"ದಿನಾಂಕಗಳಲ್ಲಿ ವ್ಯತ್ಯಾಸವಿದೆ. ಮಾದರಿ ಸಂಗ್ರಹಿಸುವ ಮೊದಲೇ ಫಲಿತಾಂಶ ದಾಖಲಿಸಲಾಗಿದೆ. ದಿನಾಂಕವನ್ನು ಪ್ರಯೋಗಾಲಯದಲ್ಲಿ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಿ.":
      "Date conflict. The reported result predates collection. Confirm the dates with the laboratory before relying on this record."}
  </strong>;
}

export function PanelNote({row,kn}) {
  const missing = row.unavailable_parameters;
  if (!missing?.length) return null;
  return <details className="my-2 text-sm">
    <summary className="cursor-pointer py-2 font-semibold">
      {kn?"ಅಳತೆ ಲಭ್ಯ":"Measured"} · {row.water_quality_parameters.length} · {kn?"ಅಳತೆ ಅಪೂರ್ಣ":"Unavailable"} · {missing.length}
    </summary>
    <p>{kn?"ಮಾಹಿತಿ ಇಲ್ಲವೆಂದರೆ ಅಳತೆ ಶೂನ್ಯ ಎಂದರ್ಥವಲ್ಲ.":"A missing result does not mean zero or that the substance is absent."}</p>
    <ul>{missing.map(({name,reason},i)=><li key={i}><Label>{name || (kn?"ಹೆಸರು ಲಭ್ಯವಿಲ್ಲ":"Unnamed parameter")}</Label> · {
      reason==="unit"?(kn?"ಘಟಕವಿಲ್ಲ":"Missing unit"):reason==="value"?(kn?"ಅಳತೆ ಲಭ್ಯವಿಲ್ಲ":"Missing reading"):(kn?"ಹೆಸರಿಲ್ಲ":"Missing name")
    }</li>)}</ul>
  </details>;
}
