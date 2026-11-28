/** The API shapes the app uses (backend/app/schemas). */

export type Page<T> = { items: T[]; total: number; limit: number; offset: number };

export type AvailabilityStatus = 'in_stock' | 'low_stock' | 'unavailable';

export type MedicineMatch = {
  product_id: number;
  product_name: string;
  drug_id: number;
  drug_name: string;
  brand: string | null;
  strength: string | null;
  dosage_form: string | null;
  pack_size: string | null;
  available_pharmacy_count: number;
};

/** Decimals arrive as strings. */
export type PharmacyAvailability = {
  offer_id: number;
  product_id: number;
  product_name: string;
  drug_id: number;
  drug_name: string;
  strength: string | null;
  dosage_form: string | null;
  pharmacy_organization_id: number;
  pharmacy_name: string;
  location_id: number;
  location_name: string;
  address: string | null;
  latitude: string | null;
  longitude: string | null;
  phone: string | null;
  unit_price: string;
  currency: string;
  availability_status: AvailabilityStatus;
  last_updated: string;
  distance_km: number | null;
  directions_url: string | null;
};

export type PharmacyLocationDetail = {
  pharmacy_organization_id: number;
  pharmacy_name: string;
  location_id: number;
  location_name: string;
  address: string | null;
  city: string | null;
  region: string | null;
  latitude: string | null;
  longitude: string | null;
  phone: string | null;
  directions_url: string | null;
  medicines: PharmacyAvailability[];
};

export type TokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  device_token: string | null;
  idle_timeout_seconds: number | null;
  session_expires_at: string | null;
};

export type Me = {
  user_id: number;
  name: string;
  email: string;
  phone: string | null;
  account_type: 'patient' | 'pharmacy' | 'supplier';
  phone_verified: boolean;
  phone_verification_pending: boolean;
  phone_verification_available: boolean;
  is_platform_admin: boolean;
};

export type PhoneStatus = {
  phone: string | null;
  phone_masked: string | null;
  verified: boolean;
  pending: boolean;
  required: boolean;
  sms_available: boolean;
  sandbox: boolean;
  challenge_id: string | null;
  expires_at: string | null;
  resend_available_at: string | null;
};

export type PhoneCodeSent = {
  challenge_id: string;
  phone_masked: string;
  expires_at: string;
  resend_available_at: string;
  sandbox: boolean;
};

export type UnitInfo = { unit_version: number; stock_unit: string; unit_label: string | null; pack_size: string | null };

export type ReservationOptions = {
  reservable: boolean;
  reason: string | null;
  message: string | null;
  availability_status: AvailabilityStatus | null;
  max_quantity: number | null;
  unit: UnitInfo;
  unit_price: string | null;
  currency: string | null;
  response_hours: number;
  collection_hours: number;
};

export type ReservationStatus = 'requested' | 'confirmed' | 'declined' | 'cancelled' | 'collected' | 'expired';

export type Reservation = {
  reference: string;
  status: ReservationStatus;
  medicine: {
    product_id: number;
    product_name: string;
    drug_name: string;
    brand: string | null;
    strength: string | null;
    dosage_form: string | null;
  };
  branch: {
    location_id: number;
    name: string;
    pharmacy_name: string;
    address: string | null;
    city: string | null;
    phone: string | null;
    whatsapp_phone: string | null;
  };
  quantity: number;
  unit: UnitInfo;
  unit_price: string;
  currency: string;
  contact_phone: string;
  note: string | null;
  submitted_at: string;
  respond_by: string;
  confirmed_at: string | null;
  collect_by: string | null;
  closed_at: string | null;
  decline_reason: string | null;
  cancel_reason: string | null;
  system_reason: string | null;
  can_cancel: boolean;
};

export type HistoryEntry = {
  from_status: string | null;
  to_status: string;
  by: 'patient' | 'pharmacy' | 'system';
  system_reason: string | null;
  reason: string | null;
  changed_at: string;
};

export type ReservationDetail = Reservation & { history: HistoryEntry[] };
