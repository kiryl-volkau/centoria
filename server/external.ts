// Neutral place for one operator-owned outside service. Nothing is configured, named or called here.
// An operator adapter must be supplied from outside version control, keep its credentials on the server,
// map each island to separate accounts, and ask the Keeper before every kind of outside effect.
export interface ExternalAdapter { state(): 'disabled' }
export const NO_EXTERNAL: ExternalAdapter = { state: () => 'disabled' };
