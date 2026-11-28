/** "Amoxicillin 500mg": the product name with its strength, once. */
export function medicineLabel(m: { product_name: string; strength?: string | null }) {
  return m.strength && !m.product_name.includes(m.strength) ? `${m.product_name} ${m.strength}` : m.product_name;
}

/** How the medicine is counted ("box", "tablet"...), for labels. */
export function unitName(unit: { unit_label: string | null; stock_unit: string }) {
  return unit.unit_label || unit.stock_unit;
}

/** Digits only, keeping a leading +, for tel: links. */
export function telUrl(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}
