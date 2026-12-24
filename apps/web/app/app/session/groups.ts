/**
 * The ten groups of the feature card (Compass's catalog/package_groups.yaml) as titles. A group the list does
 * not have is shown as its name with spaces.
 */
const TITLES: Record<string, readonly [string, string]> = {
  getting_in: ["Getting in", "शुरू करना"],
  own_profile: ["Your own profile", "आपकी प्रोफ़ाइल"],
  main_thing: ["The main thing", "मुख्य काम"],
  between_people: ["Between people", "लोगों के बीच"],
  niche: ["What makes it yours", "जो इसे आपका बनाता है"],
  safety: ["Safety", "सुरक्षा"],
  messages: ["Messages", "संदेश"],
  money: ["Money", "पैसे"],
  settings_account: ["Settings and account", "सेटिंग और खाता"],
  behind_the_scenes: ["Looking after the app", "ऐप की देखभाल"],
};

export function groupTitle(id: string, language?: string): string {
  const known = TITLES[id];
  if (known) return known[language === "hi" ? 1 : 0];
  const words = id.replaceAll("_", " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Other";
}
