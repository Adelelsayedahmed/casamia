// Whether the Workshop is still to be sent on from the profile Medusa opens to their list (feature 005,
// research R2; widgets/workshop-first.tsx): once for each time they sign in or open the back office,
// but not when they opened the profile's own address. Kept for this browser tab.

/** Whether the back office was opened somewhere else than on the profile itself. */
export const opensElsewhere = (address: string) => !address.endsWith("/settings/profile");

let due = opensElsewhere(window.location.pathname);

export const isDue = () => due;
/** Sent on: "Profile" opens the profile from now on. */
export const landed = () => {
  due = false;
};
/** Someone signs in, perhaps another person on the same tablet. */
export const signingIn = () => {
  due = true;
};
