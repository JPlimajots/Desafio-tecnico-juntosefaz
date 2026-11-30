/** Relógio injetável: nos testes dá para "avançar o tempo" e testar a expiração do PIX. */
export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };
