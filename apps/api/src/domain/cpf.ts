/** Remove pontos, traço e espaços: "529.982.247-25" → "52998224725". */
export function normalizeCpf(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * Valida os dois dígitos verificadores do CPF (módulo 11). Rejeita sequências repetidas
 * como 111.111.111-11, que passam na conta mas não são CPFs válidos.
 */
export function isValidCpf(value: string): boolean {
  const cpf = normalizeCpf(value);
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;

  const digits = [...cpf].map(Number);
  const checkDigit = (length: number) => {
    const sum = digits
      .slice(0, length)
      .reduce((total, digit, index) => total + digit * (length + 1 - index), 0);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };

  return checkDigit(9) === digits[9] && checkDigit(10) === digits[10];
}
