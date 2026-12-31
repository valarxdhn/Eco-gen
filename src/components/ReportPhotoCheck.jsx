// Compatibility component for older form imports. No pre-submission upload.
export function ReportPhotoCheck({language}) {
  return <p>{language==="kn"?"ಸಲ್ಲಿಸಿದ ಬಳಿಕ ಪರಿಶೀಲಿಸಲಾಗುತ್ತದೆ.":"Photos are reviewed after submission."}</p>;
}
