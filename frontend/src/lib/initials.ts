/** The first letters of the first two words of a name: Lucía Fernández → LF. */
export function initials(name: string): string {
  return name
    .split(' ')
    .filter((part) => part !== '')
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
}
