import { paper } from './paper'
import { greenBrass } from './green-brass'
import { charcoalYellow } from './charcoal-yellow'
import { night } from './night'
import type { Theme } from './types'

/**
 * Every theme the Design panel offers on preview links. To add one, copy a
 * file in this folder, change it, and add it to this list.
 */
export const THEMES: Theme[] = [paper, greenBrass, charcoalYellow, night]

/**
 * The theme the real site (housepost.co.uk) shows. Changing this line changes
 * the live site once the pull request is merged, so only Benjy changes it.
 */
export const LIVE_THEME = 'paper'

export function getTheme(id: string): Theme | undefined {
  return THEMES.find((t) => t.id === id)
}

export type { Theme } from './types'
