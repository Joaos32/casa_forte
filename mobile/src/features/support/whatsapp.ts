type WhatsAppUrlInput = {
  phoneNumber?: string;
  message: string;
};

export const sanitizeWhatsAppPhoneNumber = (phoneNumber?: string) =>
  phoneNumber?.replace(/\D/g, "") ?? "";

export const buildWhatsAppUrl = ({ phoneNumber, message }: WhatsAppUrlInput) => {
  const encodedMessage = encodeURIComponent(message);
  const sanitizedPhoneNumber = sanitizeWhatsAppPhoneNumber(phoneNumber);

  if (!sanitizedPhoneNumber) {
    return `https://wa.me/?text=${encodedMessage}`;
  }

  return `https://wa.me/${sanitizedPhoneNumber}?text=${encodedMessage}`;
};
