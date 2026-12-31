import { canonicalDistrict } from "../karnatakaScope.js";

export const nativeDistricts = {"ಬಾಗಲಕೋಟೆ": "Bagalkote", "ಬಳ್ಳಾರಿ": "Ballari", "ಬೆಳಗಾವಿ": "Belagavi", "ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ": "Bengaluru Rural", "ಬೆಂಗಳೂರು ನಗರ": "Bengaluru Urban", "ಬೀದರ್": "Bidar", "ಚಾಮರಾಜನಗರ": "Chamarajanagara", "ಚಿಕ್ಕಬಳ್ಳಾಪುರ": "Chikkaballapura", "ಚಿಕ್ಕಮಗಳೂರು": "Chikkamagaluru", "ಚಿತ್ರದುರ್ಗ": "Chitradurga", "ದಕ್ಷಿಣ ಕನ್ನಡ": "Dakshina Kannada", "ದಾವಣಗೆರೆ": "Davangere", "ಧಾರವಾಡ": "Dharwad", "ಗದಗ": "Gadag", "ಹಾಸನ": "Hassan", "ಹಾವೇರಿ": "Haveri", "ಕಲಬುರಗಿ": "Kalaburagi", "ಕೊಡಗು": "Kodagu", "ಕೋಲಾರ": "Kolar", "ಕೊಪ್ಪಳ": "Koppal", "ಮಂಡ್ಯ": "Mandya", "ಮೈಸೂರು": "Mysuru", "ರಾಯಚೂರು": "Raichur", "ರಾಮನಗರ": "Ramanagara", "ಶಿವಮೊಗ್ಗ": "Shivamogga", "ತುಮಕೂರು": "Tumakuru", "ಉಡುಪಿ": "Udupi", "ಉತ್ತರ ಕನ್ನಡ": "Uttara Kannada", "ವಿಜಯನಗರ": "Vijayanagar", "ವಿಜಯಪುರ": "Vijayapura", "ಯಾದಗಿರಿ": "Yadgir"};

export function districtIn(question) {
  const words = question.split(/[^a-z]+/i).filter(Boolean);
  const found = new Set();
  if (question.includes("ಮೈಸೂರಿ")) found.add("Mysuru");
  for(const [name,district] of Object.entries(nativeDistricts)) if(question.includes(name)) found.add(district);
  words.forEach((word, i) => {
    const district =
      canonicalDistrict(word + " " + (words[i + 1] || "")) ||
      canonicalDistrict(word);
    if (district) found.add(district);
  });
  return [...found];
}
