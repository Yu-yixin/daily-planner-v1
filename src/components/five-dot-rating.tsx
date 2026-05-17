"use client";

type FiveDotRatingProps = {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  hint: string;
};

export function FiveDotRating({ id, label, value, onChange, hint }: FiveDotRatingProps): React.ReactElement {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold text-slate-900">{label}</legend>
      <div className="flex items-center gap-2" role="radiogroup" aria-labelledby={`${id}-legend`}>
        <span id={`${id}-legend`} className="sr-only">
          {label}
        </span>
        {Array.from({ length: 5 }, (_, index) => {
          const rating = index + 1;
          const active = rating <= value;
          return (
            <button
              key={rating}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${label}: ${rating}`}
              onClick={() => onChange(rating)}
              className={`h-9 w-9 rounded-full border transition ${
                active
                  ? "border-teal-700 bg-teal-600 text-white"
                  : "border-slate-300 bg-slate-100 text-slate-500 hover:border-teal-400"
              }`}
            >
              {rating}
            </button>
          );
        })}
      </div>
      <p className="text-xs leading-5 text-slate-500">{hint}</p>
    </fieldset>
  );
}
