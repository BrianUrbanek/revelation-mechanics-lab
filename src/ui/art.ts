/** Presentation-only asset map. No rule state or game semantics belong here. */
export const heroArt='./assets/revelation/actors/mara-idle.png';
export const actorArt:Readonly<Record<string,string>>={
  cultist:'./assets/revelation/actors/knife-cultist-idle.png',
  hound:'./assets/revelation/actors/ash-hound-idle.png'
};

/** Provisional card-to-icon assignments; not a mechanical Aspect vocabulary. */
export const approachEmblems:Readonly<Record<string,string>>={
  aggressive:'./assets/revelation/icons/aggressive.png',
  cautious:'./assets/revelation/icons/cautious.png',
  guarded:'./assets/revelation/icons/guarded.png',
  methodical:'./assets/revelation/icons/methodical.png'
};
