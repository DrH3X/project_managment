"use client";

import { useEffect, useState } from "react";

/**
 * Retarde la mise à jour d'une valeur jusqu'à ce qu'elle soit stable
 * pendant `delay` ms. Utilisé pour la recherche par titre (ne pas envoyer
 * une requête à chaque frappe).
 */
export function useDebounce<T>(value: T, delay = 400): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
