// Everyday trades. A trade is what somebody is used to doing and known for. It gives no right and no duty.
export const TRADES = ['gardener', 'woodcutter', 'carpenter', 'weaver', 'cook', 'healer', 'teacher', 'fisher', 'potter', 'smith', 'herder', 'keeper of records', 'clock keeper', 'mender', 'storyteller', 'guard', 'priest', 'hunter'] as const;
export type Trade = (typeof TRADES)[number];
