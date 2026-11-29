// Verify CP formula against known values
const CP_MULTIPLIERS = {
  1: 0.094, 1.5: 0.135137432, 2: 0.16639787, 2.5: 0.192650919, 3: 0.21573247,
  3.5: 0.236572661, 4: 0.25572005, 4.5: 0.273530381, 5: 0.29024988, 5.5: 0.306057377,
  6: 0.3210876, 6.5: 0.335445036, 7: 0.34921268, 7.5: 0.362457751, 8: 0.37523559,
  8.5: 0.387592406, 9: 0.39956728, 9.5: 0.411193551, 10: 0.4225, 10.5: 0.432926419,
  11: 0.44310755, 11.5: 0.4530599578, 12: 0.46279839, 12.5: 0.472336083, 13: 0.48168495,
  13.5: 0.4908558, 14: 0.49985844, 14.5: 0.508701765, 15: 0.51739395, 15.5: 0.525942511,
  16: 0.53435433, 16.5: 0.542635767, 17: 0.55079269, 17.5: 0.558830576, 18: 0.56675452,
  18.5: 0.574569153, 19: 0.58227891, 19.5: 0.589887917, 20: 0.5974, 20.5: 0.60482367,
  21: 0.61215729, 21.5: 0.619399365, 22: 0.62655413, 22.5: 0.633627977, 23: 0.64062295,
  23.5: 0.647541447, 24: 0.65438643, 24.5: 0.661160393, 25: 0.667865, 25.5: 0.674503884,
  26: 0.68107855, 26.5: 0.687591561, 27: 0.6940447, 27.5: 0.700439853, 28: 0.70677921,
  28.5: 0.713064949, 29: 0.71929909, 29.5: 0.725483513, 30: 0.73161926, 30.5: 0.734741,
  31: 0.7377626, 31.5: 0.7407842, 32: 0.7438058, 32.5: 0.7468274, 33: 0.749849,
  33.5: 0.7528706, 34: 0.7558922, 34.5: 0.7589138, 35: 0.7619354, 35.5: 0.764957,
  36: 0.7679786, 36.5: 0.771, 37: 0.7740216, 37.5: 0.7770432, 38: 0.7800648,
  38.5: 0.7830864,   39: 0.786108, 39.5: 0.7891296, 40: 0.7903001, 40.5: 0.7931355,
  41: 0.795971, 41.5: 0.7988065, 42: 0.801642, 42.5: 0.8044775, 43: 0.807313,
  43.5: 0.8101485, 44: 0.812984, 44.5: 0.8158195, 45: 0.818655, 45.5: 0.8214905,
  46: 0.824326, 46.5: 0.8271615, 47: 0.829997, 47.5: 0.8328325, 48: 0.835668,
  48.5: 0.8385035,   49: 0.841339, 49.5: 0.8441745, 50: 0.84029999,
};

function getCP(baseAttack, baseDefense, baseStamina, ivAttack, ivDefense, ivStamina, level) {
  const cpm = getCPM(level);
  const attack = baseAttack + ivAttack;
  const defense = baseDefense + ivDefense;
  const stamina = baseStamina + ivStamina;
  const cp = Math.floor((attack * Math.sqrt(defense) * Math.sqrt(stamina) * cpm * cpm) / 10);
  return Math.max(10, cp);
}

function getCPM(level) {
  const rounded = Math.round(level * 2) / 2;
  return CP_MULTIPLIERS[rounded] ?? CP_MULTIPLIERS[50];
}

// Test cases from known values
const testCases = [
  { name: "Charizard", baseAttack: 223, baseDefense: 173, baseStamina: 186, expected50: 3266, expected40: 2889 },
  { name: "Bulbasaur", baseAttack: 118, baseDefense: 111, baseStamina: 128, expected50: 1260, expected40: 1115 },
  { name: "Mewtwo", baseAttack: 300, baseDefense: 182, baseStamina: 214, expected50: 4724, expected40: 4178 },
  { name: "Gengar", baseAttack: 261, baseDefense: 156, baseStamina: 155, expected50: 3322, expected40: 2939 },
  { name: "Slaking", baseAttack: 290, baseDefense: 191, baseStamina: 235, expected50: 4887, expected40: 4323 },
  { name: "Regigigas", baseAttack: 341, baseDefense: 210, baseStamina: 220, expected50: 5780, expected40: 5112 },
];

console.log("Testing CP formula:");
for (const tc of testCases) {
  const calculated50 = getCP(tc.baseAttack, tc.baseDefense, tc.baseStamina, 15, 15, 15, 50);
  const calculated40 = getCP(tc.baseAttack, tc.baseDefense, tc.baseStamina, 15, 15, 15, 40);
  const diff50 = Math.abs(calculated50 - tc.expected50);
  const accuracy50 = (100 - (diff50 / tc.expected50 * 100)).toFixed(2);
  const diff40 = Math.abs(calculated40 - tc.expected40);
  const accuracy40 = (100 - (diff40 / tc.expected40 * 100)).toFixed(2);
  console.log(`${tc.name}:`);
  console.log(`  Level 50: ${calculated50} (expected ${tc.expected50}) - ${accuracy50}% accurate`);
  console.log(`  Level 40: ${calculated40} (expected ${tc.expected40}) - ${accuracy40}% accurate`);
  console.log();
}