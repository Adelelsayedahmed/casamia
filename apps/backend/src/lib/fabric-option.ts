// The fabric library (data-model.md D9) is a shared product option. The seed names it "Fabric",
// and the store remembers its id in its metadata under FABRIC_OPTION_KEY (Adel, 19 Dec 2026), so
// everything finds it by that id and the owner may rename it. Kept in a file of its own so the
// admin panels can use it without the backend's workflows.
export const FABRIC_OPTION = "Fabric";
export const FABRIC_OPTION_KEY = "fabric_option_id";
