import { MedusaError, MedusaService } from "@medusajs/framework/utils";
import { TeamChange } from "./models/team-change";

class TeamChangeModuleService extends MedusaService({ TeamChange }) {
  /** What was done stays as it was written (data-model.md D38): a mistake is a change of its own. */
  override updateTeamChanges: (...lines: unknown[]) => Promise<never> = () =>
    Promise.reject(
      new MedusaError(MedusaError.Types.NOT_ALLOWED, "A line of the history is never changed"),
    );
}

export default TeamChangeModuleService;
