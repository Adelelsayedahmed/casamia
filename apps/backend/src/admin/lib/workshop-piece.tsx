// One piece of an order to make, as the Workshop sees it (feature 005, FR-005, FR-017): its photo,
// name, size, fabric and how many. No price and no customer: the backend doesn't send them.
import { Badge, Text } from "@medusajs/ui";
import type { WorkshopOrder } from "../../lib/workshop";
import { sizeText } from "../../lib/size-text";

export type WorkshopPiece = WorkshopOrder["pieces"][number];

export const PieceToMake = ({ piece, large }: { piece: WorkshopPiece; large: boolean }) => {
  const { photo, name, options, customSize, quantity, madeToOrder } = piece;
  const size = large ? "size-28 sm:size-40" : "size-16";
  return (
    <li className="flex items-start gap-x-4">
      {photo === null ? (
        <div className={`${size} bg-ui-bg-component shrink-0 rounded-md`} />
      ) : (
        // The whole piece, never cut: its photo is on white.
        <img src={photo} alt="" className={`${size} shrink-0 rounded-md bg-white object-contain`} />
      )}
      <div className="flex min-w-0 flex-col items-start gap-y-0.5">
        <Text size={large ? "large" : "small"} weight="plus">
          {quantity > 1 ? `${name} × ${String(quantity)}` : name}
        </Text>
        {options.map((option) => (
          <Text key={option.name} size="small" className="text-ui-fg-subtle">
            {`${option.name}: ${option.value}`}
          </Text>
        ))}
        {customSize !== null && (
          <Text size="small" weight="plus">
            {`Custom size: ${sizeText(customSize)} cm`}
          </Text>
        )}
        {!madeToOrder && <Badge size="2xsmall">From stock, nothing to make</Badge>}
      </div>
    </li>
  );
};
