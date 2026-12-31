import { districtIn } from "./district.js";
import { canonicalDistrict } from "../karnatakaScope.js";

const params = [
  ["TDS", /\btds\b|total dissolved solids|ಟಿಡಿಎಸ್/i],
  ["pH", /\bph\b|ಪಿಎಚ್/i],
  ["nitrate", /nitrates?|ನೈಟ್ರೇಟ್/i],
  ["fluoride", /fluoride|ಫ್ಲೋರೈಡ್/i],
  ["arsenic", /arsenic|ಆರ್ಸೆನಿಕ್/i],
  ["iron", /\biron\b|ಕಬ್ಬಿಣ/i],
  ["turbidity", /turbidity|ಮಸುಕು/i],
  ["hardness", /hardness|ಗಡಸು/i],
  ["chloride", /chloride|ಕ್ಲೋರೈಡ್/i],
  ["conductivity", /conductivity|ವಾಹಕತೆ/i],
];
export function parameterOf(text) {
  return params.find(([,pattern]) => pattern.test(text))?.[0];
}

// Resolve the subject, requested operation and scope independently. A selected
// district alone never converts a definition into a request for measurements.
function interpret(text, previous, selected, preferred) {
  const q = text.normalize("NFKC").trim().replace(/\s+/g," ");
  const rephrase = /previous answer|explain (this|that|it)|simpler|rephrase|simple kannada|ಸರಳವಾಗಿ|ಹಿಂದಿನ ಉತ್ತರ/i.test(q);
  const follow = rephrase || /^(and\b|what about|how about|there\b|why\??$|tell me more|give examples|in kannada|ಮತ್ತೆ|ಹೆಚ್ಚಿನ)|\b(its|it|this|that|there|those|them)\b|ಅದರ|ಅದನ್ನು|ಇದರ|ಅಲ್ಲಿ/i.test(q);
  const lang = /\bin (?:simple )?english\b/i.test(q) ? "en" :
    /\bin (?:simple )?kannada\b|ಕನ್ನಡದಲ್ಲಿ/i.test(q) ? "kn" :
    /[\u0c80-\u0cff]/.test(q.replace(/ದಕ್ಷಿಣ ಕನ್ನಡ/g,"")) ? "kn" :
    follow && previous && !/^(?:my water|is my|what is (?:groundwater|water|pollution))/i.test(q) ? previous.lang : preferred;
  const names = districtIn(q);
  // The published place directory lists Mangaluru under Dakshina Kannada.
  const mangaluru = /\b(mangaluru|mangalore)\b|ಮಂಗಳೂರು|ಮಂಗಳೂರಿ/i.test(q);
  if (mangaluru && !names.includes("Dakshina Kannada")) names.push("Dakshina Kannada");
  const hasPlace = names.length > 0;
  const parameter = parameterOf(q);
  const ground = /ground\s?water|water table|ಅಂತರ್ಜ[ಲಳ]|ಅಂತರ್ಜಲ|ಭೂಗರ್ಭ/i.test(q);
  const rain = /rainfall|rain water|rainwater|ಮಳೆ/i.test(q);
  const water = /water|\btap\b|ನೀರ|ನಳ್ಳಿ/i.test(q) || ground;
  const pollution = /pollut|contamin|ಮಾಲಿನ್ಯ|ಕಲುಷಿತ/i.test(q);
  const local = /my (area|district|village|tap|water)|near me|here\b|ನನ್ನ|ನಮ್ಮ/i.test(q);
  const action = /happen|causes?|why\b|affect|effect|impact|types?|prevent|protect|reduce|avoid|ಕಾರಣ|ಪರಿಣಾಮ|ವಿಧ|ತಡೆ/i.test(q);
  const definition = /^(what (is|are|does)|explain|define|tell me about|meaning of)|ಎಂದರೇನು|ವಿವರಿಸಿ/i.test(q);
  const reading = /latest|recent|measur|reading|levels?|records?|samples?|alerts?|flags?|observations?|report|results?|data\b|ಇತ್ತೀಚ|ಅಳತೆ|ಮಟ್ಟ|ಮಾದರಿ|ಮಾಹಿತಿ|ದಾಖಲೆ|ಎಚ್ಚರಿಕೆ/i.test(q);
  const lab = /laborator|\blabs?\b|ಪ್ರಯೋಗಾಲಯ|where.{0,45}test|ಎಲ್ಲಿ.{0,24}ಪರೀಕ್ಷ/i.test(q);
  const priorData = previous?.lookup;
  const shortPlace = hasPlace && !water && !parameter && !lab && !pollution && !rain &&
    (q.split(" ").length <= 3 || follow);
  const continuation = previous && (follow || shortPlace || /^\s*(causes|examples|types|prevention)\??$/i.test(q));
  const topic = (name,category="WATER_EDUCATION",subject=name) => ({
    lang, topic:name, subject, category:continuation?"FOLLOW_UP":category,
  });
  const lookup = (kind, field=parameter) => {
    const unknownPlace = !hasPlace && /\b(?:in|at|near|for)\s+(?!my\b|the\b|this\b|our\b|water\b|drinking\b|groundwater\b|kannada\b|english\b|me\b)[a-z]/i.test(q);
    let area = hasPlace ? {district:names[0],block:mangaluru?"Mangaluru":"",village:""} :
      previous?.area || selected;
    if (names.length>1 || unknownPlace || /karnataka|ಕರ್ನಾಟಕ/i.test(q) && !hasPlace) area = {};
    return {lang, category:continuation?"FOLLOW_UP":kind, lookup:kind, parameter:field,
      area, ambiguous:names.length>1, unknownPlace, subject:kind};
  };

  if (previous?.topic && (rephrase || /^(?:in (?:simple )?(?:english|kannada)|ಕನ್ನಡದಲ್ಲಿ)[.!? ]*$/i.test(q)) && !parameter && !hasPlace && !water)
    return {...topic(previous.topic,"FOLLOW_UP",previous.subject),simple:true};
  if (water && !hasPlace && definition && /water quality|ಗುಣಮಟ್ಟ/i.test(q) && !/report|test|sample|latest|current|recent|ಇತ್ತೀಚ|ವರದಿ|ಪರೀಕ್ಷ|ಮಾದರಿ/i.test(q) && !parameter)
    return topic("quality");
  if (water && /at home|home test|ಮನೆಯಲ್ಲಿ/i.test(q) && /test|ಪರೀಕ್ಷ/i.test(q)) return topic("homeCheck","PRACTICAL_GUIDANCE");
  if (!parameter && water && (/(?:safe|clear|ಸುರಕ್ಷಿತ|ಸ್ವಚ್ಛ)/i.test(q) && !reading ||
      pollution && /what should|excessive|what do I|ಏನು ಮಾಡ/i.test(q)))
    return topic("household","PRACTICAL_GUIDANCE");
  if (ground && pollution && definition && !action && !hasPlace) return topic("groundPollution","ENVIRONMENTAL","pollution");
  if (/^(hello|hi|hey|namaste|ನಮಸ್ಕಾರ|help)[!.? ]*$/i.test(q)) return topic("hello","GENERAL_KNOWLEDGE");
  if (/capital of karnataka|ಕರ್ನಾಟಕದ ರಾಜಧಾನಿ/i.test(q)) return topic("capital","LOCATION_SPECIFIC");
  if (/photosynthesis|ದ್ಯುತಿಸಂಶ್ಲೇಷಣೆ/i.test(q)) return topic("photosynthesis","GENERAL_KNOWLEDGE");
  if (/climate change|global warming|ಹವಾಮಾನ ಬದಲಾವಣೆ/i.test(q)) return topic("climate","ENVIRONMENTAL");
  if (/water cycle|ಜಲಚಕ್ರ/i.test(q)) return topic("cycle");
  // Distinguish a request to explain a record from a request for the record.
  const educational = !local && !hasPlace && !/\b(latest|recent|current|today|yesterday|nearby|show|find|give|my|our)\b|ಇತ್ತೀಚ|ಇಂದು/i.test(q) &&
    (definition || /^how (?:is|are|does)\b|ಹೇಗೆ.*ಅಳೆಯ/i.test(q));
  if (educational) {
    if (ground && /recharge|ಮರುಪೂರಣ/i.test(q)) return topic("recharge");
    if (ground && /level|water table|ಮಟ್ಟ/i.test(q) && !pollution && !parameter) return topic("levelMeasurement");
    if (pollution && /alert|warning|ಎಚ್ಚರಿಕೆ/i.test(q)) return topic("alertMeaning");
    if (water && /sample|ಮಾದರಿ/i.test(q) && !parameter && !/collect|ಸಂಗ್ರಹ/i.test(q)) return topic("sampleMeaning");
    if (water && /report|testing|water test\b|ವರದಿ|ಪರೀಕ್ಷೆ/i.test(q) && !parameter && !pollution && !/collect|purif/i.test(q)) return topic("testMeaning");
  }
  if (/rain.*harvest|ಮಳೆ.*ಕೊಯ್ಲು/i.test(q)) return topic("harvest","PRACTICAL_GUIDANCE");
  if (/conserv|save water|saving water|ನೀರ.*ಉಳಿಸ/i.test(q)) return topic("conserve","PRACTICAL_GUIDANCE");
  if (/collect|collection|ಸಂಗ್ರಹಿಸ/i.test(q) && /sample|ಮಾದರಿ/i.test(q) && !/when|date/i.test(q)) return topic("collect","PRACTICAL_GUIDANCE");
  if (/purif|treat(ment)?\b|boil|filter|ಶುದ್ಧೀ|ಶುದ್ಧಮಾಡ/i.test(q) && water) return topic("treatment","PRACTICAL_GUIDANCE");
  if (/how (can|do|to|should).{0,24}test|ನೀರ.*ಹೇಗೆ.*ಪರೀಕ್ಷ/i.test(q)) return topic("testing","PRACTICAL_GUIDANCE");
  if (lab && !/results?|readings?|samples?|ಫಲಿತಾಂಶ/i.test(q)) return lookup("LABORATORY_INFORMATION");
  if (ground && /surface water|ಮೇಲ್ಮೈ/i.test(q)) return topic("compare");
  if (rain && ground && (action || /^how/i.test(q))) return topic("recharge","ENVIRONMENTAL");
  if (/waterborne|water.borne|ನೀರಿನಿಂದ ಹರಡುವ/i.test(q)) return topic("microbes");
  if (parameter==="nitrate" && /high|excess|too much|elevated|ಹೆಚ್ಚ/i.test(q)) return topic("highNitrate","PRACTICAL_GUIDANCE");
  if (pollution || (continuation && previous.subject==="pollution")) {
    const explain = name=>topic(name,"ENVIRONMENTAL","pollution");
    if (/agricultur|crops?|farm|ಕೃಷಿ/i.test(q)) return explain("agriculture");
    if (/types?|kinds?|ವಿಧ/i.test(q)) return explain("types");
    if (/prevent|avoid|stop|reduce|control|ತಡೆ/i.test(q)) return explain("prevent");
    if ((ground || continuation && previous.topic==="groundPollution") && action) return explain("groundCauses");
    if (/causes?|why|ಕಾರಣ/i.test(q)) return explain("causes");
    if (/affect|effects?|impact|ಪರಿಣಾಮ/i.test(q)) return explain("effects");
    if (/\bair\b|ವಾಯು/i.test(q)) return explain("air");
    if (/soil|ಮಣ್ಣಿ/i.test(q)) return explain("soil");
    if (!hasPlace && !local && !reading || action || /explain|define/i.test(q)) {
      if (water) return topic("waterPollution","WATER_EDUCATION","pollution");
      return topic("pollution","GENERAL_KNOWLEDGE","pollution");
    }
  }
  if (/protect.*environment|environmental protection|ಪರಿಸರ ಸಂರಕ್ಷಣೆ/i.test(q)) return topic("protect","ENVIRONMENTAL");
  if (continuation && priorData && !ground && !water && !rain && !action && !(parameter && definition))
    return lookup(priorData,parameter || previous.parameter);
  if (rain && (reading || hasPlace)) return topic("noRain","LOCATION_SPECIFIC");
  if (rain) return topic("recharge","ENVIRONMENTAL");
  if (parameter && !hasPlace && !local && (!reading || definition && !/latest|current|reading|record|sample|my /i.test(q))) return topic(parameter);
  if (continuation && priorData==="GROUNDWATER_DATA" && !previous.parameter && action && !pollution && !parameter)
    return topic("levelCauses","ENVIRONMENTAL");
  if (ground && definition && !parameter && !hasPlace && !local && !/latest|current|reading|record|sample|data|ಇತ್ತೀಚ/i.test(q)) return topic("ground");
  if (ground && (reading || hasPlace || local || /quality|chemistry|show|ತೋರಿಸಿ/i.test(q)) && !action)
    return lookup("GROUNDWATER_DATA",parameter || (/quality|chemistry|ಗುಣಮಟ್ಟ/i.test(q)?"chemistry":undefined));
  if (ground) return topic("ground");
  if (/surface water|ಮೇಲ್ಮೈ ನೀರು/i.test(q)) return topic("surface");
  if (water && /karnataka|ಕರ್ನಾಟಕ/i.test(q) && !hasPlace && !reading) return topic("karnataka","LOCATION_SPECIFIC");
  if (parameter || (water || pollution || /alerts?|flags?|sample|ಮಾದರಿ|ಎಚ್ಚರಿಕೆ/i.test(q)) &&
      (hasPlace || local || reading || /safe|quality|ಗುಣಮಟ್ಟ|ಸುರಕ್ಷಿತ/i.test(q) && !definition))
    return lookup("WATER_QUALITY_DATA");
  if (water && /quality|ಗುಣಮಟ್ಟ/i.test(q)) return topic("quality");
  if (water && definition) return topic("water","GENERAL_KNOWLEDGE");
  if (continuation && previous.topic && /more|example|in kannada|in english|ವಿವರಿಸಿ/i.test(q)) return topic(previous.topic,previous.category,previous.subject);
  if (shortPlace) return lookup("LOCATION_SPECIFIC");
  return topic("unknown","UNSUPPORTED_OR_UNCLEAR");
}

export function classifyConversation({messages,district,block,village,lang="en"}) {
  const selected = {district:canonicalDistrict(district),block,village};
  let previous;
  for (const turn of messages) {
    if (turn.role !== "user") continue;
    const next = interpret(turn.content, previous, selected, lang);
    previous = next;
  }
  return previous;
}
