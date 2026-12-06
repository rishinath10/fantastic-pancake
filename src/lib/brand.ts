// One place for the platform's public identity. The name is still to be decided.
export const BRAND = {
  name: "Homestays",
  tagline: "Malaysian homestays, booked in one chat",
  company: "Art Engine My Solutions",
  // WhatsApp business number guests chat with, digits only incl. country code (e.g. 60123456789).
  whatsapp: (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined)?.replace(/\D/g, "") ?? "",
};

export function waLink(text: string): string | null {
  if (!BRAND.whatsapp) return null;
  return `https://wa.me/${BRAND.whatsapp}?text=${encodeURIComponent(text)}`;
}
