export const SHOP_SOCIAL_LINKS = {
  facebook: "https://www.facebook.com/profile.php?id=61596615960920",
  shopee: "https://shopee.vn/thienphuckhang",
  tiktok: "https://vt.tiktok.com/ZS9fNUmdjRK66-i9Wow/",
} as const;

export const categoryMenuList = [
  {
    id: 1,
    title: "Móc khóa cá nhân hóa",
    description: "In 3D theo tên, số điện thoại & màu sắc riêng",
    src: "/randomProductImage.svg",
    href: "/shop"
  },
];

export const incentives = [
  {
    name: "Miễn Phí Vận Chuyển",
    description: "Tự động áp dụng cho mọi đơn hàng từ 300.000 ₫ giao hàng toàn quốc.",
    imageSrc: "/shipping icon.png",
  },
  {
    name: "Thanh Toán COD An Tâm",
    description: "Kiểm tra đúng mẫu, đúng tên khắc trước khi thanh toán cho shipper.",
    imageSrc: "/fast shopping icon.png",
  },
  {
    name: "Đổi Trả Trong 7 Ngày",
    description: "Cam kết 1 đổi 1 nhanh chóng nếu sản phẩm có lỗi chế tác hoặc sai sót.",
    imageSrc: "/support icon.png",
  },
];

export const navigation = {
  products: [
    { name: "Bộ sưu tập sản phẩm", href: "/shop" },
    { name: "Móc khóa cá nhân hóa in 3D", href: "/shop" },
  ],
  about: [
    { name: "Về Craft3D Studio", href: "/#about" },
    { name: "Quy trình in 3D", href: "/#process" },
    { name: "Vật liệu sinh học an toàn", href: "/#about" },
  ],
  policy: [
    { name: "Chính sách giao hàng (Freeship 300k)", href: "/order-lookup" },
    { name: "Thanh toán COD khi nhận hàng", href: "/order-lookup" },
    { name: "Bảo hành đổi mới 7 ngày", href: "/order-lookup" },
  ],
  help: [
    { name: "Tra cứu đơn hàng", href: "/order-lookup" },
    { name: "Tư vấn & Thiết kế theo yêu cầu", href: "/#contact" },
  ],
};

export const isValidNameOrLastname = (input: string) => {
  // Simple name or lastname regex format check
  const regex = /^[a-zA-Z\s]+$/;
  return regex.test(input);
};

export const isValidEmailAddressFormat = (input: string) => {
  // simple email address format check
  const regex = /^\S+@\S+\.\S+$/;
  return regex.test(input);
};

export const isValidCardNumber = (input: string) => {
  // Remove all non-digit characters
  const cleanedInput = input.replace(/[^0-9]/g, "");
  
  // Check if the cleaned input has valid length (13-19 digits)
  if (!/^\d{13,19}$/.test(cleanedInput)) {
    return false;
  }
  
  // Implement Luhn algorithm for credit card validation
  return luhnCheck(cleanedInput);
};

/**
 * Luhn algorithm implementation for credit card validation
 * @param cardNumber - The credit card number as a string
 * @returns boolean - true if the card number is valid according to Luhn algorithm
 */
const luhnCheck = (cardNumber: string): boolean => {
  let sum = 0;
  let isEven = false;
  
  // Process digits from right to left
  for (let i = cardNumber.length - 1; i >= 0; i--) {
    let digit = parseInt(cardNumber[i], 10);
    
    if (isEven) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    
    sum += digit;
    isEven = !isEven;
  }
  
  return sum % 10 === 0;
};

/**
 * Enhanced credit card validation with card type detection
 * @param input - The credit card number as a string
 * @returns object with validation result and card type
 */
export const validateCreditCard = (input: string) => {
  const cleanedInput = input.replace(/[^0-9]/g, "");
  
  // Basic length and format check
  if (!/^\d{13,19}$/.test(cleanedInput)) {
    return {
      isValid: false,
      cardType: 'unknown',
      error: 'Invalid card number format'
    };
  }
  
  // Luhn algorithm check
  if (!luhnCheck(cleanedInput)) {
    return {
      isValid: false,
      cardType: 'unknown',
      error: 'Invalid card number (Luhn check failed)'
    };
  }
  
  // Detect card type based on BIN (Bank Identification Number)
  const cardType = detectCardType(cleanedInput);
  
  return {
    isValid: true,
    cardType,
    error: null
  };
};

/**
 * Detect credit card type based on BIN patterns
 * @param cardNumber - The credit card number as a string
 * @returns string - The detected card type
 */
const detectCardType = (cardNumber: string): string => {
  const firstDigit = cardNumber[0];
  const firstTwoDigits = cardNumber.substring(0, 2);
  const firstFourDigits = cardNumber.substring(0, 4);
  const firstThreeDigits = cardNumber.substring(0, 3);
  
  // Visa: starts with 4
  if (firstDigit === '4') {
    return 'visa';
  }
  
  // Mastercard: starts with 5 or 2
  if (firstDigit === '5' || (firstTwoDigits >= '22' && firstTwoDigits <= '27')) {
    return 'mastercard';
  }
  
  // American Express: starts with 34 or 37
  if (firstTwoDigits === '34' || firstTwoDigits === '37') {
    return 'amex';
  }
  
  // Discover: starts with 6011, 65, or 644-649
  if (firstFourDigits === '6011' || firstTwoDigits === '65' || 
      (firstThreeDigits >= '644' && firstThreeDigits <= '649')) {
    return 'discover';
  }
  
  // Diners Club: starts with 300-305, 36, or 38
  if ((firstThreeDigits >= '300' && firstThreeDigits <= '305') || 
      firstTwoDigits === '36' || firstTwoDigits === '38') {
    return 'diners';
  }
  
  // JCB: starts with 35
  if (firstTwoDigits === '35') {
    return 'jcb';
  }
  
  return 'unknown';
};

export const isValidCreditCardExpirationDate = (input: string) => {
  // simple expiration date format check
  const regex = /^(0[1-9]|1[0-2])\/?([0-9]{4}|[0-9]{2})$/;
  return regex.test(input);
};

export const isValidCreditCardCVVOrCVC = (input: string) => {
  // simple CVV or CVC format check
  const regex = /^[0-9]{3,4}$/;
  return regex.test(input);
};

/**
 * Validate and sanitize return URLs to strictly prevent Open Redirect attacks.
 * Rules:
 * - Must start with a single '/'
 * - Must NOT start with '//' (protocol-relative) or '/\'
 * - Must NOT contain backslashes
 * - Must NOT contain URI scheme indicators (e.g. javascript:, http:, https:)
 * - Must NOT contain control characters
 */
export const getSafeReturnUrl = (rawUrl?: string | null, fallback: string = "/"): string => {
  if (!rawUrl || typeof rawUrl !== "string") {
    return fallback;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return fallback;
  }
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  if (trimmed.includes("\\")) {
    return fallback;
  }
  if (/[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return fallback;
  }
  if (/[\x00-\x1F\x7F]/.test(trimmed)) {
    return fallback;
  }
  return trimmed;
};

/**
 * Validate Vietnamese mobile phone number format
 * Accepts: 10-digit formats starting with 03, 05, 07, 08, 09 or +84...
 */
export const isValidVietnamesePhone = (phone: string): boolean => {
  if (!phone || typeof phone !== "string") return false;
  const cleaned = phone.replace(/[\s.-]/g, "");
  return /^(0|\+84)(3|5|7|8|9)[0-9]{8}$/.test(cleaned);
};

