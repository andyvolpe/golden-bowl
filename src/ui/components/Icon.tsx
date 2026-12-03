import type { ComponentProps } from 'react'

export type IconName =
  | 'home' | 'book' | 'jar' | 'list' | 'cart' | 'search' | 'chevron' | 'chevronLeft'
  | 'clock' | 'check' | 'plus' | 'minus' | 'x' | 'trash' | 'flame' | 'play' | 'pause'
  | 'reset' | 'copy' | 'edit' | 'low' | 'spark'
  | 'bowl'
  | 'dots'
  | 'arrowRight'

/**
 * The prototype's line icons redrawn on a 24 grid at stroke 1.5, the weight of a hairline
 * rule. Stroke follows currentColor so an icon takes the ink of its context. Decorative by
 * default: pass `label` to make it speak. 16px in the nav and buttons, 19px in the tab bar,
 * 15px inside fields, never above 20px.
 */
const PATHS: Record<IconName, string[]> = {
  home: ['M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z'],
  book: ['M4 19.5V5a2 2 0 0 1 2-2h12a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6.5A2.5 2.5 0 0 1 4 17.5a2.5 2.5 0 0 1 2.5-2.5H19'],
  jar: ['M7 3h10', 'M8 6h8a1 1 0 0 1 1 1v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V7a1 1 0 0 1 1-1Z', 'M7 12h10'],
  list: ['M9.5 7h10.5', 'M9.5 12h10.5', 'M9.5 17h10.5', 'M3.5 7l1.2 1.2L7 5.9', 'M3.5 12l1.2 1.2L7 10.9', 'M4 16h2.5v2.5H4z'],
  cart: ['M2.5 3h2.2l2.5 11.5a1.8 1.8 0 0 0 1.8 1.4h8.4a1.8 1.8 0 0 0 1.8-1.4L21 7H6', 'M9.5 20a0.5 0.5 0 1 0 0.01 0', 'M17.5 20a0.5 0.5 0 1 0 0.01 0'],
  search: ['M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z', 'm20 20-4.8-4.8'],
  chevron: ['m9 6 6 6-6 6'],
  chevronLeft: ['m15 6-6 6 6 6'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5V12l3 2'],
  check: ['m4 12.5 5 5L20 6.5'],
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  x: ['M6 6l12 12', 'M18 6 6 18'],
  trash: ['M4 7h16', 'M9 7V4.5h6V7', 'M6.5 7l.8 12.2a1.8 1.8 0 0 0 1.8 1.7h5.8a1.8 1.8 0 0 0 1.8-1.7L17.5 7'],
  flame: ['M12 2.5s4.5 4 4.5 8a4.5 4.5 0 0 1-9 0c0-1.3.5-2.4 1-3.2', 'M12 21.5a6.5 6.5 0 0 0 6.5-6.5c0-1.6-.6-3-1.4-4.2', 'M12 21.5A6.5 6.5 0 0 1 5.5 15c0-1 .2-1.9.6-2.7'],
  play: ['M8 5.5v13l11-6.5z'],
  pause: ['M8 5.5v13', 'M16 5.5v13'],
  reset: ['M3.5 12a8.5 8.5 0 1 0 2.6-6.1', 'M3.5 4v4.5H8'],
  copy: ['M8.5 8.5h12v12h-12z', 'M15.5 5.5h-9a2 2 0 0 0-2 2v9'],
  edit: ['M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3Z'],
  low: ['M12 20.5a8.5 8.5 0 1 1 0-17 8.5 8.5 0 0 1 0 17z', 'M8 15h8'],
  bowl: ['M3.5 10.5h17a8.5 8.5 0 0 1-17 0z', 'M8.5 19.5h7', 'M12 3.5v3', 'M8.5 5l1 2', 'M15.5 5l-1 2'],
  dots: ['M5 12a0.5 0.5 0 1 0 0.01 0', 'M12 12a0.5 0.5 0 1 0 0.01 0', 'M19 12a0.5 0.5 0 1 0 0.01 0'],
  arrowRight: ['M4 12h16', 'm13 5 7 7-7 7'],
  spark: ['M12 2.5 13.8 8 19 9.8 13.8 11.6 12 17 10.2 11.6 5 9.8 10.2 8Z', 'M18.5 15.5 19.4 18l2.5.9-2.5.9-.9 2.5-.9-2.5-2.5-.9 2.5-.9Z'],
}

type Props = Omit<ComponentProps<'svg'>, 'children'> & {
  name: IconName
  size?: number
  label?: string
}

export function Icon({ name, size = 16, label, ...rest }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      {...rest}
    >
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
