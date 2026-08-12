import type { Database } from "./database"

type Tables = Database["public"]["Tables"]
type Enums = Database["public"]["Enums"]

// Row aliases for the most-used entities.
export type Location = Tables["locations"]["Row"]
export type Profile = Tables["profiles"]["Row"]
export type Customer = Tables["customers"]["Row"]
export type CustomerAddress = Tables["customer_addresses"]["Row"]
export type CustomerContact = Tables["customer_contacts"]["Row"]
export type Lead = Tables["leads"]["Row"]
export type LeadActivity = Tables["lead_activities"]["Row"]
export type TrailerCategory = Tables["trailer_categories"]["Row"]
export type Trailer = Tables["trailers"]["Row"]
export type TrailerFeature = Tables["trailer_features"]["Row"]
export type TrailerEquipment = Tables["trailer_equipment"]["Row"]
export type TrailerPhoto = Tables["trailer_photos"]["Row"]
export type AvailabilityBlock = Tables["trailer_availability_blocks"]["Row"]
export type PricingRuleRow = Tables["pricing_rules"]["Row"]
export type FeeType = Tables["fee_types"]["Row"]
export type MileageRate = Tables["mileage_rates"]["Row"]
export type DeliveryZone = Tables["delivery_zones"]["Row"]
export type Quote = Tables["quotes"]["Row"]
export type QuoteItem = Tables["quote_items"]["Row"]
export type SystemSetting = Tables["system_settings"]["Row"]
export type ActivityLogRow = Tables["activity_logs"]["Row"]
export type AuditLogRow = Tables["audit_logs"]["Row"]

// Enum aliases.
export type TrailerStatus = Enums["trailer_status"]
export type CustomerStatus = Enums["customer_status"]
export type LeadStatus = Enums["lead_status"]
export type LeadType = Enums["lead_type"]
export type LeadSource = Enums["lead_source"]
export type QuoteStatus = Enums["quote_status"]
export type QuoteType = Enums["quote_type"]

/** Trailer with the relations used by cards and detail pages. */
export type TrailerWithRelations = Trailer & {
  trailer_categories: Pick<TrailerCategory, "id" | "name" | "slug"> | null
  trailer_photos: TrailerPhoto[]
}
