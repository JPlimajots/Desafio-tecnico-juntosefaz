/**
 * Dinheiro circula pelo sistema como inteiro em centavos, para evitar erros de ponto
 * flutuante (0.1 + 0.2 !== 0.3). A conversão para reais só acontece na borda, ao falar
 * com o gateway ou ao exibir na tela.
 */
export function assertValidCents(cents: number): void {
  if (!Number.isSafeInteger(cents) || cents < 0) {
    throw new RangeError(`Valor em centavos inválido: ${cents}`);
  }
}

/** 3990 → 39.9 (formato numérico que a Juntos Se Faz espera no campo "amount"). */
export function centsToDecimal(cents: number): number {
  assertValidCents(cents);
  return cents / 100;
}

/** 39.9 → 3990. Arredonda para absorver imprecisões como 39.900000000000006. */
export function decimalToCents(value: number): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`Valor decimal inválido: ${value}`);
  }
  return Math.round(value * 100);
}
