import type { ComponentProps } from 'react'

export type IconName = 'book' | 'jar' | 'list' | 'flame' | 'low' | 'chevron'

/**
 * Hairline line icons, drawn from the same stroke the rules are. Stroke follows currentColor so
 * an icon takes the ink of its context. Decorative by default: pass `label` to make it speak.
 */
const PATHS: Record<IconName, string[]> = {
  book: [
    'M4 5.5A1.5 1.5 0 0 1 5.5 4H11a1 1 0 0 1 1 1v14a1 1 0 0 0-1-1H5.5A1.5 1.5 0 0 1 4 16.5z',
    'M20 5.5A1.5 1.5 0 0 0 18.5 4H13a1 1 0 0 0-1 1v14a1 1 0 0 1 1-1h5.5a1.5 1.5 0 0 0 1.5-1.5z',
  ],
  jar: ['M8.5 3h7', 'M7 6.5h10', 'M7 6.5v12A1.5 1.5 0 0 0 8.5 20h7a1.5 1.5 0 0 0 1.5-1.5v-12', 'M7 12.5h10'],
  list: ['M9.5 7h10.5', 'M9.5 12h10.5', 'M9.5 17h10.5', 'M3.5 7l1.2 1.2L7 5.9', 'M3.5 12l1.2 1.2L7 10.9', 'M4 16h2.5v2.5H4z'],
  flame: ['M12 3.5c.3 3 4 5 4 9a4 4 0 0 1-8 0c0-1.8.8-3 1.6-4 .4 1.4 1.2 2.2 2.2 2.6C11.6 9.4 11.4 6.2 12 3.5z'],
  low: ['M12 20.5a8.5 8.5 0 1 1 0-17 8.5 8.5 0 0 1 0 17z', 'M8 15h8'],
  chevron: ['M9.5 6l6 6-6 6'],
}

type Props = Omit<ComponentProps<'svg'>, 'children'> & {
  name: IconName
  size?: number
  label?: string
}

export function Icon({ name, size = 20, label, ...rest }: Props) {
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
