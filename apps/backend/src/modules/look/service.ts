import type { Context, InferTypeOf } from "@medusajs/framework/types";
import { InjectTransactionManager, MedusaContext, MedusaService } from "@medusajs/framework/utils";
import { Look } from "./models/look";
import { LookPin } from "./models/look-pin";

type LookRecord = InferTypeOf<typeof Look>;
type PinRecord = InferTypeOf<typeof LookPin>;

/** A look as the back office saves it: everything at once. */
export interface LookInput {
  /** None for a new look. */
  id?: string;
  name: string;
  hidden: boolean;
  /** In the order they were placed. */
  pins: { x: number; y: number }[];
}

export interface SavedLook extends Omit<LookRecord, "pins"> {
  /** One for each pin given, in the same order. */
  pins: PinRecord[];
}

class LookModuleService extends MedusaService({ Look, LookPin }) {
  /** Adds a look after the others, or changes one in its place; its pins are replaced. */
  @InjectTransactionManager()
  async saveLook(
    { id, name, hidden, pins }: LookInput,
    @MedusaContext() context: Context = {},
  ): Promise<SavedLook> {
    let look;
    if (id === undefined) {
      const [last] = await this.listLooks({}, { order: { rank: "DESC" }, take: 1 }, context);
      look = await this.createLooks({ name, hidden, rank: (last?.rank ?? -1) + 1 }, context);
    } else {
      look = await this.updateLooks({ id, name, hidden }, context);
      await this.deleteLookPins({ look_id: id }, context);
    }
    const placed = pins.map(({ x, y }, rank) => ({ x, y, rank, look_id: look.id }));
    const saved = await this.createLookPins(placed, context);
    return { ...look, pins: saved.sort((a, b) => a.rank - b.rank) };
  }

  /** Puts the looks in this order. */
  @InjectTransactionManager()
  async orderLooks(ids: string[], @MedusaContext() context: Context = {}): Promise<void> {
    await this.updateLooks(
      ids.map((id, rank) => ({ id, rank })),
      context,
    );
  }
}

export default LookModuleService;
