import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Combina clases con clsx y las fusiona con tailwind-merge para evitar conflictos de Tailwind.
 * @param {...import('clsx').ClassValue} inputs
 * @returns {string}
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}
