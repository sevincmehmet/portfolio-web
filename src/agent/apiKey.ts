// Google birden çok anahtar biçimi kullanıyor ve değiştirebiliyor; bu yüzden
// yalnız bariz yanlışlar (boşluk, eksik kopya, adres) yakalanır. Son sözü Google söyler.
const KEY_SHAPE = /^[\w.-]{20,200}$/;

/** Geçerliyse kırpılmış anahtar, değilse null */
export const cleanApiKey = (input: string): string | null => {
  const key = input.trim();
  return KEY_SHAPE.test(key) ? key : null;
};
