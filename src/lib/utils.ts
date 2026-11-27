/**
 * @file Shared Tailwind class merging utility.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

