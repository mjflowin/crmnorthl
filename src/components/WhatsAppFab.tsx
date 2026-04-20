import { MessageCircle } from "lucide-react";

const WHATSAPP_NUMBER = "5585988029005";
const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`;

export function WhatsAppFab() {
  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-6 right-6 z-50 flex items-center justify-center w-14 h-14 rounded-full bg-[#25D366] text-white shadow-lg hover:scale-110 transition-transform"
      aria-label="Abrir WhatsApp"
    >
      <MessageCircle className="h-7 w-7" />
    </a>
  );
}
