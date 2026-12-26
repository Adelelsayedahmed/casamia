// Words of Medusa's own pages that a person on the team meets before they know the back office
// (feature 005): signing in, an invitation, a new password. Only these; the rest stay Medusa's.
export default {
  en: {
    translation: {
      login: { title: "Casamia's back office" },
      invite: {
        title: "Welcome to Casamia",
        successHint: "Sign in with your email and the password you chose.",
        successAction: "Sign in",
      },
      resetPassword: {
        successfulRequestTitle: "Check your email",
        // The same for an address without an account, so nobody learns which ones have one.
        successfulRequest:
          "If this address has an account, a link to choose a new password is on its way to it. The link works once, for 15 minutes.",
      },
    },
  },
};
