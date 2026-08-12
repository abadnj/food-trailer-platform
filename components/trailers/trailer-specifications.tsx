import type { Trailer } from "@/types/domain"

function SpecRow({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === "") return null
  return (
    <div className="flex justify-between gap-4 border-b py-2 last:border-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right text-sm font-medium">{value}</dd>
    </div>
  )
}

export function TrailerSpecifications({ trailer }: { trailer: Trailer }) {
  const ft = (value: number | null) => (value ? `${Number(value)} ft` : null)
  const lbs = (value: number | null) =>
    value ? `${Number(value).toLocaleString()} lbs` : null
  const gal = (value: number | null) =>
    value ? `${Number(value)} gal` : null

  return (
    <div className="grid gap-8 sm:grid-cols-2">
      <div>
        <h3 className="mb-3 font-semibold">Dimensions & weight</h3>
        <dl>
          <SpecRow label="Length" value={ft(trailer.length)} />
          <SpecRow label="Width" value={ft(trailer.width)} />
          <SpecRow label="Height" value={ft(trailer.height)} />
          <SpecRow label="Empty weight" value={lbs(trailer.empty_weight)} />
          <SpecRow label="GVWR" value={lbs(trailer.gvwr)} />
          <SpecRow label="Axles" value={trailer.axle_count} />
          <SpecRow label="Hitch" value={trailer.hitch_type} />
        </dl>
      </div>
      <div>
        <h3 className="mb-3 font-semibold">Utilities</h3>
        <dl>
          <SpecRow label="Electrical service" value={trailer.electrical_service} />
          <SpecRow
            label="Generator"
            value={trailer.generator_required ? "Required" : "Not required"}
          />
          <SpecRow label="Fresh water" value={gal(trailer.water_capacity)} />
          <SpecRow label="Wastewater" value={gal(trailer.wastewater_capacity)} />
          <SpecRow label="Propane" value={trailer.propane_configuration} />
        </dl>
      </div>
      <div>
        <h3 className="mb-3 font-semibold">Unit details</h3>
        <dl>
          <SpecRow label="Unit number" value={trailer.unit_number} />
          <SpecRow label="Manufacturer" value={trailer.manufacturer} />
          <SpecRow label="Model" value={trailer.model} />
          <SpecRow label="Year" value={trailer.model_year} />
        </dl>
      </div>
      {trailer.electrical_requirements && (
        <div>
          <h3 className="mb-3 font-semibold">Electrical requirements</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {trailer.electrical_requirements}
          </p>
        </div>
      )}
    </div>
  )
}
