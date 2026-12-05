"use client";

import type { BookingDay } from "@/lib/booking-days";

type Props = {
  days: BookingDay[];
  value: string;
  onChange: (iso: string) => void;
  labelledBy: string;
};

/**
 * The 12 bookable days as single-choice options (data-model.md `Booking request.day`). Native
 * radio buttons give arrow-key movement in both directions.
 */
export function DayPicker({ days, value, onChange, labelledBy }: Props) {
  return (
    <div className="bk-days" role="radiogroup" aria-labelledby={labelledBy}>
      {days.map((d) => (
        <label key={d.iso} className="opt">
          <input
            className="vh"
            type="radio"
            name="bk-day"
            value={d.iso}
            checked={value === d.iso}
            onChange={() => onChange(d.iso)}
            aria-label={d.label}
          />
          <b aria-hidden="true">{d.weekday}</b>
          <span className="n" aria-hidden="true">
            {d.day}
          </span>
        </label>
      ))}
    </div>
  );
}
