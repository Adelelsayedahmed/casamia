// On its own so workflows and jobs can use it without loading the bag's routes: Medusa loads every
// workflow when it starts, setting up the database included.

/** How long a request for a bag waits for another on the same bag, in seconds. */
export const BAG_WAIT = 30;
